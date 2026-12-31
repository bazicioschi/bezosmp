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
