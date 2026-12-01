// BuyersSelectUs static site generator. No dependencies.
// Run: node build.js  -> writes the site to ./dist
// Content lives in data/categories.json and data/products.json — edit those, not this file.

const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");
const SITE = {
  name: "BuyersSelectUs",
  tagline: "Curated picks, honest videos.",
  intro: "A short list of products we think are worth your money, with plain facts and honest video demos. No fake reviews, ever.",
  url: "https://buyersselectus.com",
};
const AMAZON_DISCLOSURE = "As an Amazon Associate I earn from qualifying purchases.";
const LTK_DISCLOSURE = "This page contains LTK affiliate links. We may earn a commission if you buy through them, at no extra cost to you.";

const categories = JSON.parse(fs.readFileSync(path.join(ROOT, "data/categories.json"), "utf8"));
const products = JSON.parse(fs.readFileSync(path.join(ROOT, "data/products.json"), "utf8"));
const settings = JSON.parse(fs.readFileSync(path.join(ROOT, "data/settings.json"), "utf8"));
const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));
const DAY = 86400000;
const NOW = Date.now();

// ---- sanity checks so a bad data edit fails the build instead of shipping ----
const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}/.test(s) && !isNaN(Date.parse(s));
for (const p of products) {
  if (!catBySlug[p.category]) throw new Error(`Product ${p.id} has unknown category "${p.category}"`);
  if (!/^[a-z0-9-]+$/.test(p.id)) throw new Error(`Bad product id "${p.id}"`);
  if (p.coupon) {
    const c = p.coupon;
    if (!c.code || !c.discount || !isDate(c.verified))
      throw new Error(`Product ${p.id}: coupon needs code, discount and a verified date (YYYY-MM-DD). Only list codes you have confirmed work.`);
  }
  if (p.priceDrop) {
    const d = p.priceDrop;
    if (!d.was || !d.now || !isDate(d.verified))
      throw new Error(`Product ${p.id}: priceDrop needs was, now and a verified date/time.`);
  }
}

