import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Crown, Heart, MessageCircle, ScrollText, Sparkles, Trophy, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getRecapSeasonYear, selectBestUser, type YearlyRecapData } from '@/lib/yearly-recap';

const SLIDE_MS = 2800;
const CONFETTI = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: (i % 7) * 0.45,
  duration: 3.2 + (i % 5) * 0.6,
  color: i % 4,
}));

type Slide = 'intro' | 'posts' | 'reactions' | 'player' | 'top' | 'end';

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Counts from 0 up to the target while the slide is visible. */
function CountUp({ value, reduced }: { value: number; reduced: boolean }) {
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) { setShown(value); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1200);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <>{shown.toLocaleString()}</>;
}

/**
 * Yearly recap animation. Every year from December 29 to January 30 it plays each time
 * BezoSMP is opened, with no code changes needed for new years.
 */
export function RecapIntro() {
  const location = useLocation();
  const navigate = useNavigate();
  const [year] = useState(() => getRecapSeasonYear());
  // Once per visit: it is decided when the site opens, not on every page change.
  const [open, setOpen] = useState(() => year !== null && !location.pathname.startsWith('/recap'));
  const [data, setData] = useState<YearlyRecapData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [index, setIndex] = useState(0);
  const reduced = useMemo(prefersReducedMotion, []);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || year === null) return;
    let cancelled = false;
    let settled = false;
    supabase
      .rpc('get_yearly_recap', { recap_year: year, recap_page: 1, recap_page_size: 1 })
      .then(({ data: result, error }) => {
        // Ignore numbers that arrive after the animation already moved on without them.
        if (cancelled || settled) return;
        settled = true;
        if (!error && result) setData(result as unknown as YearlyRecapData);
        setLoaded(true);
      });
    // Never keep people waiting on a slow connection.
    const fallback = window.setTimeout(() => {
      if (cancelled || settled) return;
      settled = true;
      setLoaded(true);
    }, 4000);
    return () => { cancelled = true; window.clearTimeout(fallback); };
  }, [open, year]);

  const bestUser = useMemo(() => selectBestUser(data?.user_stats ?? []), [data]);
  const topPost = data?.top_posts?.[0] ?? null;

  const slides = useMemo<Slide[]>(() => {
    const list: Slide[] = ['intro'];
    if (data && data.total_posts > 0) list.push('posts', 'reactions');
    if (bestUser) list.push('player');
    if (topPost) list.push('top');
    list.push('end');
    return list;
  }, [data, bestUser, topPost]);
  const slide = slides[Math.min(index, slides.length - 1)];
  const isLast = slide === 'end';

  // Advance automatically once the numbers have loaded; stay on the last slide.
  useEffect(() => {
    if (!open || !loaded || isLast) return;
    const timer = window.setTimeout(() => setIndex(i => i + 1), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [open, loaded, index, isLast]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    skipRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!open || year === null) return null;

  const close = () => setOpen(false);
  const next = () => { if (loaded && !isLast) setIndex(i => i + 1); };

  return (
    <div className="recap-intro" role="dialog" aria-modal="true" aria-label={`BezoSMP ${year} recap`} onClick={next}>
      {!reduced && (
        <div className="recap-confetti" aria-hidden="true">
          {CONFETTI.map((c, i) => (
            <i
              key={i}
              className={`recap-confetti-${c.color}`}
              style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, animationDuration: `${c.duration}s` }}
            />
          ))}
        </div>
      )}

      <button
        ref={skipRef}
        type="button"
        onClick={(e) => { e.stopPropagation(); close(); }}
        className="recap-skip mc-text"
        aria-label="Skip recap"
      >
        {isLast ? <X className="h-4 w-4" /> : <>SKIP <X className="h-4 w-4" /></>}
      </button>

      <div key={slide} className="recap-slide">
        {slide === 'intro' && (
          <>
            <Sparkles className="recap-icon" aria-hidden="true" />
            <p className="mc-text recap-kicker">BEZOSMP</p>
            <h2 className="mc-text recap-big">{year}</h2>
            <p className="mc-text recap-title">YEARLY RECAP</p>
            {!loaded && <p className="recap-sub">Loading your year…</p>}
          </>
        )}

        {slide === 'posts' && data && (
          <>
            <ScrollText className="recap-icon" aria-hidden="true" />
            <p className="mc-text recap-kicker">THIS YEAR YOU ALL POSTED</p>
            <p className="mc-text recap-big"><CountUp value={data.total_posts} reduced={reduced} /></p>
            <p className="mc-text recap-title">POSTS</p>
          </>
        )}

        {slide === 'reactions' && data && (
          <>
            <p className="mc-text recap-kicker">AND THE SERVER REACTED WITH</p>
            <div className="recap-pair">
              <div>
                <Heart className="recap-icon" aria-hidden="true" />
                <p className="mc-text recap-mid"><CountUp value={data.total_likes} reduced={reduced} /></p>
                <p className="mc-text recap-sub">LIKES</p>
              </div>
              <div>
                <MessageCircle className="recap-icon" aria-hidden="true" />
                <p className="mc-text recap-mid"><CountUp value={data.total_comments} reduced={reduced} /></p>
                <p className="mc-text recap-sub">COMMENTS</p>
              </div>
            </div>
          </>
        )}

        {slide === 'player' && bestUser && (
          <>
            <Crown className="recap-icon" aria-hidden="true" />
            <p className="mc-text recap-kicker">PLAYER OF THE YEAR</p>
            <Avatar className="recap-avatar">
              <AvatarImage src={bestUser.avatar_url || undefined} className="object-cover" />
              <AvatarFallback className="mc-text text-3xl">{bestUser.username.slice(0, 2).toUpperCase()}</AvatarFallback>
            </Avatar>
            <p className="mc-text recap-title break-all">@{bestUser.username}</p>
            <p className="recap-sub">{bestUser.likes_received.toLocaleString()} likes · {bestUser.posts_count.toLocaleString()} posts</p>
          </>
        )}

        {slide === 'top' && topPost && (
          <>
            <Trophy className="recap-icon" aria-hidden="true" />
            <p className="mc-text recap-kicker">TOP POST OF THE YEAR</p>
            <div className="recap-card">
              <p className="mc-text text-lg break-all">@{topPost.username}</p>
              <p className="recap-quote">{topPost.content || '📷 (photo or video post)'}</p>
              <p className="recap-sub">❤️ {topPost.likes_count.toLocaleString()} · 💬 {topPost.comments_count.toLocaleString()}</p>
            </div>
          </>
        )}

        {slide === 'end' && (
          <>
            <Sparkles className="recap-icon" aria-hidden="true" />
            <p className="mc-text recap-title">THAT WAS {year} ON BEZOSMP!</p>
            <p className="recap-sub">Thanks for being part of the server.</p>
            <div className="recap-actions">
              <button
                type="button"
                className="recap-btn recap-btn-primary mc-text"
                onClick={(e) => { e.stopPropagation(); close(); navigate(`/recap?year=${year}`); }}
              >
                SEE FULL RECAP
              </button>
              <button type="button" className="recap-btn mc-text" onClick={(e) => { e.stopPropagation(); close(); }}>
                CONTINUE
              </button>
            </div>
          </>
        )}
      </div>

      <div className="recap-dots" aria-hidden="true">
        {slides.map((s, i) => (
          <span key={s} className={i === Math.min(index, slides.length - 1) ? 'recap-dot recap-dot-active' : 'recap-dot'} />
        ))}
      </div>
    </div>
  );
}
