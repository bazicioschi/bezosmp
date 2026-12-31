import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Crown, Heart, Loader2, MessageCircle, Trophy, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { BackToTop } from '@/components/BackToTop';
import { MinecraftParticles } from '@/components/MinecraftParticles';
import { PostCard } from '@/components/PostCard';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { VerifiedBadge } from '@/components/VerifiedBadge';
import {
  getRecapSeasonYear,
  getRecapYears,
  normalizeRecapYear,
  rankMostActiveUsers,
  selectBestUser,
  type RecapTopPost,
  type YearlyRecapData,
} from '@/lib/yearly-recap';

const PAGE_SIZE = 10;

function TopPostRow({ post, rank }: { post: RecapTopPost; rank: number }) {
  return (
    <div className="flex gap-3 border-b-2 border-border py-4 last:border-b-0 last:pb-0 first:pt-0">
      <span className="mc-text text-2xl text-primary shrink-0">#{rank}</span>
      <div className="min-w-0 flex-1">
        <Link to={`/user/${post.user_id}`} className="mc-text text-lg text-foreground hover:text-primary break-all">
          @{post.username}
        </Link>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{post.content}</p>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><Heart className="h-3.5 w-3.5 text-primary" /> {post.likes_count} likes</span>
          <span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5 text-primary" /> {post.comments_count} comments</span>
        </div>
      </div>
    </div>
  );
}

