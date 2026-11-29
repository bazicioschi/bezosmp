import { useState } from 'react';
import { X, ScrollText, Bug, Paperclip, Share2, Video } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSoundEffects } from '@/hooks/useSoundEffects';

const PATCH_KEY = 'patch-notes-v3.1-dismissed';

const PATCH = {
  version: '3.1',
  date: 'November 29, 2026',
  entries: [
    {
      icon: Paperclip,
      label: 'NEW',
      color: 'text-green-400',
      text: 'Attach files to posts with the 📎 button: any file type (.exe, .deb, .apk, .ipa, .zip and more), up to 5 GB.',
    },
    {
      icon: Share2,
      label: 'NEW',
      color: 'text-green-400',
      text: 'Videos have a ⋮ menu with Download and Share to user.',
    },
    {
      icon: Video,
      label: 'NEW',
      color: 'text-green-400',
      text: 'Video posts now show their video on profile pages.',
    },
    {
      icon: Bug,
      label: 'BUG FIX',
      color: 'text-yellow-400',
      text: 'New video player for posts and news. If a video can\'t play, an "Open video" link appears.',
    },
    {
      icon: Bug,
      label: 'BUG FIX',
      color: 'text-yellow-400',
      text: 'News posts show correctly again.',
    },
  ],
};

export function PatchNotes() {
  const { playClick } = useSoundEffects();
  const [visible, setVisible] = useState(() => {
    try { return !localStorage.getItem(PATCH_KEY); } catch { return true; }
  });

  const dismiss = () => {
    playClick();
    try { localStorage.setItem(PATCH_KEY, 'true'); } catch { /* storage blocked */ }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="minecraft-card p-4 mb-4 border-2 border-primary/40 relative">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <ScrollText className="h-4 w-4 text-primary" />
          <span className="mc-text text-primary glow-text text-sm">PATCH NOTES — v{PATCH.version}</span>
          <span className="text-xs text-muted-foreground">{PATCH.date}</span>
        </div>
        <Button variant="ghost" size="icon" onClick={dismiss} className="h-7 w-7 text-muted-foreground hover:text-foreground">
          <X className="h-3 w-3" />
        </Button>
      </div>

      <ul className="space-y-2">
        {PATCH.entries.map((entry, i) => {
          const Icon = entry.icon;
          return (
            <li key={i} className="flex items-start gap-2 text-sm">
              <span className={`mc-text text-xs font-bold shrink-0 mt-0.5 ${entry.color}`}>[{entry.label}]</span>
              <span className="text-foreground/80">{entry.text}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
