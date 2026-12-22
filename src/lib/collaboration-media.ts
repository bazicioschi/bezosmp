/** Keep the same attachments when a draft becomes a collaboration invitation. */
export function collaborationMediaFields(images: string[], video: string, caption: string) {
  return {
    image_urls: images.length ? JSON.stringify(images) : null,
    video_url: video || null,
    post_text: caption.trim() || null,
  };
}
