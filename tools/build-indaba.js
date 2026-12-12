// Builds indaba.html and indaba/1-4.html from the facts below. Run: node tools/build-indaba.js
// Facts come only from the flyers, videos and the Indaba 3.0 script the founder shared (2026-12-12). Never add numbers or quotes
// that aren't on those sources. Served at theemmanuelohanwe.com/indaba and indaba.theemmanuelohanwe.com (vercel.json rewrites).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const E = [
  {
    n: 1, label: 'Indaba 1.0', date: 'Tuesday, 1 October 2019', short: '1 Oct 2019', time: '12 pm to 3 pm',
    theme: 'A three-hour leadership Indaba for ten',
    lede: 'Ten seats in a room at my university, and the best of what a US-sponsored bootcamp had taught me.',
    chips: ['In person', 'FUPRE, Effurun, Delta State', '10 seats', '3 hours'],
    flyer: '/indaba/media/i1-flyer.webp', flyerAlt: 'Indaba 1.0 flyer: a 3-hour exclusive leadership Indaba for 10, 1 October 2019, Delta State',
    before: [
      'I had just come back from the Youth in Development Bootcamp run by SOZO Networks and sponsored by the US Embassy in Nigeria. I wanted ten people at my university, the Federal University of Petroleum Resources, to leave with what I had left with.',
      'So the first Indaba was small on purpose: ten seats, three hours, one table. I convened it as founder of Risingaa.',
    ],
    speakers: [{ name: 'Emmanuel Ohanwe', role: 'Convener and facilitator, founder of Risingaa' }],
    during: { title: 'Five sessions in three hours', items: ['Design thinking', 'A practical leadership session', 'Identifying opportunities', 'Nurturing a network', 'Volunteering'] },
    after: [
      ['Ten young leaders', 'took the bootcamp’s tools home: how to frame a problem, lead a team, spot an opening, build a network and give time back.'],
      ['A thank-you that travelled', 'The participants recorded a message for SOZO Networks and the US Embassy, whose programme started it all. It is below.'],
      ['A format that stuck', 'One problem, a few voices, a deliberate room. Every Indaba after kept that shape.'],
    ],
    media: [
      { img: '/indaba/media/i1-group.webp', alt: 'Indaba 1.0 participants with Emmanuel outside the venue', cap: 'The first ten, Indaba 1.0' },
      { img: '/indaba/media/i1-room.webp', alt: 'Participants seated during an Indaba 1.0 session', cap: 'In session' },
      { img: '/indaba/media/i1-pair.webp', alt: 'Emmanuel with a participant after the session', cap: 'After the session', tall: true },
    ],
    video: { src: '/indaba/media/indaba-1-thanks.mp4', poster: '/indaba/media/indaba-1-thanks-poster.jpg', cap: 'Indaba 1.0 participants thanking SOZO Networks and the US Embassy (11 seconds)' },
    partners: ['US Embassy in Nigeria', 'SOZO Networks', 'H-PRO Media', 'MxNaija'],
  },
  {
    n: 2, label: 'Indaba 2.0', date: '4 and 5 April 2020', short: 'Apr 2020', time: '12 pm to 3 pm, both days',
    theme: 'When the Moon Stands Still: opportunities hidden in the COVID era',
    lede: 'The rooms closed, so Indaba went online and asked what a crisis hides.',
    chips: ['Online', 'Two days', '3 speakers', 'With Tech-Nable, Honour Family and Rising African Ambassadors'],
    flyer: '/indaba/media/i2-flyer.webp', flyerAlt: 'Indaba 2.0 flyer: When the Moon Stands Still, opportunities hidden in the COVID era, 4 and 5 April, virtual',
    before: [
      'Nigeria locked down Lagos, Abuja and Ogun on 30 March 2020. Within days young people were losing jobs and income, and nobody could say for how long.',
      'Indaba 2.0 opened five days later, online, in collaboration with Tech-Nable, Honour Family and Rising African Ambassadors. Its question: when everything stands still, where are the opportunities?',
    ],
    speakers: [
      { name: 'Toju Kaka', role: 'EOS expert' },
      { name: 'Benjamin Efenudu', role: 'Investment analyst' },
      { name: 'Seyi Oke', role: 'Business strategist' },
      { name: 'Emmanuel Ohanwe', role: 'Convener' },
    ],
    during: { title: 'Two afternoons, four questions', items: ['Wealth creation', 'Market dynamics', 'Job retention', 'Knowledge of the new era'] },
    after: [
      ['Indaba went online', 'and that let later editions bring in speakers from other countries. By Indaba 4.0 the speakers came from three continents.'],
      ['A crisis lens', 'Every theme after 2.0 started from what the year had done to young people, then asked what to build from it.'],
    ],
    media: [],
    partners: ['Tech-Nable', 'Honour Family', 'Rising African Ambassadors'],
  },
  {
    n: 3, label: 'Indaba 3.0', date: 'Friday, 1 October 2021', short: '1 Oct 2021', time: '4 pm to 6 pm WAT',
    theme: 'Playing the Mastery Game in the Final Lap',
    lede: 'Three speakers, one roof, two hours: for anyone who had to restart after the pandemic.',
    chips: ['Online', 'Free', '3 speakers, 1 roof, 2 hours', 'Entrepreneurship · Development · Job market', 'Stay ahead and give back'],
    flyer: '/images/indaba-3.webp', flyerAlt: 'Indaba 3.0 flyer: Playing the Mastery Game in the Final Lap, 1 October 2021, 4 pm to 6 pm',
    before: [
      'Globally, nations are still grappling with the aftereffect of the 2020 lockdown and the evolving nature of the COVID variants. Young people are at the receiving end: running insolvent, mortgaging their assets, declaring bankruptcy, losing jobs, abandoning their impact projects. For an emerging economy like Nigeria, it calls for resilient, concerted efforts.',
      'Indaba 3.0 was designed for development practitioners, young professionals and budding entrepreneurs: to lead impact in resilient ways, move up the career ranks and launch profitable solutions. Whether you were a new entrant or recently displaced, it was built to make the final lap your best lap.',
    ],
    mission: 'Indaba is a value-driven initiative designed to improve the Human Capital Index of the most populous black nation in the world.',
    speakers: [
      { name: 'Onni Joseph Yusuf', role: 'Business Analyst, Strategy and Product Development, Enyo Retail', track: 'Job market',
        bio: 'A Chartered Management Consultant and Savvy Fellow, an alumnus of McKinsey’s Forward leadership programme, and executive assistant to the CEO of a leading technology company in Nigeria’s downstream oil and gas sector. During his national youth service, his replicable strategies took him three steps up the career ranks in eleven months. MBA student at the University of Suffolk; first degree from the Federal University of Petroleum Resources.' },
      { name: 'Amarachi Igwe Kalu', role: 'Founder, Thriving Up Initiative', track: 'Development',
        bio: 'A development consultant and award-winning infant health advocate with over six years in the sector. She founded Thriving Up Initiative to end preventable newborn deaths in Nigeria and has worked with the US Embassy, Vitamin Angels International and Access Bank. A 2020 Mandela Washington Fellow, recipient of the US Embassy Ambassadorial Grant Award (2018) and the NYSC FCT Honorary Award (2018), and executive director of The AIGK, a social impact hub.' },
      { name: 'Olanrewaju Ogunkunle', role: 'Co-founder and CEO, Revocube Technologies', track: 'Entrepreneurship',
        bio: 'Co-founder of Revocube Technologies, an ICT solutions company since 2013 serving over 400,000 users across Nigeria, Ghana, the United States and the United Kingdom, with over 200 web solutions for schools and SMEs. In 2018 he founded Revocube.org to train SMEs and NGOs in STEM and entrepreneurship. A Microsoft Certified Technology Specialist, trained in robotics and automation engineering.' },
      { name: 'Emmanuel Ohanwe', role: 'Convener, Business Development Officer at Polaris Marine' },
    ],
    during: { title: 'Three tracks, three speakers', items: ['Job market: moving up the career ranks', 'Development: leading impact in resilient ways', 'Entrepreneurship: launching profitable solutions'] },
    after: [
      ['A pitch deck template', 'to raise funding for a business.'],
      ['A grant proposal template', 'with infographics, for development practitioners.'],
      ['A CV template and cover letter', 'for anyone re-entering the job market.'],
      ['A certificate', 'for every participant.'],
    ],
    lessons: [
      ['Rank follows problems solved.', 'Onni Joseph rose three steps in eleven months because his strategies were easy for others to repeat. Make your work repeatable and the ranks come to you.'],
      ['Impact lasts when it is built to last.', 'Amarachi Igwe Kalu’s work moved from saving newborns to training the people who lead change, with the skills, strategies and steps to keep it going.'],
      ['Profit and purpose can share a product.', 'Olanrewaju Ogunkunle built software used by over 400,000 people in four countries, and a non-profit arm that trains the next builders.'],
    ],
    media: [{ img: '/indaba/media/i3-why.webp', alt: 'Indaba 3.0 flyer: why should I attend', cap: 'Why should I attend? The 3.0 promise', tall: true }],
    video: { src: '/indaba/media/indaba-3.mp4', poster: '/indaba/media/indaba-3-poster.jpg', cap: 'Indaba 3.0, what it was all about (1 minute 45)' },
    partners: ['US Embassy in Nigeria', 'SOZO Networks', 'Brainiac Designs', 'KPM', 'Vanessa Vese', 'RiskFlair Virtual', 'Ignite', 'Kineo Relocations', 'Cinelife Media', 'Staffgold Exchange'],
  },
  {
    n: 4, label: 'Indaba 4.0', date: 'Saturday, 1 October 2022', short: '1 Oct 2022', time: '12 pm WAT · 7 am EST · 4:30 pm IST',
    theme: 'Building Back Better: strengthening global value chains, global trade and assuaging the humanitarian crisis',
    lede: 'Four speakers from three continents on one stage, asking what nations should prioritise now.',
    chips: ['Online', 'Free', '4 speakers, 3 continents, 1 roof', 'Presented by JetPaz'],
    flyer: '/images/indaba-4.webp', flyerAlt: 'Indaba 4.0 flyer: Building Back Better, Saturday 1 October 2022, four speakers from three continents',
    before: [
      'By 2022 the pandemic had become a supply crisis and, in places like Yemen, a humanitarian one. Value chains snapped, trade slowed and the most vulnerable paid first.',
      'Indaba 4.0 asked one question of its speakers: what should nations and their governments prioritise at this time? It set three aims: help nations build back better, help startups navigate economic restraints across borders, and help development practitioners reach the most vulnerable in a world of finite resources.',
    ],
    mission: 'Indaba is designed to build the Human Capital Index of young people in emerging economies and recommend economic reforms for their Heads of Government.',
    speakers: [
      { name: 'Jude Feranmi Kolawole', role: 'Facilitator · Nigeria' },
      { name: 'Titi Ojo', role: 'Facilitator · Nigeria' },
      { name: 'Anish Chowdhury', role: 'Facilitator · India' },
      { name: 'Ugochi Obidiegwu', role: 'Facilitator · United States' },
      { name: 'Emmanuel Ohanwe', role: 'Convener · Nigeria' },
    ],
    during: { title: 'One stage, three time zones', items: ['Strengthening global value chains', 'Global trade after the pandemic', 'Assuaging the humanitarian crisis', 'What heads of government should do next'] },
    after: [
      ['A wider purpose', 'Indaba’s brief grew from training young Nigerians to recommending economic reforms to heads of government in emerging economies.'],
      ['A team of thirteen leads', 'Volunteers ran programme, community, social media, content, voice-over, curation and design, from more than one country.'],
      ['Three continents, one roof', 'Speakers from Africa, Asia and North America, timed for WAT, EST and IST.'],
    ],
    team: [
      ['Chukwu Patrick Ifeanyi', 'Programme Manager'], ['Kudakwashe Foya', 'Assistant Programme Manager'], ['Boluwatife Olorunfemi', 'Community Manager'],
      ['Uchenna George Ifechukwude', 'Social Media Manager'], ['Ufaruna Triumph Ojonoka', 'Social Media Assistant'], ['Jennifer James', 'Volunteers Team Lead'],
      ['Lydia Ibego', 'Assistant, Volunteers Team Lead'], ['Comfort Chama Samuel', 'Content Creator Team Lead'], ['Aduke Gold', 'Content Creator Team Lead II'],
      ['Uzoma Ezeson', 'Content Creator Team Lead III'], ['Linda Okenwa', 'Voice-Over Team Lead'], ['Abayomi Joshua', 'Lead Curator'], ['Eruemu Efe', 'Design Team Lead'],
    ],
    media: [{ img: '/indaba/media/i4-volunteers.webp', alt: 'Indaba 4.0 volunteer team leads', cap: 'The Indaba 4.0 volunteer team leads', tall: true }],
    video: { src: '/indaba/media/indaba-4.mp4', poster: '/indaba/media/indaba-4-poster.jpg', cap: 'Indaba 4.0, the opening film (1 minute)' },
    partners: ['JetPaz', 'US Embassy in Nigeria', 'Impact Toolbox', 'Brainiac Designs', 'DO Take Action'],
  },
];