export default function YearlyRecap() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentYear = new Date().getFullYear();
  // In January the recap is about the year that just ended.
  const selectedYear = normalizeRecapYear(searchParams.get('year'), getRecapSeasonYear() ?? currentYear);
  const rawPage = Number(searchParams.get('page'));
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const recapQuery = useQuery({
    queryKey: ['yearly-recap', selectedYear, page, user?.id ?? 'anonymous'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_yearly_recap', {
        recap_year: selectedYear,
        recap_page: page,
        recap_page_size: PAGE_SIZE,
      });
      if (error) throw error;
      if (!data) throw new Error('The recap returned no data.');
      return data as unknown as YearlyRecapData;
    },
  });

  const recap = recapQuery.data;
  const years = getRecapYears([...(recap?.available_years ?? []), selectedYear], currentYear);
  const activeUsers = rankMostActiveUsers(recap?.user_stats ?? []).slice(0, 10);
  const bestUser = selectBestUser(recap?.user_stats ?? []);

  const changeYear = (value: string) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.set('year', value);
      next.delete('page');
      return next;
    });
  };

  const changePage = (nextPage: number) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (nextPage <= 1) next.delete('page');
      else next.set('page', String(nextPage));
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-background mc-bedrock">
      <MinecraftParticles />
      <Header />
      <main className="relative z-10 mx-auto w-full max-w-5xl px-3 py-6 sm:px-4 sm:py-8">
        <section className="minecraft-card p-5 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="mb-3 flex items-center gap-2 text-primary">
                <Trophy className="h-7 w-7" />
                <span className="mc-text text-sm">THE COMMUNITY ARCHIVE</span>
              </div>
              <h1 className="mc-text text-3xl text-foreground sm:text-5xl">bezoSMP YEARLY RECAP</h1>
              <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
                Every post, every year. The recap updates automatically as the community grows—no manual yearly setup needed.
              </p>
            </div>
            <div className="w-full shrink-0 sm:w-44">
              <label className="mc-text mb-2 flex items-center gap-2 text-sm text-muted-foreground" htmlFor="recap-year">
                <CalendarDays className="h-4 w-4" /> CHOOSE YEAR
              </label>
              <Select value={String(selectedYear)} onValueChange={changeYear}>
                <SelectTrigger id="recap-year" aria-label="Recap year" className="mc-slot h-11 w-full rounded-none">
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent className="minecraft-card">
                  {years.map(year => <SelectItem key={year} value={String(year)}>{year}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </section>

        {recapQuery.isLoading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-9 w-9 animate-spin text-primary" /></div>
        ) : recapQuery.isError ? (
          <div className="minecraft-card mt-6 p-8 text-center">
            <p className="mc-text text-xl text-foreground">The recap could not load.</p>
            <p className="mt-2 text-sm text-muted-foreground">Please try again.</p>
            <Button className="mc-btn-primary mt-5" onClick={() => recapQuery.refetch()}>TRY AGAIN</Button>
          </div>
        ) : recap ? (
          <>
            <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label={`${selectedYear} community totals`}>
              <div className="minecraft-card p-5 text-center">
                <p className="mc-text text-4xl text-primary">{recap.total_posts.toLocaleString()}</p>
                <p className="mc-text mt-1 text-sm text-muted-foreground">POSTS IN {selectedYear}</p>
              </div>
              <div className="minecraft-card p-5 text-center">
                <p className="mc-text text-4xl text-primary">{recap.total_likes.toLocaleString()}</p>
                <p className="mc-text mt-1 text-sm text-muted-foreground">LIKES ON THOSE POSTS</p>
              </div>
              <div className="minecraft-card p-5 text-center">
                <p className="mc-text text-4xl text-primary">{recap.total_comments.toLocaleString()}</p>
                <p className="mc-text mt-1 text-sm text-muted-foreground">COMMENTS</p>
              </div>
            </section>

            <section className="minecraft-card mt-6 p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-2">
                <Crown className="h-6 w-6 text-[hsl(var(--mc-gold))]" />
                <h2 className="mc-text text-2xl text-foreground">BEST USER OF {selectedYear}</h2>
              </div>
              {bestUser ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <Link to={`/user/${bestUser.user_id}`} className="flex min-w-0 items-center gap-3">
                    <Avatar className="h-16 w-16 border-2 border-primary">
                      <AvatarImage src={bestUser.avatar_url ?? undefined} />
                      <AvatarFallback className="mc-text text-xl">{bestUser.username.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <span className="mc-text inline-flex max-w-full items-center gap-1 break-all text-2xl text-foreground hover:text-primary">
                        {bestUser.username}<VerifiedBadge userId={bestUser.user_id} />
                      </span>
                      <p className="text-sm text-muted-foreground">@{bestUser.username.toLowerCase()}</p>
                    </div>
                  </Link>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground sm:ml-auto">
                    <span><strong className="text-foreground">{bestUser.likes_received}</strong> likes</span>
                    <span><strong className="text-foreground">{bestUser.followers_count}</strong> followers</span>
                    <span><strong className="text-foreground">{bestUser.posts_count}</strong> posts</span>
                  </div>
                </div>
              ) : <p className="text-sm text-muted-foreground">No community posts in this year yet.</p>}
              <p className="mt-4 border-t-2 border-border pt-3 text-xs text-muted-foreground">Chosen by the most likes on this year’s posts; followers break a tie.</p>
            </section>

            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="minecraft-card p-5 sm:p-6">
                <div className="mb-5 flex items-center gap-2">
                  <Heart className="h-6 w-6 text-primary" />
                  <h2 className="mc-text text-2xl text-foreground">MOST LIKED POSTS</h2>
                </div>
                {recap.top_posts.length ? recap.top_posts.map((post, index) => <TopPostRow key={post.id} post={post} rank={index + 1} />) : (
                  <p className="text-sm text-muted-foreground">No posts to rank in this year yet.</p>
                )}
              </section>

              <section className="minecraft-card p-5 sm:p-6">
                <div className="mb-5 flex items-center gap-2">
                  <Users className="h-6 w-6 text-primary" />
                  <h2 className="mc-text text-2xl text-foreground">MOST ACTIVE USERS</h2>
                </div>
                {activeUsers.length ? activeUsers.map((member, index) => (
                  <div key={member.user_id} className="flex items-center gap-3 border-b-2 border-border py-3 last:border-b-0 last:pb-0 first:pt-0">
                    <span className="mc-text w-6 shrink-0 text-xl text-primary">#{index + 1}</span>
                    <Link to={`/user/${member.user_id}`} className="flex min-w-0 flex-1 items-center gap-2">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={member.avatar_url ?? undefined} />
                        <AvatarFallback>{member.username.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="min-w-0 flex-1">
                        <span className="mc-text block truncate text-lg text-foreground hover:text-primary">{member.username}</span>
                        <span className="block text-xs text-muted-foreground">{member.posts_count} posts · {member.likes_received} likes · {member.followers_count} followers</span>
                      </span>
                    </Link>
                  </div>
                )) : <p className="text-sm text-muted-foreground">No active members in this year yet.</p>}
              </section>
            </div>

            <section className="mt-8">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="mc-text text-3xl text-foreground">ALL {selectedYear} POSTS</h2>
                  <p className="mt-1 text-sm text-muted-foreground">The complete community archive for this year.</p>
                </div>
                <span className="mc-text text-sm text-muted-foreground">{recap.total_posts} TOTAL</span>
              </div>
              {recap.posts.length ? (
                <div className="minecraft-card overflow-hidden">
                  {recap.posts.map(post => (
                    <div id={`recap-post-${post.id}`} key={post.id}>
                      <PostCard
                        id={post.id}
                        content={post.content}
                        imageUrl={post.image_url}
                        videoUrl={post.video_url}
                        fileUrl={post.file_url}
                        fileName={post.file_name}
                        fileSize={post.file_size}
                        createdAt={post.created_at}
                        userId={post.user_id}
                        username={post.username}
                        avatarUrl={post.avatar_url}
                        likesCount={post.likes_count}
                        commentsCount={post.comments_count}
                        isLiked={post.user_liked}
                        pinned={post.pinned}
                        onLikeToggle={recapQuery.refetch}
                        onDelete={recapQuery.refetch}
                        onEdit={recapQuery.refetch}
                        onPinChange={recapQuery.refetch}
                        coAuthorId={post.co_author_id}
                        coAuthorUsername={post.co_author_username}
                        coAuthorAvatarUrl={post.co_author_avatar_url}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="minecraft-card p-8 text-center">
                  <p className="mc-text text-xl text-foreground">No posts in {selectedYear} yet.</p>
                  <p className="mt-2 text-sm text-muted-foreground">Future years will appear here automatically when the community posts.</p>
                </div>
              )}
              {recap.total_pages > 1 && (
                <nav className="mt-5 flex items-center justify-center gap-3" aria-label="Recap post pages">
                  <Button variant="outline" className="mc-slot rounded-none" disabled={page <= 1} onClick={() => changePage(page - 1)} aria-label="Previous recap page">
                    <ChevronLeft className="h-4 w-4" /> <span className="hidden sm:inline">PREVIOUS</span>
                  </Button>
                  <span className="mc-text text-sm text-muted-foreground">PAGE {page} / {recap.total_pages}</span>
                  <Button variant="outline" className="mc-slot rounded-none" disabled={page >= recap.total_pages} onClick={() => changePage(page + 1)} aria-label="Next recap page">
                    <span className="hidden sm:inline">NEXT</span> <ChevronRight className="h-4 w-4" />
                  </Button>
                </nav>
              )}
            </section>
          </>
        ) : null}
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}
