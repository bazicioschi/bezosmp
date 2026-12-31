import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Crown, Heart, MessageCircle, ScrollText, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MinecraftParticles } from '@/components/MinecraftParticles';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import {
  getRecapSeasonYear,
  groupImagesByMonth,
  parsePostImages,
  pickSpread,
  rankMostActiveUsers,
  type RecapMonth,
  type YearlyRecapData,
} from '@/lib/yearly-recap';

const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const IMAGES_PER_MONTH = 6;
const LOAD_TIMEOUT_MS = 30_000;
/** Longest extra time a slide stays up while the next slide's pictures are still loading. */
const IMAGE_WAIT_MS = 8_000;
const TILTS = [-16, 12, -9, 18, -13, 10];
const BLOCKS = Array.from({ length: 96 }, (_, i) => ((i * 53) % 96) * 5);

type Slide =
  | { kind: 'intro' | 'totals' | 'active' | 'liked' | 'end'; key: string; ms: number }
  | { kind: 'month'; key: string; ms: number; month: RecapMonth; shown: string[] };

interface Loaded { recap: YearlyRecapData; months: RecapMonth[] }

const delay = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

async function loadRecap(year: number): Promise<Loaded> {
  const [recapResult, imagesResult] = await Promise.all([
    supabase.rpc('get_yearly_recap', { recap_year: year, recap_page: 1, recap_page_size: 1 }),
    supabase
      .from('posts')
      .select('user_id, image_url, created_at')
      .eq('blocked', false)
      .not('image_url', 'is', null)
      .gte('created_at', `${year}-01-01T00:00:00Z`)
      .lt('created_at', `${year + 1}-01-01T00:00:00Z`)
      .order('created_at', { ascending: true }),
  ]);
  if (recapResult.error) throw recapResult.error;
  if (!recapResult.data) throw new Error('The recap returned no data.');
  const recap = recapResult.data as unknown as YearlyRecapData;
  // The database only returns authors this visitor may see, so private accounts stay private.
  const visible = new Set(recap.user_stats.map(member => member.user_id));
  return { recap, months: groupImagesByMonth(imagesResult.data ?? [], visible) };
}

function CountUp({ value, reduced }: { value: number; reduced: boolean }) {
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) { setShown(value); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1500));
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <>{shown.toLocaleString()}</>;
}

