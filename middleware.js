// Vercel routing middleware.
// 1. The project's own vercel.app addresses (production and main-branch aliases) redirect to www.theemmanuelohanwe.com,
//    so a visitor never lands on, or stays on, a vercel.app address. Preview deployments (random names) are left alone.
// 2. On the subdomains, the front page is served from the right file (index.html would otherwise win over a rewrite):
//    kora.theemmanuelohanwe.com/ → /kora (control room), indaba.theemmanuelohanwe.com/ → /indaba.
export const config = { matcher: ['/((?!api/|_vercel/).*)'] };

const ALIASES = /^theemmanuelohanwe(-git-main)?(-clickshift-founders-projects)?\.vercel\.app$/;

export default function middleware(request) {
  const url = new URL(request.url);
  const host = (request.headers.get('host') || url.host).toLowerCase();
  if (ALIASES.test(host)) {
    return new Response(null, { status: 308, headers: { Location: `https://www.theemmanuelohanwe.com${url.pathname}${url.search}` } });
  }
  // TikTok sends Kora's sign-in back here (the Login Kit redirect URI); the control room's own script finishes it.
  // Koko's control room (koko.kobocent.com, 2026-12-31) is the same page from a second Vercel project: on that address only the
  // control room, its files and the Kobocent mark are served; everything else goes to the front page (the control room).
  if (host.startsWith('koko.') && !(url.pathname === '/' || url.pathname === '/kora' || url.pathname.startsWith('/kora/') || url.pathname === '/tiktok/callback' || url.pathname === '/images/kobocent-mark.png')) {
    return new Response(null, { status: 307, headers: { Location: '/' } });
  }
  if (url.pathname === '/tiktok/callback' && (host.startsWith('kora.') || host.startsWith('koko.'))) {
    return new Response(null, { headers: { 'x-middleware-rewrite': new URL('/kora', request.url).toString() } });
  }
  if (url.pathname === '/') {
    const page = host.startsWith('kora.') || host.startsWith('koko.') ? '/kora' : host.startsWith('indaba.') ? '/indaba' : null;
    if (page) return new Response(null, { headers: { 'x-middleware-rewrite': new URL(page, request.url).toString() } });
  }
  return new Response(null, { headers: { 'x-middleware-next': '1' } });
}
