import { supabase } from '@/integrations/supabase/client';

export const POST_FILES_BUCKET = 'post-files';
/** 5 GB, matching the post-files bucket limit. */
export const MAX_POST_FILE_BYTES = 5 * 1024 * 1024 * 1024;
// Supabase resumable uploads require 6 MB chunks (the last one may be smaller).
const CHUNK_SIZE = 6 * 1024 * 1024;
const MAX_RETRIES = 5;

const RISKY_EXTENSIONS = new Set([
  'exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'ps1', 'vbs', 'js', 'jar',
  'apk', 'xapk', 'aab', 'ipa', 'deb', 'rpm', 'appimage', 'sh', 'run', 'bin',
  'dmg', 'pkg', 'app',
]);

export function fileExtension(name: string) {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** Programs and installers that can run code on the device that opens them. */
export function isRiskyFile(name: string) {
  return RISKY_EXTENSIONS.has(fileExtension(name));
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

/** Storage keys only allow safe characters; the original name is kept in the post row. */
export function storageSafeName(name: string) {
  const cleaned = name.normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^[._]+/, '');
  return (cleaned || 'file').slice(-120);
}

/** Public URL prefix for files a given user uploaded to the post-files bucket. */
export function postFilesPrefix(userId: string) {
  return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/${POST_FILES_BUCKET}/${userId}/`;
}

const b64 = (value: string) => btoa(unescape(encodeURIComponent(value)));

async function accessToken() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('You need to be logged in to upload files.');
  return session.access_token;
}

function request(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: Blob | null,
  signal: AbortSignal,
  onProgress?: (loaded: number) => void,
) {
  return new Promise<XMLHttpRequest>((resolve, reject) => {
    if (signal.aborted) return reject(new DOMException('Upload cancelled', 'AbortError'));
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    if (onProgress) xhr.upload.onprogress = (e) => onProgress(e.loaded);
    const onAbort = () => xhr.abort();
    signal.addEventListener('abort', onAbort, { once: true });
    xhr.onload = () => { signal.removeEventListener('abort', onAbort); resolve(xhr); };
    xhr.onerror = () => { signal.removeEventListener('abort', onAbort); reject(new Error('Network error during upload')); };
    xhr.onabort = () => { signal.removeEventListener('abort', onAbort); reject(new DOMException('Upload cancelled', 'AbortError')); };
    xhr.send(body);
  });
}

function responseError(xhr: XMLHttpRequest) {
  let message = `Upload failed (status ${xhr.status})`;
  try {
    const parsed = JSON.parse(xhr.responseText);
    message = parsed.message || parsed.error || message;
  } catch {
    if (xhr.responseText) message = xhr.responseText.slice(0, 200);
  }
  return new Error(message);
}

/**
 * Uploads a file of up to 5 GB with Supabase's resumable (TUS) endpoint, in 6 MB chunks.
 * Failed chunks are retried from the last offset the server confirmed.
 */
export async function uploadPostFile(
  file: File,
  userId: string,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
) {
  if (file.size > MAX_POST_FILE_BYTES) throw new Error('Files must be 5 GB or smaller.');

  const path = `${userId}/${Date.now()}-${storageSafeName(file.name)}`;
  const endpoint = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/upload/resumable`;
  const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const tus = { 'Tus-Resumable': '1.0.0' };

  const create = await request('POST', endpoint, {
    ...tus,
    apikey,
    Authorization: `Bearer ${await accessToken()}`,
    'x-upsert': 'false',
    'Upload-Length': String(file.size),
    'Upload-Metadata': [
      `bucketName ${b64(POST_FILES_BUCKET)}`,
      `objectName ${b64(path)}`,
      `contentType ${b64(file.type || 'application/octet-stream')}`,
      `cacheControl ${b64('3600')}`,
    ].join(','),
  }, null, signal);
  if (create.status !== 201) throw responseError(create);
  const location = create.getResponseHeader('Location');
  if (!location) throw new Error('Upload failed: the server did not return an upload address.');
  const uploadUrl = new URL(location, endpoint).toString();

  let offset = 0;
  let retries = 0;
  onProgress(0);
  while (offset < file.size) {
    const chunk = file.slice(offset, Math.min(offset + CHUNK_SIZE, file.size));
    try {
      // Fetch the token per chunk so the session refreshes during long uploads.
      const token = await accessToken();
      const res = await request('PATCH', uploadUrl, {
        ...tus,
        apikey,
        Authorization: `Bearer ${token}`,
        'Upload-Offset': String(offset),
        'Content-Type': 'application/offset+octet-stream',
      }, chunk, signal, (loaded) => onProgress(Math.min(99, Math.floor(((offset + loaded) / file.size) * 100))));
      if (res.status !== 204) throw responseError(res);
      offset = Number(res.getResponseHeader('Upload-Offset') ?? offset + chunk.size);
      retries = 0;
    } catch (err) {
      if (signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) throw err;
      if (++retries > MAX_RETRIES) throw err;
      await new Promise((r) => setTimeout(r, 1000 * retries));
      // Ask the server how much it has, then continue from there.
      const head = await request('HEAD', uploadUrl, {
        ...tus,
        apikey,
        Authorization: `Bearer ${await accessToken()}`,
      }, null, signal).catch(() => null);
      const confirmed = head?.getResponseHeader('Upload-Offset');
      if (confirmed !== null && confirmed !== undefined) offset = Number(confirmed);
    }
  }
  onProgress(100);

  const { data } = supabase.storage.from(POST_FILES_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path, name: file.name.slice(0, 255), size: file.size };
}