const head = (title, desc, url) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#3A2E28">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="https://theemmanuelohanwe.com/indaba/media/og-indaba.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://theemmanuelohanwe.com/indaba/media/og-indaba.jpg">
<link rel="canonical" href="${url}">
<link rel="icon" href="/images/eo-monogram.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=DM+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/indaba/indaba.css">
</head>
<body class="indaba">
<div class="progress" aria-hidden="true"></div>
<div class="glow" aria-hidden="true"></div>
<nav class="nav" aria-label="Indaba">
  <div class="wrap">
    <a class="mark ind-mark" href="/indaba"><span>Indaba</span><i>by Emmanuel Ohanwe</i></a>
    <ul><li><a href="/indaba#editions">Editions</a></li><li><a href="/indaba#method">How it ran</a></li><li><a href="/indaba#watch">Watch</a></li><li><a href="/indaba#people">People</a></li><li><a href="/indaba#next">Partner</a></li><li><a href="https://theemmanuelohanwe.com/">Emmanuel ↗</a></li></ul>
    <button class="menu-btn" aria-label="Open menu" aria-expanded="false"><span></span></button>
  </div>
</nav>
<div class="drawer" aria-hidden="true">
  <button class="close" aria-label="Close menu">×</button>
  <a href="/indaba">Indaba</a>${E.map(e => `<a href="/indaba/${e.n}">${e.label}</a>`).join('')}<a href="/indaba#next">Partner</a><a href="https://theemmanuelohanwe.com/">Emmanuel ↗</a>
