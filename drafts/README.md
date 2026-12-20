# Drafts for the week of 2026-12-21

Nothing here is published. You review each draft, then schedule it in WordPress.

| Date | Title | Column | Status |
|---|---|---|---|
| Mon 2026-12-21 | Budget Airline Economy for Tall Passengers: Seats and Bags | Travel | Draft written, waiting for your review |
| Wed 2026-12-23 | A Huberman Morning Routine, Adapted for the Gym | Health | Draft written, short (about 1,130 words), needs more from you |
| Sat 2026-12-26 (Fri 12-25 is a holiday) | The Apps I Use Every Week Living in South Korea | Tech | Draft written, short (about 1,050 words), needs more from you |
| Sun 2026-12-27 | Teaching in South Korea as a Career Break: What to Know | Advice | Draft written, waiting for your review |

## Publish in date order

The Sunday article links to the Saturday article (`/korea-apps-i-use-weekly/`), and the Wednesday article links to existing posts only. If you publish out of order, that link will 404 until the Saturday post is live. Keep the slug in each `.meta.json` exactly, because the internal links depend on it.

## SEO checklist for each post

- Rank Math SEO title, description and focus keyword: copy from the `.meta.json`.
- Slug: copy from the `.meta.json`.
- Category: as listed. Add the tags listed in the `.meta.json`.
- Featured image: set image 1, with its alt text. Rank Math and social shares use it.
- Image alt text and captions: from the `.meta.json`. Credit stock photos in the caption, not in the alt text.
- Leave canonical, robots and schema at the Rank Math defaults.
- After publishing, run the URL through Google Search Console's URL Inspection and request indexing.

## How to schedule a draft

1. In WordPress, go to Posts, Add New. Paste the title.
2. Switch the editor to Code editor and paste the contents of the `.html` file. After uploading your photos to the Media Library, replace the `IMAGE_1_URL` and `IMAGE_2_URL` placeholders, and set the featured image.
3. Set the category. In the Rank Math box set the SEO title, description and focus keyword from the `.meta.json` file.
4. Set the URL slug.
5. In Publish, choose the date and time, then press Schedule (not Publish).
6. After it goes live, check the page once on a phone.
