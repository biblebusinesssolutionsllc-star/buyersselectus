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
| `TODO-UMAMI` | `build.js` `<head>` | Uncomment the Umami script and add your website ID. |
| `TODO-REVIEWS` | Product pages | Add real buyer review summaries only. No invented quotes or ratings. |
| Images | Product pages | Grey placeholders until Amazon's official image tools are available. Never hotlink. |

## Notes
- `_internal` fields in products.json (ASIN, snapshot price) are research notes and are **not** rendered on the site. Prices are deliberately not shown: they change daily, and Amazon's rules restrict showing prices that aren't current.
- Do not move buyersselectus.com nameservers until launch.
