// 📊 Cloudflare Web Analytics (06/12/2026) : ajoute la balise de mesure à TOUTES les pages HTML de vezoria.fr,
// sans toucher aux fichiers .html (l'injection automatique de Cloudflare ne fonctionnait pas : 0 visite comptée).
// Le jeton n'est pas secret : il est visible dans le code de toute page mesurée.
const BEACON = `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "f175d840312141ee940b41e2481e81f6"}'></script>`;

export async function onRequest(ctx) {
  const res = await ctx.next();
  const type = res.headers.get('content-type') || '';
  if (ctx.request.method !== 'GET' || !type.includes('text/html')) return res;
  let done = false;
  return new HTMLRewriter()
    .on('script[data-cf-beacon]', { element() { done = true; } })          // déjà présente : on n'en remet pas une 2ᵉ
    .on('body', { element(el) { el.onEndTag(end => { if (!done) end.before(BEACON, { html: true }); }); } })
    .transform(res);
}