// A coupon or price drop is only shown while it is fresh. Expired ones are dropped at build
// time AND hidden in the browser by expiry.js, so a stale code disappears even without a redeploy.
const expiresAt = (verified, maxDays) => Date.parse(verified) + maxDays * DAY;
const fresh = (verified, maxDays) => expiresAt(verified, maxDays) > NOW;
const liveCoupon = (p) => (p.coupon && fresh(p.coupon.verified, settings.couponMaxAgeDays) ? p.coupon : null);
const liveDrop = (p) => (p.priceDrop && fresh(p.priceDrop.verified, settings.priceDropMaxAgeDays) ? p.priceDrop : null);
const fmtDate = (s) =>
  new Date(Date.parse(s)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

// "Get the weekly deals" signup. Renders the Kit embed from data/settings.json when present;
// until then it shows an honest "opening soon" note (no fake form that silently drops emails).
// ---- self-hosted images ----
// images/manifest.json is written by tools/process_images.py (width/height per file).
// If a file is missing, the grey placeholder is shown instead, so a failed download never breaks a page.
const IMG_DIR = path.join(ROOT, "images");
const manifestPath = path.join(IMG_DIR, "manifest.json");
const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
function img(image, { cls = "", eager = false, sizes = "100vw" } = {}) {
  if (!image || !image.file) return "";
  const m = manifest[image.file];
  if (!m || !fs.existsSync(path.join(IMG_DIR, image.file))) return "";
  return `<img class="${cls}" src="/images/${image.file}" alt="${esc(image.alt)}" width="${m.width}" height="${m.height}" sizes="${sizes}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}
const placeholder = (p, size) =>
  `<div class="ph ph-${size}" role="img" aria-label="Image placeholder for ${esc(p.name)}"><span>${esc(p.name)}</span></div>`;
function productImg(p, size, eager) {
  const tag = img(p.image, { cls: `pimg pimg-${size}`, eager, sizes: size === "lg" ? "(min-width: 900px) 520px, 100vw" : "(min-width: 900px) 250px, 50vw" });
  return tag ? `<div class="pimg-frame pimg-frame-${size}">${tag}</div>` : placeholder(p, size);
}
function banner(image, credit, eager) {
  const tag = img(image, { cls: "banner-img", eager, sizes: "(min-width: 1080px) 1044px, 100vw" });
  if (!tag) return "";
  const cr = credit
    ? `<figcaption class="credit">${credit.url ? `<a href="${esc(credit.url)}" rel="noopener">${esc(credit.text)}</a>` : esc(credit.text)}</figcaption>`
    : "";
  return `<figure class="banner">${tag}${cr}</figure>`;
}

function signupBlock(where) {
  const id = `signup-${where}`;
  return `<section class="signup signup-${where}" aria-labelledby="${id}">
  <h2 id="${id}">Get the weekly deals</h2>
  <p>Verified price drops and working coupon codes, once a week. No spam.</p>
  ${
    settings.kitFormEmbed
      ? `<div class="kit-embed">${settings.kitFormEmbed}</div>`
      : `<!-- TODO-KIT: email signup embed slot. Paste the Kit form embed into kitFormEmbed in data/settings.json. -->
  <p class="signup-soon" data-kit-slot="TODO-KIT">Signup opens soon.</p>`
  }
</section>`;
}

function couponHtml(p, c) {
  return `<div class="coupon" data-expires="${new Date(expiresAt(c.verified, settings.couponMaxAgeDays)).toISOString()}">
  <p class="coupon-discount">${esc(c.discount)}</p>
  <p>Code: <code class="coupon-code">${esc(c.code)}</code></p>
  <p class="coupon-meta">Verified working ${esc(fmtDate(c.verified))}${c.source ? ` · via ${esc(c.source)}` : ""}</p>
</div>`;
}

function dropHtml(d) {
  return `<div class="drop" data-expires="${new Date(expiresAt(d.verified, settings.priceDropMaxAgeDays)).toISOString()}">
  <p><s>${esc(d.was)}</s> <strong>${esc(d.now)}</strong></p>
  <p class="coupon-meta">Price checked ${esc(fmtDate(d.verified))}. Prices change; confirm at checkout.</p>
</div>`;
}

function layout({ title, description, canonical, body, footerSignup = true }) {
  const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name} — ${SITE.tagline}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE.url}${canonical}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="website">
<link rel="icon" href="data:,">
<link rel="stylesheet" href="/styles.css">
${
    settings.umamiWebsiteId
      ? `<script defer src="${esc(settings.umamiScriptUrl)}" data-website-id="${esc(settings.umamiWebsiteId)}"></script>`
      : `<!-- ANALYTICS SLOT (TODO-UMAMI): set umamiWebsiteId in data/settings.json to turn on Umami. -->`
  }
<script defer src="/expiry.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="wordmark" href="/">${SITE.name}</a>
    <p class="header-tag">${SITE.tagline}</p>
  </div>
  <nav class="wrap cat-nav" aria-label="Categories">
    <a class="nav-deals" href="/deals/">Deals</a>
    ${categories.map((c) => `<a href="/${c.slug}/">${esc(c.name)}</a>`).join("\n    ")}
  </nav>
</header>
<main id="main" class="wrap">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
    ${
      footerSignup
        ? signupBlock("footer")
        : `<p class="signup-pointer"><a href="#signup-deals">Get the weekly deals</a>: sign up in the box above.</p>`
    }
    <p class="disclosure">${AMAZON_DISCLOSURE} Fashion picks use LTK affiliate links. <a href="/disclosure/">Read our full disclosure</a>.</p>
    <p class="fine">&copy; ${new Date().getFullYear()} ${SITE.name}. Prices and availability change often; check the retailer for current details.</p>
  </div>
</footer>
</body>
</html>
`;
}

function card(p) {
  const cat = catBySlug[p.category];
  return `<li class="card">
  <a href="/products/${p.id}/">
    ${productImg(p, "sm", false)}
    <span class="card-cat">${esc(cat.name)}</span>
    <h3>${esc(p.name)}</h3>
    <p>${esc(p.summary)}</p>
  </a>
</li>`;
}

const grid = (list) => `<ul class="grid">\n${list.map(card).join("\n")}\n</ul>`;

function write(rel, html) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

// ---- clean output ----
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, "src"))) fs.copyFileSync(path.join(ROOT, "src", f), path.join(OUT, f));
if (fs.existsSync(IMG_DIR))
  fs.cpSync(IMG_DIR, path.join(OUT, "images"), { recursive: true, filter: (src) => !src.endsWith("manifest.json") });

