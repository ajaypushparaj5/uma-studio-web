Uma Studio Munnar: Website Redesign + Enquiry Dashboard
Plan v1 · 29 Nov 2026 · Status: draft for review

1. Goals
1. A professional, editorial-quality portfolio that makes a first-time visitor in Munnar think
"premium" within seconds.
2. Fast on mobile 4G in Kerala, with image and video heavy pages loading quickly (target LCP
under 2.5s, CLS under 0.1, first-load weight under ~1 MB excluding lazy media).
3. A WhatsApp-first enquiry flow: capture shoot details from every lead and give the
photographer a dashboard that opens each client's WhatsApp chat in one click.
4. Run everything on Cloudflare's free tier on his own domain, with no monthly hosting bill.

2. What the current site tells us
WordPress + Elementor with preset layouts. Portfolio images are large -scaled.jpg files, with
no visible modern formats or responsive sizing.
Existing structure to preserve for SEO: Home, Portfolio (8 shoot types: pre-wedding, couple,
family, aerial/drone, baby/birthday, corporate, vacation, headshots/model), Gallery, Blog,
Contact.
Strong content already exists: "Photoshoots start from ₹3,500", the 7 location guides (Gap
Road, Mattupetty, Echo Point, Vattavada, Chinnakanal, Suriyanelli, Kolukkumalai), RAW/postprocess/fast-delivery promises.
The Munnar-specific keyword text is repetitive, and the contact email appears with two
different spellings ( umastuiomunnar@ vs umastudiomunnar@ ). Both are to be fixed in the
redesign.
No enquiry form or booking path, so leads leak to phone/WhatsApp without any record.

3. Decisions so far (from your answers)
Topic

Decision

WhatsApp

He uses the WhatsApp Business app. No API in v1. The form link is sent via greeting
message, away message and quick replies.

Content
updates

Both: you manage content at launch, with an upload admin as a later phase.

Video

Mostly drone reels: short looping hero clips hosted ourselves, full reels on YouTube.

Constraints

Paid client, tight deadline: ship a lean MVP first.

4. Architecture (all Cloudflare)
Visitor / WhatsApp client
│
▼
Cloudflare CDN (umastudiosmunnar.com)
├─ Static site (Astro, almost no JS)
├─ /api/enquiry (form submit)
├─ /admin (dashboard)
Cloudflare Access
├─ Database: enquiries, clients, notes
├─ Media: originals + optimized variants
└─ Bot protection on form

→ Cloudflare Pages
→ Pages Functions / Workers
→ Pages + Workers API, behind
→ D1 (SQLite)
→ R2 (no egress fees)
→ Turnstile

Why this stack:
Astro produces plain static HTML with images pre-optimized at build time. It is much faster
than WordPress, and no React is required. Dashboard interactivity can be a small amount of
vanilla JS or Alpine.
D1 (SQLite) is plenty for hundreds of enquiries a year. R2 stores media with free egress.
Cloudflare Access (free for up to 50 users) can protect /admin with email OTP or Google
login, so we don't build auth ourselves in v1.
Verify current free-tier limits before committing (Pages builds per month, Workers requests
per day, D1 reads/writes, R2 storage and operations). Expected usage for one studio is far below
them.

5. The enquiry flow (core feature)
5.1 From a WhatsApp message
1. Client messages his WhatsApp Business number.
2. Greeting message (auto, to new contacts) and quick reply ( /details ) contain a link like
umastudiosmunnar.com/enquire?src=wa .
3. Client fills the form. Because the website cannot read a WhatsApp sender's number, the form
always asks for the WhatsApp number. This is the same field web visitors fill in.
4. On submit, the enquiry is saved to D1 and the photographer gets a new-enquiry alert (email
first, Telegram bot optional).

5.2 From the website
Sticky "Plan my shoot" button in the header and on every portfolio page, plus a floating
WhatsApp button, both leading to /enquire?src=web .
Same form, same data, so both sources land in one dashboard with a "source" tag.

