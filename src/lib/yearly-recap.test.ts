import { describe, expect, it } from 'vitest';
import { getRecapSeasonYear, getRecapYears, normalizeRecapYear, rankMostActiveUsers, selectBestUser, type RecapUserStats } from './yearly-recap';

function member(id: string, posts: number, likes: number, followers: number): RecapUserStats {
  return {
    user_id: id,
    username: id,
    avatar_url: null,
    posts_count: posts,
    likes_received: likes,
    comments_received: 0,
    followers_count: followers,
  };
}

describe('yearly recap', () => {
  it('adds future years automatically without manual edits', () => {
    expect(getRecapYears([2026], 2027)).toEqual([2027, 2026]);
    expect(getRecapYears([2026, 2028], 2027)).toEqual([2028, 2027, 2026]);
  });

  it('chooses the best user by likes, then followers', () => {
    const users = [member('most-posts', 20, 40, 2), member('tied-more-followers', 3, 40, 12), member('tied-fewer-followers', 4, 40, 8)];
    expect(selectBestUser(users)?.user_id).toBe('tied-more-followers');
    expect(selectBestUser([member('lower-likes', 30, 20, 100), member('higher-likes', 1, 21, 0)])?.user_id).toBe('higher-likes');
  });

  it('ranks most active users by post count first', () => {
    const users = [member('popular', 1, 100, 100), member('active', 5, 2, 0)];
    expect(rankMostActiveUsers(users).map(user => user.user_id)).toEqual(['active', 'popular']);
  });

  it('rejects invalid year links and accepts future years', () => {
    expect(normalizeRecapYear('2028', 2026)).toBe(2028);
    expect(normalizeRecapYear('not-a-year', 2026)).toBe(2026);
    expect(normalizeRecapYear('1999', 2026)).toBe(2026);
  });

  it('opens the recap season from December 29 to January 30 every year', () => {
    expect(getRecapSeasonYear(new Date(2026, 11, 28))).toBeNull();
    expect(getRecapSeasonYear(new Date(2026, 11, 29))).toBe(2026);
    expect(getRecapSeasonYear(new Date(2026, 11, 31, 23, 59))).toBe(2026);
    expect(getRecapSeasonYear(new Date(2027, 0, 1))).toBe(2026);
    expect(getRecapSeasonYear(new Date(2027, 0, 30, 23, 59))).toBe(2026);
    expect(getRecapSeasonYear(new Date(2027, 0, 31))).toBeNull();
    expect(getRecapSeasonYear(new Date(2031, 11, 30))).toBe(2031);
    expect(getRecapSeasonYear(new Date(2027, 5, 15))).toBeNull();
  });
});
