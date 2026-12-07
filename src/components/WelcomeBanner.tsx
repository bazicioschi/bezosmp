import { useState, useEffect } from 'react';
import { X, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { useSoundEffects } from '@/hooks/useSoundEffects';

const TIPS = [
  "💡 Use #hashtags to join conversations!",
  "⚔️ Challenge others to PVP tournaments!",
  "🏆 Post your builds to get featured!",
  "🎮 Add friends to play together!",
  "💎 Share your rarest finds!",
];

export function WelcomeBanner() {
  const { user } = useAuth();
  const { playClick } = useSoundEffects();
  const [isVisible, setIsVisible] = useState(true);
  const [currentTip, setCurrentTip] = useState(0);
  const [username, setUsername] = useState<string | null>(null);

  // Dismissing hides the banner only for this visit; it comes back next time.
  useEffect(() => {
    try {
      localStorage.removeItem('welcome-banner-dismissed');
      if (sessionStorage.getItem('welcome-banner-dismissed')) setIsVisible(false);
    } catch { /* storage blocked: keep showing */ }
  }, []);

  useEffect(() => {
    if (user) {
      supabase
        .from('profiles')
        .select('username')
        .eq('user_id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setUsername(data.username);
        });
    }
  }, [user]);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTip((prev) => (prev + 1) % TIPS.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleDismiss = () => {
    playClick();
    setIsVisible(false);
    try { sessionStorage.setItem('welcome-banner-dismissed', 'true'); } catch { /* storage blocked */ }
  };

  if (!isVisible) return null;

  return (
    <div className="minecraft-card p-3 sm:p-4 mb-3 sm:mb-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-primary/10 animate-pulse" />
      
      <div className="relative flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="mc-slot h-8 w-8 sm:h-10 sm:w-10 shrink-0 flex items-center justify-center animate-bounce">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="mc-text text-base sm:text-lg text-foreground glow-text break-words">
              {user ? `WELCOME BACK, ${(username || 'PLAYER').toUpperCase()}!` : 'WELCOME TO BEZOSMP!'}
            </h3>
          </div>
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleDismiss}
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}