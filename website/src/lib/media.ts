/**
 * Central media resolver for Uma Studio Munnar.
 *
 * By default, all photos & videos are served from `website/public/media/`.
 * To move media to Cloudflare R2 later without changing any page code:
 * 1. Upload the `website/public/media/` folder to your Cloudflare R2 bucket.
 * 2. Attach a custom domain (e.g. https://media.umastudiosmunnar.com) or R2 public URL.
 * 3. Set PUBLIC_MEDIA_BASE_URL=https://media.umastudiosmunnar.com in `.env`.
 */
export function mediaUrl(relativePath: string): string {
  const cleanPath = relativePath.replace(/^\/+/, "");
  const baseUrl = (
    import.meta.env.PUBLIC_MEDIA_BASE_URL ||
    process.env.PUBLIC_MEDIA_BASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  if (baseUrl) {
    return `${baseUrl}/${cleanPath}`;
  }
  return `/media/${cleanPath}`;
}
