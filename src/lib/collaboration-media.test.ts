import { describe, expect, it } from 'vitest';
import { collaborationMediaFields } from './collaboration-media';

describe('homepage collaboration attachments', () => {
  it('keeps a single image in the invitation', () => {
    expect(collaborationMediaFields(['https://example.com/picture.png'], '', 'Caption')).toEqual({
      image_urls: '["https://example.com/picture.png"]', video_url: null, post_text: 'Caption',
    });
  });
  it('keeps all images and the video together', () => {
    expect(collaborationMediaFields(['one.png', 'two.png'], 'clip.mp4', ' Caption ')).toEqual({
      image_urls: '["one.png","two.png"]', video_url: 'clip.mp4', post_text: 'Caption',
    });
  });
  it('keeps text-only invitations compatible', () => {
    expect(collaborationMediaFields([], '', '')).toEqual({ image_urls: null, video_url: null, post_text: null });
  });
});