</div>
<main>
`;

const foot = `</main>
<footer class="site-foot">
  <div class="wrap">
    <div class="foot-top">
      <a class="foot-mark" href="https://theemmanuelohanwe.com/"><img src="/images/eo-monogram.png" alt=""><span><b>Indaba</b><i>Convened by Emmanuel Ohanwe, 2019 to 2022</i></span></a>
      <button class="to-top" type="button" aria-label="Back to the top">↑</button>
    </div>
    <div class="foot-cols">
      <nav aria-label="Editions"><h4>Editions</h4>${E.map(e => `<a href="/indaba/${e.n}">${e.label} · ${e.short}</a>`).join('')}</nav>
      <nav aria-label="Emmanuel"><h4>Emmanuel Ohanwe</h4><a href="https://theemmanuelohanwe.com/">Home</a><a href="https://theemmanuelohanwe.com/#convening">Convening</a><a href="https://theemmanuelohanwe.com/speaker">Speaker kit</a><a href="https://theemmanuelohanwe.com/#contact">Contact</a></nav>
      <div><h4>Bring Indaba to your audience</h4><a class="foot-mail" href="mailto:hello@theemmanuelohanwe.com?subject=Indaba">hello@theemmanuelohanwe.com</a><p>Partner, speak or volunteer at the next one.</p></div>
    </div>
    <div class="foot-base"><span>© <span id="yr">2026</span> Emmanuel Ohanwe</span><span>Inspired by the SOZO Networks fellowship, sponsored by the US Embassy in Nigeria</span></div>
  </div>