// ---- home ----
write(
  "index.html",
  layout({
    title: "",
    description: `${SITE.tagline} ${SITE.intro}`,
    canonical: "/",
    body: `<section class="hero">
  <h1>${SITE.name}</h1>
  <p class="hero-tag">${SITE.tagline}</p>
  <p class="hero-intro">${SITE.intro}</p>
  ${banner(settings.heroImage, null, true)}
</section>
<section aria-labelledby="cats-h">
  <h2 id="cats-h">Shop by category</h2>
  <ul class="cat-cards">
    ${categories
      .map((c) => {
        const n = products.filter((p) => p.category === c.slug).length;
        return `<li><a href="/${c.slug}/"><strong>${esc(c.name)}</strong><span>${esc(c.description)}</span><em>${n} pick${n === 1 ? "" : "s"}</em></a></li>`;
      })
      .join("\n    ")}
  </ul>
</section>
<section aria-labelledby="picks-h">
  <h2 id="picks-h">Featured picks</h2>
  ${grid(products)}
</section>`,
  })
);

// ---- category pages ----
for (const c of categories) {
  const list = products.filter((p) => p.category === c.slug);
  write(
    `${c.slug}/index.html`,
    layout({
      title: c.name,
      description: c.description,
      canonical: `/${c.slug}/`,
      body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <span>${esc(c.name)}</span></nav>
<h1>${esc(c.name)}</h1>
<p class="lede">${esc(c.description)}</p>
${banner(c.banner, c.banner && c.banner.credit, true)}
${list.length ? grid(list) : `<p>Picks coming soon.</p>`}`,
    })
  );
}

// ---- product pages ----
for (const p of products) {
  const c = catBySlug[p.category];
  const isLtk = p.linkStatus === "TODO-LTK" || c.affiliate === "ltk";
  const disclosure = isLtk ? LTK_DISCLOSURE : AMAZON_DISCLOSURE;
  const retailer = isLtk ? "LTK" : "Amazon";
  write(
    `products/${p.id}/index.html`,
    layout({
      title: p.name,
      description: `${p.summary} Facts and specs for the ${p.name}, curated by ${SITE.name}.`,
      canonical: `/products/${p.id}/`,
      body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/${c.slug}/">${esc(c.name)}</a> / <span>${esc(p.name)}</span></nav>
<article class="product">
  ${productImg(p, "lg", true)}
  <div class="product-body">
    <h1>${esc(p.name)}</h1>
    <p class="lede">${esc(p.summary)}</p>
    <p class="disclosure-inline">${disclosure}</p>
    <!-- ${p.linkStatus}: buy link is a placeholder until the real ${retailer} link is approved. -->
    <a class="buy" href="${esc(p.buyUrl)}" data-link-status="${p.linkStatus}" rel="sponsored nofollow">Check price on ${retailer}</a>
    <h2>Coupon code</h2>
    <!-- Coupon slot: data field "coupon" in products.json. Only verified, working codes. Never invent one. -->
    <div class="coupon-slot">
      ${liveCoupon(p) ? couponHtml(p, liveCoupon(p)) : ""}
      ${liveDrop(p) ? dropHtml(liveDrop(p)) : ""}
      <p class="coupon-empty"${liveCoupon(p) || liveDrop(p) ? " hidden" : ""}>No verified coupon right now. We only list codes after confirming they work.</p>
    </div>
    <h2>Facts &amp; specs</h2>
    <ul class="specs">
      ${p.specs.map((s) => `<li${s.startsWith("TODO") ? ' class="todo"' : ""}>${esc(s)}</li>`).join("\n      ")}
    </ul>
    <h2>What buyers say</h2>
    <!-- TODO-REVIEWS: add a summary of real buyer reviews here. Never invent quotes or ratings. -->
    <p class="todo-box">Coming soon: a plain summary of what real buyers report.</p>
  </div>
</article>`,
    })
  );
}

