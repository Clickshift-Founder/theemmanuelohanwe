// Runs before Vercel serves files, so the subdomains' front pages are not shadowed by index.html.
// kora.theemmanuelohanwe.com/ → /kora (control room), indaba.theemmanuelohanwe.com/ → /indaba. Every other path passes through.
export const config = { matcher: '/' };

export default function middleware(request) {
  const host = (request.headers.get('host') || '').toLowerCase();
  const page = host.startsWith('kora.') ? '/kora' : host.startsWith('indaba.') ? '/indaba' : null;
  if (!page) return new Response(null, { headers: { 'x-middleware-next': '1' } });
  return new Response(null, { headers: { 'x-middleware-rewrite': new URL(page, request.url).toString() } });
}