</footer>
<script src="/main.js" defer></script>
<script src="/indaba/indaba.js" defer></script>
</body>
</html>
`;

const video = (v) => v ? `<figure class="ind-video reveal"><video controls preload="none" playsinline poster="${v.poster}"><source src="${v.src}" type="video/mp4"></video><figcaption>${esc(v.cap)}</figcaption></figure>` : '';
const chipsHtml = (c) => `<ul class="chips">${c.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;

function editionPage(e, i) {
  const prev = E[i - 1], next = E[i + 1];
  const url = `https://indaba.theemmanuelohanwe.com/${e.n}`;
  return head(`${e.label}: ${e.theme.split(':')[0]}`, `${e.label}, ${e.date}. ${e.lede}`, url) + `
  <header class="ind-hero ed">
    <div class="wrap">
      <p class="eyebrow">${e.label} · ${esc(e.date)}</p>
      <div class="ed-num" aria-hidden="true">${e.n}.0</div>
      <h1>${esc(e.theme)}</h1>
      <p class="lede">${esc(e.lede)}</p>
      ${chipsHtml([e.time, ...e.chips])}
    </div>
  </header>

  <section class="ind-sec">
    <div class="wrap ed-before">
      <figure class="flyer reveal"><img src="${e.flyer}" alt="${esc(e.flyerAlt)}"></figure>
      <div class="reveal">
        <p class="eyebrow">Before · why this Indaba</p>
        ${e.before.map(p => `<p class="big">${esc(p)}</p>`).join('\n        ')}
        ${e.mission ? `<blockquote class="mission">${esc(e.mission)}</blockquote>` : ''}
      </div>
    </div>
  </section>

  <section class="ind-sec" style="padding-top:0">
    <div class="wrap">
      <div class="head reveal"><p class="eyebrow">During · who was in the room</p><h2>${e.speakers.length > 1 ? 'The voices.' : 'The facilitator.'}</h2></div>
      <div class="speakers">${e.speakers.map(s => `
        <article class="speaker reveal${s.bio ? ' has-bio' : ''}">
          ${s.track ? `<span class="track">${esc(s.track)}</span>` : ''}
          <h3>${esc(s.name)}</h3><p class="role">${esc(s.role)}</p>
          ${s.bio ? `<p class="bio">${esc(s.bio)}</p>` : ''}
        </article>`).join('')}
      </div>
      <div class="sessions reveal"><h3>${esc(e.during.title)}</h3><ol>${e.during.items.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
    </div>
  </section>

  <section class="ind-sec dark">
    <div class="wrap">
      <div class="head reveal"><p class="eyebrow">After · what people left with</p><h2>${e.n === 3 ? 'Everyone left with tools, not only notes.' : 'What it changed.'}</h2></div>
      <div class="outcomes">${e.after.map(([b, t]) => `<div class="reveal"><b>${esc(b)}</b><p>${esc(t)}</p></div>`).join('')}</div>
      ${e.lessons ? `<div class="lessons"><p class="eyebrow">Three lessons I keep from Indaba 3.0</p>${e.lessons.map(([b, t], k) => `<div class="lesson reveal"><span>0${k + 1}</span><div><b>${esc(b)}</b><p>${esc(t)}</p></div></div>`).join('')}</div>` : ''}
    </div>
  </section>

  ${(e.video || e.media.length || e.team) ? `<section class="ind-sec">
    <div class="wrap">
      <div class="head reveal"><p class="eyebrow">The record</p><h2>${e.team ? 'Film, photos and the team.' : 'Film and photos.'}</h2></div>
      ${video(e.video)}
      ${e.media.length ? `<div class="ind-gallery">${e.media.map(m => `<figure class="reveal${m.tall ? ' tall' : ''}"><img src="${m.img}" alt="${esc(m.alt)}" loading="lazy"><figcaption>${esc(m.cap)}</figcaption></figure>`).join('')}</div>` : ''}
      ${e.team ? `<div class="team"><h3>The volunteer team leads</h3><ul>${e.team.map(([n, r]) => `<li class="reveal"><b>${esc(n)}</b><span>${esc(r)}</span></li>`).join('')}</ul></div>` : ''}
    </div>
  </section>` : ''}

  <section class="ind-sec" style="padding-top:0">
    <div class="wrap">
      <div class="partners reveal"><p class="eyebrow">Partners on the flyer</p><ul>${e.partners.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
      <nav class="ed-nav" aria-label="Other editions">
        ${prev ? `<a href="/indaba/${prev.n}"><small>← Before</small><b>${prev.label}</b><span>${esc(prev.theme.split(':')[0])}</span></a>` : `<a href="/indaba"><small>← All editions</small><b>Indaba</b><span>Where it started</span></a>`}
        ${next ? `<a class="r" href="/indaba/${next.n}"><small>Next →</small><b>${next.label}</b><span>${esc(next.theme.split(':')[0])}</span></a>` : `<a class="r" href="/indaba#next"><small>Next →</small><b>Indaba 5.0?</b><span>Partner, speak or volunteer</span></a>`}
      </nav>
    </div>
  </section>
` + foot;
}

function home() {
  const url = 'https://indaba.theemmanuelohanwe.com/';
  const speakers = E.flatMap(e => e.speakers.filter(s => s.name !== 'Emmanuel Ohanwe').map(s => [s.name, e.label]));
  const partners = [...new Set(E.flatMap(e => e.partners))];
  return head('Indaba: one room, one problem, every year', 'From 2019 to 2022 Emmanuel Ohanwe convened four Indabas for young Africans: from ten seats at his university to speakers from three continents.', url) + `
  <header class="ind-hero">
    <div class="wrap">
      <p class="eyebrow">2019 to 2022 · Convened by Emmanuel Ohanwe</p>
      <h1 class="ind-word"><span class="line"><span>Indaba</span></span></h1>
      <p class="ind-tag">One room. One problem. Every year.</p>
      <p class="lede">An indaba is a Zulu and Xhosa gathering where people talk through what matters. From 2019 to 2022 I convened four of them for young Africans: from ten seats at my university to speakers from three continents on one stage.</p>
      <div class="cta"><a class="btn fill" href="#editions">See the four editions <span class="arr">→</span></a><a class="btn light" href="#watch">Watch</a></div>
    </div>
  </header>

  <div class="wrap">
    <div class="numbers ind-numbers reveal">
      <div><b data-count="4">4</b><span>editions, 2019 to 2022</span></div>
      <div><b data-count="10">10</b><span>guest speakers</span></div>
      <div><b data-count="3">3</b><span>continents on one stage, Indaba 4.0</span></div>
      <div><b>1 Oct</b><span>Nigeria’s Independence Day: three of the four were held on it</span></div>
    </div>
  </div>

  <section class="ind-sec">
    <div class="wrap origin">
      <figure class="reveal"><img src="/indaba/media/sozo.webp" alt="Emmanuel speaking in front of the SOZO Networks Youth in Development Bootcamps and Fellowship banner"><figcaption>Pitching at the SOZO Networks Youth in Development Bootcamp</figcaption></figure>
      <div class="reveal">
        <p class="eyebrow">Where it started</p>
        <h2>A fellowship that asked me to pass it on.</h2>
        <p class="big">Indaba was inspired by the Youth in Development Bootcamps and Fellowship Program of SOZO Networks, sponsored by the US Embassy in Nigeria, for emerging social change leaders.</p>
        <p>I came home from it and convened the first Indaba for ten people at my university. Each year after, I picked the one problem the year had forced on young people and brought in people who had solved part of it.</p>
        <blockquote class="mission">Indaba is a value-driven initiative designed to improve the Human Capital Index of the most populous black nation in the world.</blockquote>
      </div>
    </div>
  </section>

  <section id="editions" class="ind-sec" style="padding-top:0">
    <div class="wrap">
      <div class="head reveal"><p class="eyebrow">The editions</p><h2>Four years, four problems.</h2><p class="muted">Tap an edition for the whole story: before, during and after.</p></div>
      <div class="editions">${E.map(e => `
        <a class="edition reveal" href="/indaba/${e.n}">
          <img src="${e.flyer}" alt="${esc(e.flyerAlt)}" loading="lazy">
          <div class="ed-body">
            <span class="ed-n">${e.n}.0</span>
            <p class="ed-date">${esc(e.date)}</p>
            <h3>${esc(e.theme)}</h3>
            <p>${esc(e.lede)}</p>
            <p class="ed-out"><b>Outcomes:</b> ${esc(e.after.map(a => a[0]).join(' · '))}</p>
            <span class="go">Read the full story →</span>
          </div>
        </a>`).join('')}
      </div>
    </div>
  </section>

  <section id="method" class="ind-sec dark">
    <div class="wrap">
      <div class="head reveal"><p class="eyebrow">How every Indaba ran</p><h2>Before, during and after.</h2></div>
      <div class="method">
        <div class="reveal"><span>Before</span><h3>Name the year’s problem</h3><p>Start from what the year did to young people: a bootcamp’s lessons, a lockdown, a restart, a broken supply chain. Find the people who had already solved a piece of it. Keep it free or close to it, and recruit volunteers.</p></div>
        <div class="reveal"><span>During</span><h3>Few voices, one roof</h3><p>Two or three hours, three or four speakers, one room, in person or online. The formula sat on the flyers: 3 speakers, 1 roof, 2 hours; then 4 speakers, 3 continents, 1 roof.</p></div>
        <div class="reveal"><span>After</span><h3>Leave with tools</h3><p>Participants left with something to use: a framework, a network, templates for a pitch deck, a grant proposal and a CV, and a certificate. By 4.0 the brief included recommendations for heads of government.</p></div>
      </div>
    </div>
  </section>

  <section id="watch" class="ind-sec">
    <div class="wrap">
      <div class="head reveal"><p class="eyebrow">Watch</p><h2>Three films from the record.</h2></div>
      <div class="films">${[E[2].video, E[3].video, E[0].video].map(video).join('')}</div>
    </div>
  </section>

  <section id="people" class="ind-sec" style="padding-top:0">
    <div class="wrap">
      <div class="head reveal"><p class="eyebrow">People</p><h2>The voices and the volunteers.</h2></div>
      <ul class="roll">${speakers.map(([n, l]) => `<li class="reveal"><b>${esc(n)}</b><span>${l}</span></li>`).join('')}</ul>
      <div class="team"><h3>Indaba 4.0 volunteer team leads</h3><ul>${E[3].team.map(([n, r]) => `<li class="reveal"><b>${esc(n)}</b><span>${esc(r)}</span></li>`).join('')}</ul></div>
      <div class="partners reveal" style="margin-top:48px"><p class="eyebrow">Partners across the editions</p><ul>${partners.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>
    </div>
  </section>

  <section id="next" class="ind-sec">
    <div class="wrap">
      <div class="next-card reveal">
        <p class="eyebrow">What’s next</p>
        <h2>Indaba rested after 2022 while I built. The problems didn’t.</h2>
        <p>If you want to partner on the next Indaba, speak at it, host it or volunteer, write to me with what you have in mind.</p>
        <div class="cta" style="opacity:1;animation:none"><a class="btn fill" href="mailto:hello@theemmanuelohanwe.com?subject=Indaba%205.0">Partner on Indaba 5.0 <span class="arr">→</span></a><a class="btn light" href="https://theemmanuelohanwe.com/#contact">Other ways to reach me</a></div>
      </div>
    </div>
  </section>
` + foot;
}

fs.mkdirSync(path.join(ROOT, 'indaba'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'indaba.html'), home());
E.forEach((e, i) => fs.writeFileSync(path.join(ROOT, 'indaba', `${e.n}.html`), editionPage(e, i)));
console.log('built indaba.html and indaba/1-4.html');
