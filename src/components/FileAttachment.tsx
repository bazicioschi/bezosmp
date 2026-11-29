import { AlertTriangle, Download, FileArchive, FileText, Package, Smartphone } from 'lucide-react';
import { fileExtension, formatFileSize, isRiskyFile, postFilesPrefix } from '@/lib/file-upload';

interface FileAttachmentProps {
  url: string;
  name: string;
  size?: number | null;
  /** Author of the post; the file must live in their upload folder to be shown. */
  ownerId: string;
}

function iconFor(ext: string) {
  if (['apk', 'xapk', 'aab', 'ipa'].includes(ext)) return Smartphone;
  if (['exe', 'msi', 'deb', 'rpm', 'dmg', 'pkg', 'appimage'].includes(ext)) return Package;
  if (['zip', 'rar', '7z', 'tar', 'gz', 'xz', 'jar', 'mcpack', 'mcworld'].includes(ext)) return FileArchive;
  return FileText;
}

/** Download card for a file attached to a post. */
export function FileAttachment({ url, name, size, ownerId }: FileAttachmentProps) {
  // Only show files the author uploaded through the site, never arbitrary links.
  if (!url.startsWith(postFilesPrefix(ownerId))) return null;

  const ext = fileExtension(name);
  const Icon = iconFor(ext);
  const href = `${url.split('?')[0]}?download=${encodeURIComponent(name)}`;

  return (
    <div className="mt-3 minecraft-card p-3">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 shrink-0 rounded bg-primary/15 text-primary flex items-center justify-center">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground" title={name}>{name}</p>
          <p className="text-xs text-muted-foreground mc-text">
            {ext ? `.${ext.toUpperCase()}` : 'FILE'}{size ? ` · ${formatFileSize(size)}` : ''}
          </p>
        </div>
        <a
          href={href}
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-md bg-primary px-3 text-sm text-primary-foreground hover:bg-primary/90 mc-text"
        >
          <Download className="h-4 w-4" /> Download
        </a>
      </div>
      {isRiskyFile(name) && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-yellow-500">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          This is a program or app installer. Only install it if you trust the person who posted it.
        </p>
      )}
    </div>
  );
}