5.3 Form fields (keep it under ~60 seconds on a phone)
Name, WhatsApp number (default +91, normalized to E.164 on save)
Shoot type (pre-wedding / couple / family / baby / corporate / drone / other)
Preferred date or date range (or "not sure"), number of people
Location idea (dropdown of the 7 known spots plus "suggest for me"), stay/hotel in Munnar
(optional)
Budget range, notes, and a consent checkbox (India's DPDP Act: say what the data is used for)
Anti-spam: Turnstile, server-side validation, rate limiting, duplicate detection by phone
number (update the existing record instead of creating a new one)

5.4 Confirmation screen
Show "Thanks, we'll WhatsApp you shortly" with a button opening a chat with the studio, prefilled
with their reference. This also catches clients who never message first.

6. Dashboard ( /admin , mobile-first, installable as a PWA)
Pipeline view (kanban or list): New → Contacted → Quote sent → Booked → Shot → Delivered /
Lost.
Client card: all form answers, source, timestamps, private notes, quoted price, advance paid
(manual), shoot date and location.
One-click WhatsApp: button builds https://wa.me/<number>?text=<prefilled message>
with a message template per stage (e.g. quote follow-up, date confirmation). Opens WhatsApp
on his phone directly.
Search, filters (stage, shoot type, date, source), and a simple calendar or "upcoming shoots" list
to avoid double-booking.
Basic stats: enquiries per week, web vs WhatsApp, conversion to booked.
Export to CSV (so his data is never locked in).
Auth: Cloudflare Access on admin.umastudiosmunnar.com (or /admin ), allowing only his email(s).

7. Performance plan (the main complaint today)
Images
Keep untouched originals in R2 or offline. Generate AVIF + WebP + JPEG fallback at several
widths (e.g. 480/800/1200/1800/2400) at build time with sharp .
Responsive srcset / sizes , explicit width/height (no layout shift), loading="lazy" below
the fold, and a tiny blurred placeholder (LQIP/BlurHash) for each image.
Preload only the hero image. Budget: hero under ~200 KB, gallery thumbs 40–120 KB.
Cloudflare cache rules: long immutable caching for hashed assets.
Video
Hero and drone loops: 4–8 s, muted, 720p/1080p, H.264 + WebM, under ~2 MB each, poster
image shown first, loaded only when in view.

Full drone reels: YouTube/Vimeo embeds behind a click-to-load "facade" (thumbnail first, no
iframe cost until clicked). Cloudflare Stream is paid, so we avoid it on the free tier.
General
Self-host a small number of fonts (WOFF2, font-display: swap ), minimal JS, no pagebuilder bloat, Brotli via Cloudflare, HTTP/3.
Measure with Lighthouse/PageSpeed and WebPageTest from an Indian location before and
after, so the improvement can be shown to the client.

8. Design direction
Editorial and cinematic: full-bleed hero (drone loop or a strong tea-garden portrait), generous
whitespace, large imagery, restrained type.
Dark neutral base with a Munnar green/gold accent; one display serif plus one clean sans.
Galleries: masonry or justified grid with a keyboard- and swipe-friendly lightbox; hover/scroll
reveals kept subtle.
Pages: Home, Portfolio (filter by shoot type), one case-study page per shoot type, Locations
(the 7 spots with map/sample frames), Packages ("from ₹3,500", what's included: RAW, edited,
fast delivery), About, Blog, Contact, Enquire.
Trust signals: client testimonials (real ones only), Instagram feed link, years of experience,
delivery timeline.

9. SEO and migration
Keep existing URL slugs under /portfolio/... or add 301 redirects for any that change, so
current Google rankings aren't lost.
Migrate the blog posts, rewrite repetitive keyword paragraphs into readable copy, and add
LocalBusiness + Photographer schema, proper alt text, and an XML sitemap.
Claim or update the Google Business Profile and link the new site.
Cutover steps:
1. Build and review on a *.pages.dev preview.
2. Before changing nameservers, copy ALL existing DNS records, especially any MX/email
records, into Cloudflare.
3. Switch DNS to Cloudflare, attach the domain to Pages, test, and keep the old WordPress
hosting for a few weeks as a fallback.

10. Phased delivery (tight-deadline friendly)
Phase 0: Prep (get inputs)
Domain/DNS and registrar access, WordPress admin export, original photos/videos, brand
assets, packages and prices, testimonials.
Phase 1: MVP (launch target)
Astro site with the main pages and optimized image pipeline
Enquiry form + D1 storage + email alert + Turnstile

Basic dashboard (list, stages, notes, one-click WhatsApp) behind Cloudflare Access
WhatsApp Business greeting/quick-reply text provided to the photographer
Redirects, SEO basics, DNS cutover
Phase 2: Polish
Calendar/upcoming shoots, stats, message templates per stage, PWA install, Telegram alerts
Blog migration refinements, more case studies, per-album pages
Phase 3: Later
Photographer-facing upload admin (drag and drop to R2 with automatic optimization)
Client gallery delivery pages (private link + PIN) and online proofing
Optional: WhatsApp Cloud API for automatic replies if volume justifies the cost and numbermigration hassle

11. Risks and mitigations
Risk

Mitigation

Greeting message only reaches new contacts
(and contacts after a quiet period)

Also give him a /details quick reply and pin the link in
his WhatsApp Business profile/catalog

Clients skip the form

Keep it short, mobile-first, and let him send the link
manually from the dashboard

Free-tier limits

Expected usage is far below them; monitor usage in the
Cloudflare dashboard

Moving DNS breaks email

Copy all DNS records first, test mail after cutover

Personal data (phone numbers)

Consent checkbox, minimal fields, access restricted to
him, CSV export and delete function

Original media quality loss

Never overwrite originals; variants are generated at build
time

12. Open questions
1. What is the actual deadline for launch?
2. Who controls the domain registrar and DNS today, and where is the WordPress hosting?
3. Are there existing testimonials, a logo, and brand colors, or should we create a visual identity?
4. How many photos and videos should the launch portfolio include (suggest ~12 hero-quality
images per shoot type)?

5. Does he want alerts by email or Telegram, and should anyone else (staff or assistant) use the
dashboard?
6. Should the dashboard live at /admin or at admin.umastudiosmunnar.com ?

