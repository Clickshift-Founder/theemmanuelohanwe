// On indaba.theemmanuelohanwe.com the pages live at /, /1 … /4 (vercel.json rewrites). Links are written for the main domain
// (/indaba, /indaba/3), so on the subdomain drop the /indaba prefix. Without JS the long links still work there.
(() => {
  if (!location.hostname.startsWith('indaba.')) return;
  document.querySelectorAll('a[href^="/indaba"]').forEach((a) => {
    const h = a.getAttribute('href');
    if (/^\/indaba\/(indaba\.|media\/)/.test(h)) return;
    let n = h.replace(/^\/indaba(?=$|[#/])/, '');
    if (!n || n[0] === '#') n = '/' + n;
    a.setAttribute('href', n);
  });
})();
