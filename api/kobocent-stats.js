// GET /api/kobocent-stats → Kobocent's live public numbers (users, volume, transactions), read on the server from
// Kobocent's public stats API, so every page shows the same figures as kobocent.com. Cached 5 minutes at Vercel's edge.
// Only these three numbers are passed on. On any failure it answers { ok: false } and the page keeps its fallback text.
module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
    try {
        const r = await fetch('https://api.kobocent.com/api/stats/live', { signal: AbortSignal.timeout(8000) });
        if (!r.ok) return res.status(200).json({ ok: false });
        const d = await r.json();
        const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);
        return res.status(200).json({ ok: true, users: n(d.users), volume_usd: n(d.volume_usd), transactions: n(d.transactions), at: n(d.generated_at) });
    } catch {
        return res.status(200).json({ ok: false });
    }
};
