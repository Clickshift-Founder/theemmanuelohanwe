// Builds /writing, its articles, sitemap.xml and robots.txt, and keeps canonical links on every page.
//   node tools/build-writing.js
// Articles live in tools/writing/*.js. Facts about Emmanuel come only from clickbot founder/PROFILE.md. After adding one,
// run this, look at the page, commit and push. The main address is www (the bare domain redirects to it).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), SITE = 'https://www.theemmanuelohanwe.com';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const POSTS = fs.readdirSync(path.join(__dirname, 'writing')).filter((f) => f.endsWith('.js')).map((f) => require('./writing/' + f))
  .sort((a, b) => b.date.localeCompare(a.date) || a.order - b.order);
const tpl = read('shop-to-stomach.html');
const footer = tpl.slice(tpl.indexOf('<footer class="site-foot">'));
const nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const LINKS = [['/', 'Home'], ['/writing', 'Writing'], ['/shop-to-stomach', 'Shop-to-stomach'], ['/speaker', 'Speaker kit'], ['/#contact', 'Contact']];
const PERSON = { '@type': 'Person', '@id': SITE + '/#emmanuel', name: 'Emmanuel Ohanwe', url: SITE + '/' };
const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;

const page = ({ title, description, url, image, body, data, type = 'article' }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${url}">
<meta name="theme-color" content="#3A2E28">
<meta property="og:type" content="${type}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}${image}">
<link rel="icon" href="/images/eo-monogram.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
${ld(data)}
</head>
<body>
<div class="progress" aria-hidden="true"></div>
<div class="glow" aria-hidden="true"></div>
<nav class="nav solid" aria-label="Main">
  <div class="wrap">
    <a class="mark" href="/"><img src="/images/eo-monogram.png" alt=""> Emmanuel Ohanwe</a>
    <ul>${LINKS.map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul>
    <button class="menu-btn" aria-label="Open menu" aria-expanded="false"><span></span></button>
  </div>
</nav>
<div class="drawer" aria-hidden="true">
  <button class="close" aria-label="Close menu">×</button>
  ${LINKS.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}
</div>

<main>
${body}
</main>
${footer}`;

const card = (p) => `<a class="write-card" href="/writing/${p.slug}"><img src="${p.image}" alt="${esc(p.alt)}" loading="lazy"><span class="k">${esc(p.topic)} · ${p.minutes} min</span><b class="serif">${esc(p.title)}</b><span class="muted">${esc(p.description)}</span></a>`;

fs.mkdirSync(path.join(ROOT, 'writing'), { recursive: true });
for (const p of POSTS) p.minutes = Math.max(1, Math.round((p.body + p.faq.flat().join(' ')).replace(/<[^>]+>/g, ' ').split(/\s+/).length / 220));
for (const p of POSTS) {
  const url = '/writing/' + p.slug;
  const body = `  <article class="article post">
    <p class="eyebrow">${esc(p.topic)}</p>
    <h1>${esc(p.title)}</h1>
    <p class="note">By <a href="/">Emmanuel Ohanwe</a> · <time datetime="${p.date}">${nice(p.date)}</time> · ${p.minutes} min read</p>
    <img class="post-photo" src="${p.image}" alt="${esc(p.alt)}">
${p.body.trim()}
    <h2>Questions people ask</h2>
${p.faq.map(([q, a]) => `    <h3>${esc(q)}</h3>\n    <p>${a}</p>`).join('\n')}
    <div class="def">${p.about}</div>
    <h2>Keep reading</h2>
    <div class="writing">${POSTS.filter((x) => x !== p).map(card).join('\n')}</div>
    <p style="margin:48px 0 90px"><a class="btn" href="/writing">← All writing</a></p>
  </article>`;
  fs.writeFileSync(path.join(ROOT, 'writing', p.slug + '.html'), page({ title: p.title, description: p.description, url, image: p.image, body, data: {
    '@type': 'Article', headline: p.title, description: p.description, image: [SITE + p.image], datePublished: p.date, dateModified: p.updated || p.date,
    author: PERSON, mainEntityOfPage: SITE + url, inLanguage: 'en',
  } }));
}
fs.writeFileSync(path.join(ROOT, 'writing.html'), page({ title: 'Writing by Emmanuel Ohanwe: small business, automation and AI in Africa', type: 'website', url: '/writing', image: '/images/og.png',
  description: 'Practical guides by Emmanuel Ohanwe on running a small business, automating work and learning to build with AI in Africa, from things he has built and people he has worked with.',
  body: `  <section class="post-head"><div class="wrap">
    <p class="eyebrow">Writing</p>
    <h1>Useful things, plainly said.</h1>
    <p class="lead-in">Guides from what I have built, what broke, and what the people I worked with taught me.</p>
    <div class="writing">
${POSTS.map(card).join('\n')}
<a class="write-card" href="/shop-to-stomach"><img src="/images/talk-blazer.webp" alt="Emmanuel presenting to a room" loading="lazy"><span class="k">Small business · Working paper</span><b class="serif">The shop-to-stomach model: why small shops stay small</b><span class="muted">The model, the one number to watch, and how to break the cycle.</span></a>
    </div>
    <p style="margin:40px 0 90px">Older essays are on <a href="https://medium.com/@eeiohanwe" target="_blank" rel="noopener">Medium</a>.</p>
  </div></section>`,
  data: { '@type': 'CollectionPage', name: 'Writing', url: SITE + '/writing', author: PERSON, hasPart: POSTS.map((p) => ({ '@type': 'Article', headline: p.title, url: `${SITE}/writing/${p.slug}` })) } }));

// Canonical link, www addresses and (home only) who this site is about.
const PAGES = { 'index.html': '/', 'shop-to-stomach.html': '/shop-to-stomach', 'studio.html': '/studio', 'speaker.html': '/speaker', 'privacy.html': '/privacy', 'terms.html': '/terms' };
for (const [f, url] of Object.entries(PAGES)) {
  const raw = fs.readFileSync(path.join(ROOT, f), 'utf8'), crlf = raw.includes('\r\n');
  let t = raw.replace(/\r\n/g, '\n').replace(/https:\/\/theemmanuelohanwe\.com/g, SITE).replace(/<link rel="canonical"[^>]*>\n/g, '').replace(/<!--ld-->[\s\S]*?<!--\/ld-->\n/g, '');
  t = t.replace(/(<meta name="description"[^>]*>\n)/, `$1<link rel="canonical" href="${SITE}${url}">\n`);
  const data = url === '/' ? ld({ '@graph': [
    { '@type': 'WebSite', '@id': SITE + '/#site', url: SITE + '/', name: 'Emmanuel Ohanwe', alternateName: 'theemmanuelohanwe.com', inLanguage: 'en', publisher: { '@id': SITE + '/#emmanuel' } },
    { '@type': 'ProfilePage', url: SITE + '/', mainEntity: { '@id': SITE + '/#emmanuel' } },
    { ...PERSON, image: SITE + '/images/corporate.webp', jobTitle: 'Founder, builder and speaker', homeLocation: { '@type': 'Place', name: 'Abuja, Nigeria' },
      description: 'Emmanuel Ohanwe is a founder, builder and speaker in Abuja, Nigeria, and the founder of Kobocent and QuantumHire, and of the studio ClickShift that built them.',
      alumniOf: { '@type': 'CollegeOrUniversity', name: 'Federal University of Petroleum Resources, Effurun' },
      knowsAbout: ['Stablecoin payments', 'AI agents', 'Business automation', 'Small businesses in Africa', 'Youth leadership'],
      sameAs: ['https://www.linkedin.com/in/emmanuelohanwe/', 'https://x.com/emmanuel_ohanwe', 'https://www.instagram.com/iamemmanuelio', 'https://www.youtube.com/channel/UC0aiN4csbMLupOCjEWrXZHw', 'https://www.tiktok.com/@emmanuel.ohanwe1', 'https://www.facebook.com/iamemmanuelio/', 'https://medium.com/@eeiohanwe', 'https://podcasts.apple.com/us/podcast/id1534547839'] },
  ] }) : url === '/shop-to-stomach' ? ld({ '@type': 'Article', headline: 'The shop-to-stomach model: why small businesses stay small, and what it costs', image: [SITE + '/images/og.png'], datePublished: '2026-12-05', author: PERSON, mainEntityOfPage: SITE + url, inLanguage: 'en' }) : null;
  if (data) t = t.replace('</head>', `<!--ld-->${data}<!--/ld-->\n</head>`);
  fs.writeFileSync(path.join(ROOT, f), crlf ? t.replace(/\n/g, '\r\n') : t);
}
const urls = ['/', '/writing', ...POSTS.map((p) => [`/writing/${p.slug}`, p.updated || p.date]), '/shop-to-stomach', '/speaker', '/studio', '/privacy', '/terms'];
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => Array.isArray(u) ? `<url><loc>${SITE}${u[0]}</loc><lastmod>${u[1]}</lastmod></url>` : `<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
// The control room stays crawlable so its "noindex" header is seen: a robots.txt block would hide that instruction.
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('built', POSTS.map((p) => `${p.slug} (${p.minutes} min)`).join(', '));
