import { supabase } from '@/integrations/supabase/client';

export const POST_FILES_BUCKET = 'post-files';
/** 5 GB, matching the post-files bucket limit. */
export const MAX_POST_FILE_BYTES = 5 * 1024 * 1024 * 1024;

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
 * Uploads a file of up to 5 GB in one request, the same way post videos are uploaded.
 * Progress reaches 100 when every byte is sent; the promise resolves once the server has stored it.
 */
export async function uploadPostFile(
  file: File,
  userId: string,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
) {
  if (file.size > MAX_POST_FILE_BYTES) throw new Error('Files must be 5 GB or smaller.');

  const path = `${userId}/${Date.now()}-${storageSafeName(file.name)}`;
  const url = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/${POST_FILES_BUCKET}/${path}`;

  onProgress(0);
  const res = await request('POST', url, {
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${await accessToken()}`,
    'Content-Type': file.type || 'application/octet-stream',
    'Cache-Control': 'max-age=3600',
    'x-upsert': 'false',
  }, file, signal, (loaded) => onProgress(file.size ? Math.min(100, Math.floor((loaded / file.size) * 100)) : 100));
  if (res.status < 200 || res.status >= 300) throw responseError(res);
  onProgress(100);

  const { data } = supabase.storage.from(POST_FILES_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path, name: file.name.slice(0, 255), size: file.size };
}
