// Vercel serverless function: POST /api/contact → an email to Emmanuel through Resend.
// Env (Vercel → Settings → Environment Variables), never in the repo:
//   RESEND_API_KEY   the Resend key
//   CONTACT_TO       where messages go (Emmanuel's inbox)
//   CONTACT_FROM     a sender on a domain verified in Resend, e.g. "Website <hello@theemmanuelohanwe.com>"
// Without them it answers 503 and the page falls back to the visitor's email app.

const SUBJECTS = { speaking: 'Speaking invitation', build: 'Build together', invest: 'Investment or partnership', media: 'Media or research' };
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const esc = (s) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = async (req, res) => {
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'POST only' }); }
    const { RESEND_API_KEY, CONTACT_TO, CONTACT_FROM } = process.env;
    if (!RESEND_API_KEY || !CONTACT_TO || !CONTACT_FROM) return res.status(503).json({ error: 'Not set up yet' });

    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
    b = b || {};
    if (clip(b.website, 200)) return res.status(200).json({ ok: true });   // honeypot: bots fill every field

    const intent = SUBJECTS[b.intent] ? b.intent : 'speaking';
    const name = clip(b.name, 100), email = clip(b.email, 200), org = clip(b.org, 140), date = clip(b.date, 20), link = clip(b.link, 300), message = clip(b.message, 4000);
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || message.length < 10) return res.status(400).json({ error: 'Check your name, email and message' });

    const rows = [['Name', name], ['Email', email], ['Organisation', org], ['Event date', date], ['Link', link]].filter(([, v]) => v);
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#2A221E">
      <p style="margin:0 0 12px;color:#C97B5C;font-weight:700;letter-spacing:.1em;text-transform:uppercase;font-size:12px">${SUBJECTS[intent]}</p>
      <table style="border-collapse:collapse;margin-bottom:16px">${rows.map(([k, v]) => `<tr><td style="padding:3px 14px 3px 0;color:#6E5E54">${k}</td><td style="padding:3px 0">${esc(v)}</td></tr>`).join('')}</table>
      <div style="white-space:pre-wrap;border-left:3px solid #C97B5C;padding-left:14px">${esc(message)}</div>
      <p style="margin-top:18px;font-size:12.5px;color:#6E5E54">Sent from theemmanuelohanwe.com. Reply to this email to answer ${esc(name)} directly.</p></div>`;

    try {
        const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ from: CONTACT_FROM, to: [CONTACT_TO], reply_to: email, subject: `${SUBJECTS[intent]}: ${name}${org ? `, ${org}` : ''}`, html }),
        });
        if (!r.ok) { console.error('contact: resend', r.status); return res.status(502).json({ error: 'Could not send' }); }
        return res.status(200).json({ ok: true });
    } catch (e) {
        console.error('contact: failed', e && e.message);
        return res.status(502).json({ error: 'Could not send' });
    }
};
