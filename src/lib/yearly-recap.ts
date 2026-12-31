export interface RecapUserStats {
  user_id: string;
  username: string;
  avatar_url: string | null;
  posts_count: number;
  likes_received: number;
  comments_received: number;
  followers_count: number;
}

export interface RecapPost {
  id: string;
  content: string;
  image_url: string | null;
  video_url: string | null;
  file_url: string | null;
  file_name: string | null;
  file_size: number | null;
  created_at: string;
  user_id: string;
  username: string;
  avatar_url: string | null;
  likes_count: number;
  comments_count: number;
  user_liked: boolean;
  co_author_id: string | null;
  co_author_username: string | null;
  co_author_avatar_url: string | null;
  pinned: boolean;
  tag: string | null;
}

export interface RecapTopPost {
  id: string;
  content: string;
  image_url: string | null;
  video_url: string | null;
  created_at: string;
  user_id: string;
  username: string;
  avatar_url: string | null;
  likes_count: number;
  comments_count: number;
}

export interface YearlyRecapData {
  year: number;
  page: number;
  page_size: number;
  total_posts: number;
  total_pages: number;
  total_likes: number;
  total_comments: number;
  available_years: number[];
  user_stats: RecapUserStats[];
  top_posts: RecapTopPost[];
  posts: RecapPost[];
}

export function rankMostActiveUsers(users: RecapUserStats[]) {
  return [...users].sort((a, b) =>
    b.posts_count - a.posts_count
    || b.likes_received - a.likes_received
    || b.followers_count - a.followers_count
    || a.username.localeCompare(b.username)
  );
}

export function selectBestUser(users: RecapUserStats[]) {
  return [...users].sort((a, b) =>
    b.likes_received - a.likes_received
    || b.followers_count - a.followers_count
    || b.posts_count - a.posts_count
    || a.username.localeCompare(b.username)
  )[0] ?? null;
}

export function getRecapYears(availableYears: number[], currentYear: number) {
  return [...new Set([currentYear, ...availableYears])].sort((a, b) => b - a);
}

export function normalizeRecapYear(value: string | null, fallback: number) {
  if (!value) return fallback;
  const year = Number(value);
  return Number.isInteger(year) && year >= 2000 && year <= 3000 ? year : fallback;
}

/**
 * The recap season runs every year from December 29 to January 30 (local time), with no yearly edits.
 * Returns the year being recapped (the year that is ending or just ended), or null outside the season.
 */
export function getRecapSeasonYear(now: Date = new Date()): number | null {
  const month = now.getMonth();
  const day = now.getDate();
  if (month === 11 && day >= 29) return now.getFullYear();
  if (month === 0 && day <= 30) return now.getFullYear() - 1;
  return null;
}

export interface RecapImageRow {
  user_id: string;
  image_url: string | null;
  created_at: string;
}

export interface RecapMonth {
  /** 0 = January */
  month: number;
  images: string[];
}

/** Posts store either one image URL or a JSON array of URLs. */
export function parsePostImages(imageUrl: string | null | undefined): string[] {
  if (!imageUrl) return [];
  if (!imageUrl.startsWith('[')) return [imageUrl];
  try {
    const parsed: unknown = JSON.parse(imageUrl);
    return Array.isArray(parsed) ? parsed.filter((url): url is string => typeof url === 'string' && url !== '') : [];
  } catch {
    return [];
  }
}

/**
 * Groups posted images by month (UTC, like get_yearly_recap), skipping months without images.
 * Only authors in visibleUserIds are used, so private accounts stay out of the recap.
 */
export function groupImagesByMonth(rows: RecapImageRow[], visibleUserIds: Set<string>): RecapMonth[] {
  const months = new Map<number, string[]>();
  for (const row of rows) {
    if (!visibleUserIds.has(row.user_id)) continue;
    const images = parsePostImages(row.image_url);
    if (!images.length) continue;
    const month = new Date(row.created_at).getUTCMonth();
    months.set(month, [...(months.get(month) ?? []), ...images]);
  }
  return [...months].sort(([a], [b]) => a - b).map(([month, images]) => ({ month, images }));
}

/** Picks up to `count` items spread evenly over the list, so the whole month is represented. */
export function pickSpread<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  return Array.from({ length: count }, (_, i) => items[Math.floor((i * items.length) / count)]);
}
