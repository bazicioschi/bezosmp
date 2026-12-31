CREATE OR REPLACE FUNCTION public.get_yearly_recap(
  recap_year integer,
  recap_page integer DEFAULT 1,
  recap_page_size integer DEFAULT 10
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $function$
DECLARE
  safe_page integer := GREATEST(COALESCE(recap_page, 1), 1);
  safe_page_size integer := LEAST(GREATEST(COALESCE(recap_page_size, 10), 1), 50);
  result jsonb;
BEGIN
  IF recap_year IS NULL OR recap_year < 2000 OR recap_year > 3000 THEN
    RAISE EXCEPTION 'Invalid recap year';
  END IF;

  WITH profile_privacy AS (
    SELECT
      p.user_id,
      p.username,
      p.avatar_url,
      (
        COALESCE(p.is_private, false)
        OR CASE
          WHEN p.bio LIKE '%|||BEZOSMP_PRIV|||%'
          THEN COALESCE(((split_part(p.bio, '|||BEZOSMP_PRIV|||', 2)::jsonb) ->> 'p')::boolean, false)
          ELSE false
        END
      ) AS is_private,
      CASE
        WHEN p.bio LIKE '%|||BEZOSMP_PRIV|||%'
        THEN COALESCE((split_part(p.bio, '|||BEZOSMP_PRIV|||', 2)::jsonb) -> 'v', '[]'::jsonb)
        ELSE '[]'::jsonb
      END AS allowed_viewers
    FROM public.profiles p
  ),
  all_visible_posts AS (
    SELECT p.*
    FROM public.posts p
    LEFT JOIN profile_privacy pp ON pp.user_id = p.user_id
    WHERE p.blocked = false
      AND (
        pp.user_id IS NULL
        OR NOT pp.is_private
        OR p.user_id = auth.uid()
        OR (pp.allowed_viewers ? auth.uid()::text)
      )
  ),
  year_posts AS (
    SELECT p.*
    FROM all_visible_posts p
    WHERE p.created_at >= make_timestamptz(recap_year, 1, 1, 0, 0, 0, 'UTC')
      AND p.created_at < make_timestamptz(recap_year + 1, 1, 1, 0, 0, 0, 'UTC')
  ),
  like_counts AS (
    SELECT yp.id AS post_id, COUNT(l.id)::integer AS likes_count
    FROM year_posts yp
    LEFT JOIN public.likes l ON l.post_id = yp.id
    GROUP BY yp.id
  ),
  comment_counts AS (
    SELECT yp.id AS post_id, COUNT(c.id)::integer AS comments_count
    FROM year_posts yp
    LEFT JOIN public.comments c ON c.post_id = yp.id
    GROUP BY yp.id
  ),
  post_stats AS (
    SELECT
      yp.*,
      COALESCE(lc.likes_count, 0) AS likes_count,
      COALESCE(cc.comments_count, 0) AS comments_count
    FROM year_posts yp
    LEFT JOIN like_counts lc ON lc.post_id = yp.id
    LEFT JOIN comment_counts cc ON cc.post_id = yp.id
  ),
  follower_counts AS (
    SELECT f.following_id AS user_id, COUNT(*)::integer AS followers_count
    FROM public.follows f
    GROUP BY f.following_id
  ),
  user_stats AS (
    SELECT
      pp.user_id,
      pp.username,
      pp.avatar_url,
      COUNT(ps.id)::integer AS posts_count,
      COALESCE(SUM(ps.likes_count), 0)::integer AS likes_received,
      COALESCE(SUM(ps.comments_count), 0)::integer AS comments_received,
      COALESCE(fc.followers_count, 0)::integer AS followers_count
    FROM post_stats ps
    JOIN profile_privacy pp ON pp.user_id = ps.user_id
    LEFT JOIN follower_counts fc ON fc.user_id = pp.user_id
    GROUP BY pp.user_id, pp.username, pp.avatar_url, fc.followers_count
  ),
  totals AS (
    SELECT
      COUNT(*)::integer AS total_posts,
      COALESCE(SUM(likes_count), 0)::integer AS total_likes,
      COALESCE(SUM(comments_count), 0)::integer AS total_comments
    FROM post_stats
  ),
  available_years AS (
    SELECT COALESCE(jsonb_agg(year ORDER BY year DESC), '[]'::jsonb) AS years
    FROM (
      SELECT DISTINCT EXTRACT(YEAR FROM created_at)::integer AS year
      FROM all_visible_posts
    ) y
  ),
  top_posts_json AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'content', left(content, 500),
          'image_url', image_url,
          'video_url', video_url,
          'created_at', created_at,
          'user_id', user_id,
          'username', username,
          'avatar_url', avatar_url,
          'likes_count', likes_count,
          'comments_count', comments_count
        ) ORDER BY likes_count DESC, comments_count DESC, created_at DESC, id DESC
      ),
      '[]'::jsonb
    ) AS posts
    FROM (
      SELECT ps.*, pp.username, pp.avatar_url
      FROM post_stats ps
      JOIN profile_privacy pp ON pp.user_id = ps.user_id
      ORDER BY ps.likes_count DESC, ps.comments_count DESC, ps.created_at DESC, ps.id DESC
      LIMIT 5
    ) top
  ),
  paged_posts AS (
    SELECT
      ps.*,
      pp.username,
      pp.avatar_url,
      co.username AS co_author_username,
      co.avatar_url AS co_author_avatar_url
    FROM post_stats ps
    JOIN profile_privacy pp ON pp.user_id = ps.user_id
    LEFT JOIN public.profiles co ON co.user_id = ps.co_author_id
    ORDER BY ps.created_at DESC, ps.id DESC
    LIMIT safe_page_size
    OFFSET (safe_page - 1) * safe_page_size
  ),
  paged_posts_json AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'content', content,
          'image_url', image_url,
          'video_url', video_url,
          'file_url', file_url,
          'file_name', file_name,
          'file_size', file_size,
          'created_at', created_at,
          'user_id', user_id,
          'username', username,
          'avatar_url', avatar_url,
          'likes_count', likes_count,
          'comments_count', comments_count,
          'user_liked', EXISTS (
            SELECT 1 FROM public.likes l
            WHERE l.post_id = paged_posts.id AND l.user_id = auth.uid()
          ),
          'co_author_id', co_author_id,
          'co_author_username', co_author_username,
          'co_author_avatar_url', co_author_avatar_url,
          'pinned', pinned,
          'tag', tag
        ) ORDER BY created_at DESC, id DESC
      ),
      '[]'::jsonb
    ) AS posts
    FROM paged_posts
  ),
  user_stats_json AS (
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'user_id', user_id,
          'username', username,
          'avatar_url', avatar_url,
          'posts_count', posts_count,
          'likes_received', likes_received,
          'comments_received', comments_received,
          'followers_count', followers_count
        )
      ),
      '[]'::jsonb
    ) AS users
    FROM user_stats
  )
  SELECT jsonb_build_object(
    'year', recap_year,
    'page', safe_page,
    'page_size', safe_page_size,
    'total_posts', t.total_posts,
    'total_pages', GREATEST(CEIL(t.total_posts::numeric / safe_page_size), 1)::integer,
    'total_likes', t.total_likes,
    'total_comments', t.total_comments,
    'available_years', ay.years,
    'user_stats', us.users,
    'top_posts', tp.posts,
    'posts', ppj.posts
  )
  INTO result
  FROM totals t, available_years ay, user_stats_json us, top_posts_json tp, paged_posts_json ppj;

  RETURN result;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_yearly_recap(integer, integer, integer) TO anon, authenticated, service_role;