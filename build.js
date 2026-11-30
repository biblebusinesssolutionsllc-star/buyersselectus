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
const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));

// ---- sanity checks so a bad data edit fails the build instead of shipping ----
for (const p of products) {
  if (!catBySlug[p.category]) throw new Error(`Product ${p.id} has unknown category "${p.category}"`);
  if (!/^[a-z0-9-]+$/.test(p.id)) throw new Error(`Bad product id "${p.id}"`);
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

function layout({ title, description, canonical, body }) {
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
<!-- ANALYTICS SLOT (TODO-UMAMI): Tj adds the Umami script + website ID here, e.g.
<script defer src="https://cloud.umami.is/script.js" data-website-id="TODO-UMAMI-WEBSITE-ID"></script>
-->
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="wordmark" href="/">${SITE.name}</a>
    <p class="header-tag">${SITE.tagline}</p>
  </div>
  <nav class="wrap cat-nav" aria-label="Categories">
    ${categories.map((c) => `<a href="/${c.slug}/">${esc(c.name)}</a>`).join("\n    ")}
  </nav>
</header>
<main id="main" class="wrap">
${body}
</main>
<footer class="site-footer">
  <div class="wrap">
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
    <div class="ph ph-sm" role="img" aria-label="Image placeholder for ${esc(p.name)}"><span>${esc(p.name)}</span></div>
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
  <div class="ph ph-lg" role="img" aria-label="Image placeholder for ${esc(p.name)}"><span>${esc(p.name)}</span></div>
  <div class="product-body">
    <h1>${esc(p.name)}</h1>
    <p class="lede">${esc(p.summary)}</p>
    <p class="disclosure-inline">${disclosure}</p>
    <!-- ${p.linkStatus}: buy link is a placeholder until the real ${retailer} link is approved. -->
    <a class="buy" href="${esc(p.buyUrl)}" data-link-status="${p.linkStatus}" rel="sponsored nofollow">Check price on ${retailer}</a>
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
const urls = ["/", ...categories.map((c) => `/${c.slug}/`), ...products.map((p) => `/products/${p.id}/`), "/disclosure/"];
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE.url}/sitemap.xml\n`);
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${SITE.url}${u}</loc></url>`)
    .join("\n")}\n</urlset>\n`
);

console.log(`Built ${urls.length + 1} pages into dist/`);