// ---- disclosure ----
write(
  "disclosure/index.html",
  layout({
    title: "Affiliate disclosure",
    description: `How ${SITE.name} makes money: affiliate links from Amazon and LTK, explained in plain language.`,
    canonical: "/disclosure/",
    body: `<article class="prose">
<h1>Affiliate disclosure</h1>
<p><strong>${AMAZON_DISCLOSURE}</strong></p>
<p>Here's what that means in plain language:</p>
<ul>
  <li>Some links on this site are <strong>affiliate links</strong>. If you click one and buy something, the store may pay us a small commission.</li>
  <li><strong>You don't pay more.</strong> The price is the same whether you use our link or not.</li>
  <li>Our Kitchen, Automotive and Luxury pre-loved links go through the <strong>Amazon Associates</strong> program. Our Fashion links go through <strong>LTK</strong>.</li>
  <li>Commissions never decide what we feature. We pick products for proven demand and value, and we show facts, not hype.</li>
  <li>We don't publish fake reviews, made-up ratings or invented buyer quotes. When we summarize what buyers say, it comes from real reviews.</li>
  <li>For pre-loved luxury items we only link authenticated resellers.</li>
  <li>Prices and availability change often. Always check the final price on the retailer's site before you buy.</li>
</ul>
<p>Questions? We're happy to explain how any link on this site works.</p>
</article>`,
  })
);

// ---- deals ----
{
  const sections = categories
    .map((c) => {
      const items = products
        .filter((p) => p.category === c.slug && (liveCoupon(p) || liveDrop(p)))
        .map(
          (p) => `<li class="deal-item">
  <h3><a href="/products/${p.id}/">${esc(p.name)}</a></h3>
  ${liveDrop(p) ? dropHtml(liveDrop(p)) : ""}
  ${liveCoupon(p) ? couponHtml(p, liveCoupon(p)) : ""}
</li>`
        );
      return items.length
        ? `<section class="deal-lane" aria-labelledby="deals-${c.slug}"><h2 id="deals-${c.slug}">${esc(c.name)}</h2><ul class="deal-list">${items.join("\n")}</ul></section>`
        : "";
    })
    .join("\n");
  write(
    "deals/index.html",
    layout({
      title: "Today's deals",
      description: "Verified price drops and working coupon codes on BuyersSelectUs picks across Kitchen, Automotive, Fashion and Luxury pre-loved.",
      canonical: "/deals/",
      body: `<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Deals</span></nav>
<h1>Today's deals</h1>
<p class="lede">Price drops and coupon codes on our picks. Every code is tested before it goes up, shows the date we verified it, and comes down when it stops working.</p>
<p class="disclosure-inline">${AMAZON_DISCLOSURE} Fashion deals use LTK affiliate links. <a href="/disclosure/">How our links work</a>.</p>
<div class="deals">
${sections}
<p class="deals-empty"${sections.trim() ? " hidden" : ""}>No verified deals right now. We'd rather show nothing than a code that doesn't work. Check back soon, or get them by email below.</p>
</div>
${signupBlock("deals")}`,
      footerSignup: false,
    })
  );
}

// ---- 404 ----
write(
  "404.html",
  layout({
    title: "Page not found",
    description: "That page doesn't exist.",
    canonical: "/404",
    body: `<section class="hero">
  <h1>Page not found</h1>
  <p class="hero-intro">That page doesn't exist. Try one of our categories or go <a href="/">back home</a>.</p>
</section>`,
  })
);

// ---- robots + sitemap ----
const urls = ["/", ...categories.map((c) => `/${c.slug}/`), ...products.map((p) => `/products/${p.id}/`), "/deals/", "/disclosure/"];
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE.url}/sitemap.xml\n`);
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${SITE.url}${u}</loc></url>`)
    .join("\n")}\n</urlset>\n`
);

console.log(`Built ${urls.length + 1} pages into dist/`);