function DropText({ text }: { text: string }) {
  return (
    <span aria-label={text}>
      {[...text].map((letter, i) => (
        <span key={i} aria-hidden="true" className="recap-letter" style={delay(200 + i * 70)}>{letter === ' ' ? '\u00a0' : letter}</span>
      ))}
    </span>
  );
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
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [index, setIndex] = useState(0);
  const reduced = useMemo(prefersReducedMotion, []);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || year === null) return;
    let done = false;
    const finish = (result: Loaded | null) => {
      if (done) return;
      done = true;
      if (result) setLoaded(result); else setFailed(true);
    };
    loadRecap(year).then(finish, () => finish(null));
    const timeout = window.setTimeout(() => finish(null), LOAD_TIMEOUT_MS);
    return () => { done = true; window.clearTimeout(timeout); };
  }, [open, year]);

  const activeUsers = useMemo(() => rankMostActiveUsers(loaded?.recap.user_stats ?? []).slice(0, 3), [loaded]);
  const topPost = loaded?.recap.top_posts[0] ?? null;
  const topImage = parsePostImages(topPost?.image_url)[0];

  const slides = useMemo<Slide[]>(() => {
    const list: Slide[] = [{ kind: 'intro', key: 'intro', ms: 2600 }];
    if (!loaded) return list;
    if (loaded.recap.total_posts > 0) list.push({ kind: 'totals', key: 'totals', ms: 3800 });
    for (const month of loaded.months) {
      list.push({ kind: 'month', key: `month-${month.month}`, ms: 3400, month, shown: pickSpread(month.images, IMAGES_PER_MONTH) });
    }
    if (activeUsers.length) list.push({ kind: 'active', key: 'active', ms: 5000 });
    if (topPost) list.push({ kind: 'liked', key: 'liked', ms: 5500 });
    list.push({ kind: 'end', key: 'end', ms: 0 });
    return list;
  }, [loaded, activeUsers.length, topPost]);

  const slide = slides[Math.min(index, slides.length - 1)];
  const lastIndex = slides.length - 1;
  const next = useCallback(() => setIndex(i => Math.min(i + 1, lastIndex)), [lastIndex]);
  const previous = useCallback(() => setIndex(i => Math.max(i - 1, 0)), []);

  // Keeps the Image objects alive so the slides reuse them instead of downloading again.
  const pictures = useRef(new Map<string, { image: HTMLImageElement; ready: Promise<void> }>());
  const preload = useCallback((src: string) => {
    let entry = pictures.current.get(src);
    if (!entry) {
      const image = new Image();
      const ready = new Promise<void>(resolve => { image.onload = () => resolve(); image.onerror = () => resolve(); });
      image.src = src;
      entry = { image, ready };
      pictures.current.set(src, entry);
    }
    return entry.ready;
  }, []);

  // Load a few slides ahead (not the whole year at once) and move on when the next one is ready.
  useEffect(() => {
    if (!open || !loaded || slide.kind === 'end') return;
    const picturesOf = (s: Slide | undefined): string[] => {
      if (s?.kind === 'month') return s.shown;
      if (s?.kind === 'liked') return topImage ? [topImage] : [];
      if (s?.kind === 'active') return activeUsers.flatMap(member => member.avatar_url ?? []);
      return [];
    };
    let cancelled = false;
    let minimumDone = false;
    let picturesDone = false;
    const advance = () => { if (!cancelled && minimumDone && picturesDone) next(); };
    const [following] = slides.slice(index + 1, index + 4).map(s => picturesOf(s).map(preload));
    Promise.all(following ?? []).then(() => { picturesDone = true; advance(); });
    const minimum = window.setTimeout(() => { minimumDone = true; advance(); }, slide.ms);
    const maximum = window.setTimeout(() => { if (!cancelled) next(); }, slide.ms + IMAGE_WAIT_MS);
    return () => { cancelled = true; window.clearTimeout(minimum); window.clearTimeout(maximum); };
  }, [open, loaded, slide, slides, index, next, preload, topImage, activeUsers]);

  useEffect(() => {
    if (!open) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    skipRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') previous();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, next, previous]);

  if (!open || year === null) return null;

  const close = () => setOpen(false);
  const openFull = () => { close(); navigate(`/recap?year=${year}`); };
  const onTap = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.clientX < window.innerWidth / 3) previous(); else next();
  };

  return (
    <div
      className="fixed inset-0 z-[1100] flex flex-col overflow-hidden bg-background mc-bedrock text-foreground"
      role="dialog" aria-modal="true" aria-label={`bezoSMP ${year} recap`} onClick={onTap}
    >
      <MinecraftParticles />

      <header className="relative z-40 border-b-2 border-border bg-card/95">
        <div className="h-1 bg-primary redstone-glow" />
        <div className="mx-auto flex h-12 max-w-[1300px] items-center justify-between px-3 sm:px-4">
          <div className="flex items-center gap-2">
            <div className="mc-slot flex h-8 w-8 items-center justify-center"><span className="mc-text text-lg font-bold text-primary">B</span></div>
            <span className="mc-text text-2xl glow-text">bezoSMP</span>
          </div>
          <Button ref={skipRef} variant="ghost" size="sm" onClick={close} className="mc-slot h-8 gap-1 px-3">
            <span className="mc-text text-base">SKIP</span><X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex gap-1 px-3 pb-2 sm:px-4" aria-hidden="true">
          {slides.map((s, i) => (
            <div key={s.key} className="mc-slot h-2 flex-1 overflow-hidden">
              {loaded && i <= index && (
                <div
                  className={`h-full bg-primary ${i === index && s.ms > 0 ? 'recap-fill' : ''}`}
                  style={i === index && s.ms > 0 ? { animationDuration: `${s.ms}ms` } : undefined}
                />
              )}
            </div>
          ))}
        </div>
      </header>

      <main key={slide.key} className="relative z-10 recap-main flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-4 text-center">
        {slide.kind === 'intro' && (
          <>
            <div className="recap-bob mb-6"><div className="mc-slot mc-slot-active flex h-24 w-24 items-center justify-center"><span className="mc-text text-7xl font-bold text-primary glow-text">B</span></div></div>
            <h2 className="mc-text text-5xl glow-text sm:text-7xl"><DropText text="bezoSMP" /></h2>
            <p className="mc-text text-7xl leading-none text-primary sm:text-9xl"><DropText text={String(year)} /></p>
            <p className="recap-drop mc-text mt-2 text-2xl text-muted-foreground sm:text-3xl" style={delay(900)}>YEARLY RECAP</p>
            {!loaded && !failed && (
              <div className="mt-8 w-56" role="status">
                <div className="mc-slot h-4 overflow-hidden"><div className="recap-loading h-full w-1/3 bg-primary" /></div>
                <p className="mc-text mt-2 text-lg text-muted-foreground">Loading the year...</p>
              </div>
            )}
            {failed && (
              <div className="minecraft-card mt-8 p-4" role="alert">
                <p className="mc-text text-xl">The recap could not load.</p>
                <Button onClick={close} className="mc-btn-primary mt-3"><span className="mc-text text-lg">CONTINUE</span></Button>
              </div>
            )}
          </>
        )}

        {slide.kind === 'totals' && loaded && (
          <div className="w-full max-w-md space-y-4">
            <h2 className="recap-drop mc-text text-3xl glow-text sm:text-4xl">{year} ON THE SERVER</h2>
            {[
              { icon: ScrollText, value: loaded.recap.total_posts, label: 'POSTS' },
              { icon: Heart, value: loaded.recap.total_likes, label: 'LIKES' },
              { icon: MessageCircle, value: loaded.recap.total_comments, label: 'COMMENTS' },
            ].map(({ icon: Icon, value, label }, i) => (
              <div key={label} className="recap-toast minecraft-card flex items-center gap-4 p-4 text-left" style={delay(250 + i * 300)}>
                <div className="mc-slot flex h-14 w-14 shrink-0 items-center justify-center"><Icon className="h-7 w-7 text-primary" /></div>
                <p className="mc-text text-5xl leading-none text-primary"><CountUp value={value} reduced={reduced} /></p>
                <p className="mc-text ml-auto text-2xl text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        )}

        {slide.kind === 'month' && (
          <div className="w-full max-w-lg">
            <h2 className="mc-text text-5xl glow-text sm:text-6xl"><DropText text={MONTHS[slide.month.month]} /></h2>
            <p className="recap-drop mc-text mb-4 text-xl text-muted-foreground" style={delay(500)}>
              {slide.month.images.length} {slide.month.images.length === 1 ? 'PICTURE' : 'PICTURES'} POSTED
            </p>
            <div className={`mx-auto grid gap-3 ${slide.shown.length === 1 ? 'max-w-xs grid-cols-1' : slide.shown.length <= 4 ? 'max-w-sm grid-cols-2' : 'grid-cols-3'}`}>
              {slide.shown.map((src, i) => (
                <div
                  key={`${src}-${i}`}
                  className="recap-tile minecraft-card aspect-square overflow-hidden p-1.5"
                  style={{ ...delay(250 + i * 130), '--tilt': `${TILTS[i % TILTS.length]}deg` } as CSSProperties}
                >
                  <div className="h-full w-full overflow-hidden bg-secondary">
                    <img src={src} alt="" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {slide.kind === 'active' && activeUsers[0] && (
          <div className="w-full max-w-md">
            <h2 className="recap-drop mc-text mb-4 text-3xl glow-text sm:text-4xl">MOST ACTIVE USER</h2>
            <div className="recap-tile minecraft-card p-6" style={delay(300)}>
              <Crown className="recap-bob mx-auto mb-2 h-10 w-10 text-[hsl(var(--mc-gold))]" />
              <Avatar className="mx-auto h-28 w-28 border-4 border-primary">
                <AvatarImage src={activeUsers[0].avatar_url || undefined} className="object-cover" />
                <AvatarFallback className="mc-text text-4xl text-primary">{activeUsers[0].username.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <p className="mc-text mt-3 inline-flex items-center gap-1 break-all text-3xl">{activeUsers[0].username}<VerifiedBadge userId={activeUsers[0].user_id} /></p>
              <p className="mc-text text-6xl leading-none text-primary"><CountUp value={activeUsers[0].posts_count} reduced={reduced} /></p>
              <p className="mc-text text-xl text-muted-foreground">POSTS · {activeUsers[0].likes_received.toLocaleString()} LIKES</p>
            </div>
            {activeUsers.slice(1).map((member, i) => (
              <div key={member.user_id} className="recap-toast minecraft-card mt-3 flex items-center gap-3 p-3 text-left" style={delay(1100 + i * 250)}>
                <span className="mc-text text-2xl text-primary">#{i + 2}</span>
                <Avatar className="h-9 w-9"><AvatarImage src={member.avatar_url || undefined} className="object-cover" /><AvatarFallback>{member.username.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                <span className="mc-text min-w-0 flex-1 truncate text-xl">{member.username}</span>
                <span className="mc-text text-lg text-muted-foreground">{member.posts_count} POSTS</span>
              </div>
            ))}
          </div>
        )}

        {slide.kind === 'liked' && topPost && (
          <div className="w-full max-w-md">
            <h2 className="recap-drop mc-text mb-4 text-3xl glow-text sm:text-4xl">MOST LIKED POST</h2>
            <div className="recap-tile minecraft-card p-4 text-left" style={delay(300)}>
              <div className="flex items-center gap-2">
                <Avatar className="h-10 w-10"><AvatarImage src={topPost.avatar_url || undefined} className="object-cover" /><AvatarFallback>{topPost.username.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
                <span className="mc-text inline-flex min-w-0 items-center gap-1 break-all text-xl">{topPost.username}<VerifiedBadge userId={topPost.user_id} /></span>
              </div>
              {topPost.content && <p className="mt-2 line-clamp-4 whitespace-pre-wrap break-words">{topPost.content}</p>}
              {topImage ? (
                <img src={topImage} alt="" className="mt-3 max-h-[38vh] w-full border-2 border-border bg-black object-contain" />
              ) : topPost.video_url ? (
                <video src={topPost.video_url} className="mt-3 max-h-[38vh] w-full bg-black object-contain" autoPlay muted loop playsInline />
              ) : null}
              <div className="mt-3 flex items-center gap-5">
                <span className="mc-text inline-flex items-center gap-2 text-3xl text-primary"><Heart className="h-7 w-7 fill-primary mc-heart" /><CountUp value={topPost.likes_count} reduced={reduced} /></span>
                <span className="mc-text inline-flex items-center gap-2 text-2xl text-muted-foreground"><MessageCircle className="h-6 w-6" />{topPost.comments_count}</span>
              </div>
            </div>
          </div>
        )}

        {slide.kind === 'end' && (
          <div className="minecraft-card recap-drop w-full max-w-md p-6">
            <h2 className="mc-text text-4xl glow-text">THAT WAS {year}!</h2>
            <p className="mc-text mt-1 text-xl text-muted-foreground">Thanks for playing on bezoSMP</p>
            <div className="mt-6 flex flex-col gap-3">
              <Button onClick={openFull} className="mc-btn-primary h-12"><span className="mc-text text-xl">SEE FULL RECAP</span></Button>
              <Button onClick={close} className="mc-btn h-12 text-foreground"><span className="mc-text text-xl">CONTINUE</span></Button>
              <Button variant="ghost" onClick={() => setIndex(0)} className="mc-text text-lg text-muted-foreground">PLAY AGAIN</Button>
            </div>
          </div>
        )}
      </main>

      {!reduced && (
        <div key={`blocks-${slide.key}`} className="recap-blocks" aria-hidden="true">
          {BLOCKS.map((ms, i) => <i key={i} style={delay(ms)} />)}
        </div>
      )}
    </div>
  );
}
