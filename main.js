// theemmanuelohanwe.com: small, dependency-free motion. Everything degrades to a static page without JS.
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // nav: solid after scrolling; reading progress
  const nav = $('.nav'), bar = $('.progress');
  const onScroll = () => {
    nav.classList.toggle('solid', scrollY > 40);
    const h = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + '%';
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // mobile drawer
  const drawer = $('.drawer'), menuBtn = $('.menu-btn');
  const setDrawer = (open) => { drawer.classList.toggle('open', open); drawer.setAttribute('aria-hidden', String(!open)); menuBtn.setAttribute('aria-expanded', String(open)); document.body.style.overflow = open ? 'hidden' : ''; };
  menuBtn?.addEventListener('click', () => setDrawer(true));
  $('.drawer .close')?.addEventListener('click', () => setDrawer(false));
  $$('.drawer a').forEach(a => a.addEventListener('click', () => setDrawer(false)));

  // reveal on scroll, staggered within a group
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const sibs = $$('.reveal', e.target.parentElement);
      e.target.style.transitionDelay = Math.min(sibs.indexOf(e.target), 6) * 70 + 'ms';
      e.target.classList.add('in'); io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach(el => io.observe(el));

  // counters
  const fmt = (n) => n.toLocaleString('en-US');
  const cio = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || '';
      cio.unobserve(el);
      if (reduce) { el.textContent = fmt(end) + suf; return; }
      const t0 = performance.now(), dur = 1600;
      const tick = (t) => { const p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 4); el.textContent = fmt(Math.round(end * k)) + suf; if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  }, { threshold: 0.5 });
  $$('[data-count]').forEach(el => cio.observe(el));

  // hero portrait parallax + cursor glow (pointer devices only)
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const portrait = $('[data-parallax] img'), glow = $('.glow');
  if (fine && !reduce) {
    addEventListener('pointermove', (e) => {
      if (glow) { glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px'; }
      if (portrait) {
        const x = (e.clientX / innerWidth - 0.5) * 14, y = (e.clientY / innerHeight - 0.5) * 14;
        portrait.style.transform = `translate(${x}px, ${y}px)`;
      }
    }, { passive: true });
  }

  // story: one moment at a time, advancing on its own. Pauses while hovered, focused, touched, off screen or in a hidden tab.
  const story = $('[data-story]');
  if (story) {
    const slides = $$('.moment', story), stage = $('.story-stage', story), rail = $('.story-rail', story);
    const count = $('.story-count', story), playBtn = $('.story-btn.play', story);
    const DUR = 8000; let i = 0, timer = null, userPaused = reduce, hover = false, inView = false, t0 = 0, left = DUR;
    slides.forEach((s, n) => {
      s.setAttribute('role', 'group'); s.setAttribute('aria-roledescription', 'slide'); s.setAttribute('aria-label', (n + 1) + ' of ' + slides.length);
      if (!s.querySelector('img')) { const p = document.createElement('div'); p.className = 'plate'; p.setAttribute('aria-hidden', 'true'); p.innerHTML = '<b>' + String(n + 1).padStart(2, '0') + '</b><i>' + ($('.yr', s)?.textContent || '') + '</i>'; s.prepend(p); }
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', ($('.yr', s)?.textContent || '') + ': ' + ($('h3', s)?.textContent || ''));
      b.innerHTML = '<i></i>'; b.addEventListener('click', () => go(n, true)); rail.append(b);
    });
    const dots = $$('button', rail);
    story.classList.add('js-story'); $('.story-bar', story).hidden = false; story.style.setProperty('--dur', DUR + 'ms');
    const running = () => !userPaused && !hover && inView && !document.hidden;
    const schedule = () => { clearTimeout(timer); story.classList.toggle('paused', !running()); if (running()) { t0 = performance.now(); timer = setTimeout(() => go(i + 1), left); } };
    const halt = () => { if (timer) { clearTimeout(timer); timer = null; left = Math.max(400, left - (performance.now() - t0)); } story.classList.add('paused'); };
    function go(n, byUser) {
      const prev = i; i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.toggle('was', k === prev && k !== i); s.inert = k !== i; });
      dots.forEach((d, k) => { d.classList.remove('on', 'still'); d.classList.toggle('done', k < i); d.setAttribute('aria-selected', String(k === i)); });
      void dots[i].offsetWidth; dots[i].classList.add('on'); if (userPaused) dots[i].classList.add('still');
      if (count) count.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
      left = DUR; if (byUser && hover) story.classList.add('paused'); schedule();
    }
    const setPlay = () => { playBtn.textContent = userPaused ? '▶' : '❚❚'; playBtn.setAttribute('aria-label', userPaused ? 'Play the story' : 'Pause the story'); };
    playBtn.addEventListener('click', () => { userPaused = !userPaused; setPlay(); dots[i].classList.toggle('still', userPaused); if (!userPaused) { left = DUR; dots[i].classList.remove('on'); void dots[i].offsetWidth; dots[i].classList.add('on'); } schedule(); });
    $('.story-btn.prev', story).addEventListener('click', () => go(i - 1, true));
    $('.story-btn.next', story).addEventListener('click', () => go(i + 1, true));
    if (fine) { stage.addEventListener('pointerenter', () => { hover = true; halt(); }); stage.addEventListener('pointerleave', () => { hover = false; schedule(); }); }
    story.addEventListener('focusin', () => { hover = true; halt(); }); story.addEventListener('focusout', (e) => { if (!story.contains(e.relatedTarget)) { hover = false; schedule(); } });
    story.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(i + 1, true); if (e.key === 'ArrowLeft') go(i - 1, true); });
    let sx = null, sy = 0;
    stage.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; hover = true; halt(); });
    stage.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; hover = false; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(i + (dx < 0 ? 1 : -1), true); else schedule(); });
    stage.addEventListener('pointercancel', () => { sx = null; hover = false; schedule(); });
    new IntersectionObserver(([e]) => { inView = e.isIntersecting; inView ? schedule() : halt(); }, { threshold: 0.35 }).observe(story);
    document.addEventListener('visibilitychange', () => (document.hidden ? halt() : schedule()));
    setPlay(); go(0);
  }

  // nav: highlight the section in view
  const links = $$('.nav ul a');
  const sio = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('section[id]').forEach(s => sio.observe(s));

  // shop-to-stomach calculator
  const sales = $('#sales'), home = $('#home');
  if (sales && home) {
    const naira = (n) => '₦' + Math.round(n).toLocaleString('en-US');
    const update = () => {
      const s = +sales.value; if (+home.value > s) home.value = s;
      const h = +home.value, r = s ? h / s : 0, pct = Math.round(r * 100);
      $('#salesOut').textContent = naira(s); $('#homeOut').textContent = naira(h);
      $('#ratio').textContent = pct + '%'; $('#gauge').style.width = pct + '%';
      const kept = s - h, month = kept * 26;
      $('#verdict').textContent =
        pct >= 80 ? `The trap: almost everything goes home. ${naira(kept)} a day is left for stock and savings, so one bad week can close the shop.`
      : pct >= 50 ? `Warning zone. Keeping ${naira(kept)} a day builds about ${naira(month)} a month. Pay the shop first, then the household.`
      : `Healthy. Keeping ${naira(kept)} a day builds about ${naira(month)} a month for stock and a safety buffer.`;
    };
    sales.addEventListener('input', update); home.addEventListener('input', update); update();
  }

  // video: load YouTube only when someone presses play (no tracking, fast page)
  $$('.yt[data-yt]').forEach(b => b.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.yt}?autoplay=1&rel=0`;
    f.title = b.getAttribute('aria-label') || 'Video';
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    b.replaceChildren(f); b.style.cursor = 'default';
  }, { once: true }));

  // contact: pick an intent, send through /api/contact; if that isn't set up yet, open the visitor's email app instead
  const form = $('.contact-form');
  if (form) {
    const hints = {
      speaking: 'Tell me about the event: audience, size, topic and format.',
      build: 'What are you building, and where could payments, AI agents or automation help?',
      invest: 'Who you are, what you invest in, and what you would like to explore.',
      media: 'The outlet or project, the topic, and your deadline.',
    };
    const el = (k) => form.elements.namedItem(k);
    const subjects = { speaking: 'Speaking invitation', build: 'Build together', invest: 'Investment or partnership', media: 'Media or research' };
    const tabs = $$('.intents button');
    const setIntent = (k) => {
      el('intent').value = k;
      tabs.forEach(t => t.setAttribute('aria-selected', String(t.dataset.intent === k)));
      $$('[data-only]', form).forEach(l => { l.hidden = !l.dataset.only.split(' ').includes(k); });
      el('message').placeholder = hints[k];
    };
    tabs.forEach(t => t.addEventListener('click', () => { setIntent(t.dataset.intent); el('name').focus({ preventScroll: true }); }));
    const note = $('.form-note', form), btn = $('button[type=submit]', form);
    const say = (msg, cls = '') => { note.textContent = msg; note.className = 'form-note ' + cls; };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      let bad = null;
      [['name', f.name.trim().length < 2], ['email', !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())], ['message', f.message.trim().length < 10]].forEach(([k, isBad]) => {
        el(k).classList.toggle('bad', isBad); if (isBad && !bad) bad = k;
      });
      if (bad) { el(bad).focus(); return say(bad === 'message' ? 'Add a few words to your message.' : `Check your ${bad}.`, 'err'); }
      btn.disabled = true; say('Sending…');
      try {
        const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
        if (r.ok) { form.reset(); setIntent(f.intent); return say('Thank you. Your message reached me, and I’ll reply by email.', 'ok'); }
        if (r.status !== 503 && r.status !== 404) throw new Error();
        // Not set up yet: hand the message to the visitor's email app.
        const body = `${f.message}\n\n${f.name}${f.org ? `, ${f.org}` : ''}${f.date ? `\nEvent date: ${f.date}` : ''}${f.link ? `\n${f.link}` : ''}`;
        location.href = `mailto:hello@theemmanuelohanwe.com?subject=${encodeURIComponent(`${subjects[f.intent] || 'Hello'} from ${f.name}`)}&body=${encodeURIComponent(body)}`;
        say('Your email app should open with the message ready to send.');
      } catch { say('That didn’t send. Please email hello@theemmanuelohanwe.com directly.', 'err'); }
      finally { btn.disabled = false; }
    });
  }

  // speaker kit: copy a bio
  $$('.copy[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const el = $(b.dataset.copy); if (!el) return;
    const text = [...el.querySelectorAll('p')].map(p => p.textContent.trim()).join('\n\n') || el.textContent.trim();
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; b.classList.add('done'); setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('done'); }, 1800); } catch { /* clipboard blocked */ }
  }));

  // footer: back to the top
  $$('.to-top').forEach(b => b.addEventListener('click', () => scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })));

  // Kobocent's numbers, live from its stats API (through /api/kobocent-stats), so they grow on their own and match
  // kobocent.com. The figures typed in the HTML stay if the call fails.
  if ($('[data-kc-live]')) {
    const compact = (v) => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : String(Math.round(v));
    fetch('/api/kobocent-stats').then(r => r.json()).then(d => {
      if (!d || !d.ok) return;
      if (d.users) $('[data-kc="users"]').forEach(el => { el.textContent = `${d.users.toLocaleString('en-US')} users`; });
      if (d.volume_usd) $('[data-kc="volume"]').forEach(el => { el.textContent = `${compact(d.volume_usd)} processed`; });
      if (d.transactions) $('[data-kc="transactions"]').forEach(el => { el.textContent = `${d.transactions.toLocaleString('en-US')} transactions`; });
    }).catch(() => {});
  }

  const yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();
})();
