// vezoria.fr — ajouts faits à la volée sur TOUTES les pages HTML, sans toucher aux fichiers .html :
//  📊 (06/12/2026) la balise Cloudflare Web Analytics (l'injection automatique de Cloudflare ne comptait rien) ;
//  ✍️ (29/12/2026) « sans compte » → « sans compte pour commencer » (il faut un e-mail vérifié pour mettre son carnet en ligne), et le comparatif dans le pied de page ;
//  👀 (06/12/2026) le bouton « Démo » dans le menu, à côté de « Installer », et « Essayer la démo » sous le gros bouton d'installation.
// Le jeton Web Analytics n'est pas secret : il est visible dans le code de toute page mesurée.
const BEACON = `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "f175d840312141ee940b41e2481e81f6"}'></script>`;
const DEMO = 'https://vezoria.pages.dev/?demo=1';
const CSS = `<style id="vz-demo-css">.top nav a.cta-demo{background:transparent;border:1.5px solid rgba(255,255,255,.7);padding:5px 11px;white-space:nowrap}
.go .b-demo{display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;margin-top:10px;padding:0 18px;border-radius:16px;background:#fff;color:#2A1238;font:700 1rem 'Outfit',system-ui,sans-serif;text-decoration:none}
.go .b-demo small{font-weight:500;color:#6b5a78}
/* 30/12/2026 : le bloc de Noël n'avait pas de couleur --g1, donc plus de fond : texte blanc sur crème, illisible */
section.noel.saison{--g1:#2A1238,#5a1436 55%,#8c1c2f}</style>`;

export async function onRequest(ctx) {
  const res = await ctx.next();
  const type = res.headers.get('content-type') || '';
  if (ctx.request.method !== 'GET' || !type.includes('text/html')) return res;
  let beacon = false, menu = false, hero = false, buf = '';
  // le texte arrive en morceaux : on le rassemble avant de le corriger
  const compte = { text(t) { buf += t.text; if (!t.lastInTextNode) { t.remove(); return; } t.replace(buf.replace(/sans compte(?! pour| ni)/g, 'sans compte pour commencer'), { html: true }); buf = ''; } };
  // 📈 (30/12/2026) d'où viennent les installations : chaque lien Google Play dit de quelle page il part (visible dans la Play Console, rien sur le visiteur)
  const page = (new URL(ctx.request.url).pathname.replace(/^\/|\/$|\.html$/g, '').replace(/[^a-z0-9-]+/gi, '-').slice(0, 60)) || 'accueil';
  const play = 'https://play.google.com/store/apps/details?id=fr.vezoria.app&referrer=' + encodeURIComponent('utm_source=vezoria.fr&utm_medium=site&utm_campaign=' + page);
  return new HTMLRewriter()
    .on('a[href^="https://play.google.com/store/apps/details?id=fr.vezoria.app"]', { element(el) { el.setAttribute('href', play); } })
    .on('script[data-cf-beacon]', { element() { beacon = true; } })          // déjà présente : on n'en remet pas une 2ᵉ
    .on('head', { element(el) { el.append(CSS, { html: true }); } })
    .on('header.top nav a.cta-mini', { element(el) { if (menu) return; menu = true;
      el.before(`<a class="cta-mini cta-demo" href="${DEMO}" rel="noopener">👀 Démo</a>`, { html: true }); } })
    .on('.go a.b1', { element(el) { if (hero) return; hero = true;
      el.after(`<a class="b-demo" href="${DEMO}" rel="noopener">👀 Essayer la démo <small>sans installer</small></a>`, { html: true }); } })
    .on('.cta small', compte)
    .on('.fbot a[href="guides"]', { element(el) { el.after(' · <a href="/comparatif-polarsteps-wanderlog-tricount">Comparatif</a>', { html: true }); } })
    .on('body', { element(el) { el.onEndTag(end => { if (!beacon) end.before(BEACON, { html: true }); }); } })
    .transform(res);
}
