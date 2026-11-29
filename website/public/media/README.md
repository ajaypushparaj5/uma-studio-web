# Uma Studio Munnar — Media Assets (`public/media/`)

All website photos and videos live inside this folder so you can replace stock assets with your real Munnar photography and drone reels anytime — **without editing any code**.

---

## Folder Structure

### Videos (`website/public/media/videos/`)
| Filename | Used Where | Recommended Format & Size |
|---|---|---|
| `mountain-flyover.webm` | Aerial Drone Showcase section | Muted 6–12s drone reel preview, 720p/1080p, ideally **< 3 MB** |

*(A backup clip `hero-aerial.webm` is also stored in `videos/` if you later want a video hero.)*

### Images (`website/public/media/images/` — WebP format)
| Filename | Used Where | Recommended Aspect |
|---|---|---|
| `hero.webp` | Full-bleed Hero image (high-priority LCP) | Landscape (`16:9` / `1600×900+`) |
| `service-photography.webp` | Services — Photography column | Portrait (`4:5`) |
| `service-videography.webp` | Services — Videography column | Square / Landscape (`1:1` / `4:3`) |
| `service-drone.webp` | Services — Drone Shoots column | Landscape (`4:3`) |
| `kolukkumalai.webp` | Locations — Kolukkumalai (lead frame) | Landscape (`16:10`) |
| `gap-road.webp` | Locations — Gap Road | Portrait (`3:4`) |
| `mattupetty.webp` | Locations — Mattupetty Dam | Landscape (`16:9`) |
| `echo-point.webp` | Locations — Echo Point | Landscape (`16:10`) |
| `vattavada.webp` | Locations — Vattavada | Landscape (`16:10`) |
| `chinnakanal.webp` | Locations — Chinnakanal | Landscape (`4:3`) |
| `suryanelli.webp` | Locations — Suryanelli | Landscape (`16:10`) |

---

## Where to Put Assets on Cloudflare

You have two options when deploying to Cloudflare:

### Option A — Keep in `public/media/` (Simplest for Launch)
- Cloudflare Pages serves everything inside `website/public/media/` directly from Cloudflare's global CDN.
- Keep individual images compressed (WebP/JPEG under **200–300 KB**) and hero loops under **2–4 MB** for fast 4G loading in Kerala.
- Cloudflare Pages free tier allows files up to **25 MiB per file** and **20,000 files** total.

### Option B — Offload to Cloudflare R2 (Recommended as Portfolio Grows)
1. In **Cloudflare Dashboard → R2 Object Storage**, create a bucket named `uma-studio-media`.
2. Upload the `images/` and `videos/` folders into that bucket (preserving the exact folder names `images/...` and `videos/...`).
3. Enable a **Custom Domain** on the bucket (e.g. `https://media.umastudiosmunnar.com`) — R2 has **zero egress fees** and automatic Cloudflare CDN caching.
4. Set in `website/.env` (and in Cloudflare Pages Environment Variables):
   ```env
   PUBLIC_MEDIA_BASE_URL=https://media.umastudiosmunnar.com
   ```
5. Every image and video URL on the site (`src/lib/media.ts`) automatically switches from `/media/...` to `https://media.umastudiosmunnar.com/...`!
