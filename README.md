# BuyersSelectUs

Static curated-picks affiliate site. Hosted on Cloudflare Pages (free).

## Edit content
- Categories: `data/categories.json` (rename a category = one line)
- Products: `data/products.json` (swap a product, add specs, add real links)
- Styles: `src/styles.css`

Push to `main` and Cloudflare Pages rebuilds automatically.

## Build
- Cloudflare Pages build command: `node build.js`
- Build output directory: `dist`
- No dependencies, no server, no database.

## Placeholders to fill later
| Marker | Where | What to do |
|---|---|---|
| `TODO-AFFILIATE` | `linkStatus` in products.json | Replace `buyUrl: "#"` with the real Amazon Associates link, then set `linkStatus` to `"live"`. |
| `TODO-LTK` | Fashion products | Replace with your own LTK link after LTK approval. Never reuse a creator's liketk.it link. |
| `TODO-UMAMI` | `data/settings.json` | Set `umamiWebsiteId` to turn on Umami. |
| `TODO-KIT` | `data/settings.json` | Paste the Kit inline form embed into `kitFormEmbed`. It then appears in every footer and on /deals. |
| Coupons | `coupon` per product | `{"code": "...", "discount": "15% off", "verified": "YYYY-MM-DD", "source": "Rakuten"}`. Only codes you've confirmed work. Auto-hidden after `couponMaxAgeDays` (14). |
| Price drops | `priceDrop` per product | `{"was": "$99.95", "now": "$49.95", "verified": "YYYY-MM-DDTHH:MM"}`. Auto-hidden after `priceDropMaxAgeDays` (1), in line with Amazon's 24-hour price rule. |
| `TODO-REVIEWS` | Product pages | Add real buyer review summaries only. No invented quotes or ratings. |
| Images | Product pages | Grey placeholders until Amazon's official image tools are available. Never hotlink. |

## Notes
- `_internal` fields in products.json (ASIN, snapshot price) are research notes and are **not** rendered on the site. Prices are deliberately not shown: they change daily, and Amazon's rules restrict showing prices that aren't current.
- Do not move buyersselectus.com nameservers until launch.

## Images
- Raw downloads go in `incoming-images/`, named with the target stem (e.g. `kitchen-01-stanley-quencher-ash.png`). Run `python3 tools/process_images.py` to make web-ready WebP files in `images/` (max 1200px, max 300 KB) and update `images/manifest.json`. Then delete `incoming-images/`.
- Which image goes where is set in the data files: `image` per product, `banner` per category, `heroImage` in settings.json.
- Any image whose file is missing shows the grey placeholder instead. Images are always self-hosted; never hotlink.
