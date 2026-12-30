/* Vezoria · site : bouton « Installer » et boutons d'installation selon le téléphone. Aucun pistage, aucun cookie. */
(function(){ try {
  var PLAY = 'https://play.google.com/store/apps/details?id=fr.vezoria.app&referrer=' + encodeURIComponent('utm_source=vezoria.fr&utm_medium=site&utm_campaign=' + (location.pathname.replace(/^\/|\/$|\.html$/g, '').replace(/[^a-z0-9-]+/gi, '-').slice(0, 60) || 'accueil')), APP = 'https://vezoria.pages.dev/';
  var PLAY_LIVE = true;   // true le jour où Google Play publie l’appli (et dans outils/generer.py) ; d’ici là, Android installe l’appli web depuis Chrome   // le jour du lancement, si l’appli passe sur app.vezoria.fr : changer APP ici et dans outils/generer.py
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var and = /Android/i.test(ua);
  var inApp = /Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|TikTok|Twitter|LinkedInApp/i.test(ua);   // navigateur intégré d'une appli
  var safari = ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) && !inApp;

  function sheet(html){
    var old = document.getElementById('vz-sheet'); if(old) old.remove();
    var d = document.createElement('div'); d.id = 'vz-sheet';
    d.innerHTML = '<div class="vz-bg"></div><div class="vz-card" role="dialog" aria-modal="true"><button type="button" class="vz-x" aria-label="Fermer">✕</button>' + html + '</div>';
    document.body.appendChild(d); document.body.style.overflow = 'hidden';
    var close = function(){ d.remove(); document.body.style.overflow = ''; };
    d.querySelector('.vz-bg').onclick = close; d.querySelector('.vz-x').onclick = close;
  }

  // 🌐 Traduction automatique (Google Traduction, seulement si on la demande : rien n’est chargé avant le clic)
  var LANGS = [['en','🇬🇧','English'],['es','🇪🇸','Español'],['de','🇩🇪','Deutsch'],['it','🇮🇹','Italiano'],['pt','🇵🇹','Português'],['nl','🇳🇱','Nederlands'],['pl','🇵🇱','Polski'],['ru','🇷🇺','Русский'],['uk','🇺🇦','Українська'],['tr','🇹🇷','Türkçe'],['ar','🇸🇦','العربية'],['zh-CN','🇨🇳','中文'],['ja','🇯🇵','日本語'],['ko','🇰🇷','한국어']];
  var onTr = /\.translate\.goog$/.test(location.hostname);
  var curTr = (location.search.match(/[?&]_x_tr_tl=([^&]+)/) || [])[1] || '';
  function origUrl(){ var h = onTr ? location.hostname.replace(/\.translate\.goog$/, '').replace(/--/g, '\u0000').replace(/-/g, '.').replace(/\u0000/g, '-') : location.hostname;
    var q = location.search.replace(/[?&]_x_tr_[a-z]+=[^&]*/g, '').replace(/^&/, '?'); return 'https://' + h + location.pathname + q + location.hash; }
  function trUrl(lg){ var o = new URL(origUrl()); var h = o.hostname.replace(/-/g, '--').replace(/\./g, '-') + '.translate.goog';
    var q = o.search ? o.search + '&' : '?'; return 'https://' + h + o.pathname + q + '_x_tr_sl=fr&_x_tr_tl=' + lg + '&_x_tr_hl=' + lg + '&_x_tr_pto=wapp' + o.hash; }
  function langSheet(){
    sheet('<h2>🌐 Langue · Language</h2><p class="vz-small">Traduction automatique de Google · Automatic translation by Google</p><div class="vz-langs">' +
      LANGS.map(function(l){ return '<a href="' + trUrl(l[0]) + '" lang="' + l[0] + '"' + (curTr === l[0] ? ' class="on"' : '') + '><span>' + l[1] + '</span>' + l[2] + '</a>'; }).join('') +
      '</div>' + (onTr ? '<a class="vz-orig" href="' + origUrl() + '">🇫🇷 Version originale en français</a>' : ''));
  }
  // le bouton 🌐 est ajouté ici (pas besoin de toucher les 266 pages)
  (function(){ var nav = document.querySelector('header.top nav'); if(!nav || nav.querySelector('[data-lang]')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'lang-mini'; b.setAttribute('data-lang', ''); b.setAttribute('aria-label', 'Langue · Language · Idioma'); b.textContent = '🌐';
    var last = nav.lastElementChild; if(last && /cta-mini/.test(last.className)) nav.insertBefore(b, last); else nav.appendChild(b); })();

  // 🔍 (18/12/2026) recherche dans tout le site : bouton dans l’en-tête de chaque page + barre sur l’accueil et les guides.
  //    L’index (recherche.json, à la racine) n’est chargé qu’au premier clic. Rien n’est envoyé nulle part : tout se passe dans le navigateur.
  (function(){
    var st = document.createElement('style');
    st.textContent = '.srch-mini{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.25);color:inherit;font:inherit;font-size:1rem;line-height:1;padding:6px 9px;border-radius:99px;cursor:pointer}'
      + '#vz-srch{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;align-items:center;background:rgba(28,11,41,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);padding:14px 12px}'
      + '#vz-srch .sb{width:100%;max-width:640px;background:#fffaf5;border-radius:22px;box-shadow:0 24px 60px -20px rgba(0,0,0,.5);display:flex;flex-direction:column;max-height:calc(100vh - 28px);overflow:hidden}'
      + '#vz-srch .sh{display:flex;gap:8px;align-items:center;padding:12px;border-bottom:1px solid #f0e6dc}'
      + '#vz-srch input{flex:1;min-width:0;border:1.5px solid #e9dcd0;border-radius:14px;padding:12px 14px;font:inherit;font-size:16px;color:#2A1238;background:#fff;outline:none}#vz-srch input:focus{border-color:#e2337f}'
      + '#vz-srch .sx{border:0;background:#f3ebe4;border-radius:50%;width:40px;height:40px;font-size:1rem;cursor:pointer;color:#2A1238}'
      + '#vz-srch .sr{overflow:auto;padding:6px 8px 12px}#vz-srch .sr a{display:block;text-decoration:none;color:#2A1238;padding:10px 12px;border-radius:14px}#vz-srch .sr a:hover,#vz-srch .sr a.on{background:#fbe9f1}'
      + '#vz-srch .sr b{display:block;font-size:.98rem}#vz-srch .sr small{display:block;color:#7a6b80;font-size:.8rem;margin-top:2px;line-height:1.35}#vz-srch .sr i{font-style:normal;font-size:.68rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#e2337f}'
      + '#vz-srch .sn{padding:14px;color:#7a6b80;font-size:.9rem}#vz-srch .sq{display:flex;flex-wrap:wrap;gap:6px;padding:4px 12px 12px}#vz-srch .sq button{border:1px solid #ecdccf;background:#fff;border-radius:99px;padding:7px 12px;font:inherit;font-size:.85rem;color:#2A1238;cursor:pointer}'
      + '.srch-bar{display:flex;align-items:center;gap:10px;width:100%;max-width:560px;margin:14px 0 4px;border:1.5px solid rgba(255,255,255,.35);background:rgba(255,255,255,.95);color:#7a6b80;border-radius:16px;padding:13px 16px;font:inherit;font-size:1rem;text-align:left;cursor:pointer;box-shadow:0 10px 28px -14px rgba(0,0,0,.35)}'
      + '.srch-bar.light{border-color:#ecdccf;background:#fff}'
      // en-tête sur petit écran (logo + Démo + 🔍 + 🌐 + Installer) : on garde le logo seul et on resserre, pour que rien ne se chevauche
      + '@media(max-width:520px){.top .brand span{display:none}.top nav{gap:7px}.top nav .cta-mini,.top nav .lang-mini,.top nav .srch-mini{padding:7px 10px;font-size:.88rem;white-space:nowrap}}'
      + '@media(max-width:350px){.top nav .lang-mini{display:none}}';
    document.head.appendChild(st);
    var IDX = null, SUG = ['Où partir en janvier', 'Checklist valise', 'Partager les dépenses', 'Japon', 'Week-end entre amis', 'Adaptateur prise', 'Polarsteps'];
    var nz = function(x){ return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); };
    var esc = function(x){ return String(x).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
    function load(cb){ if(IDX) return cb(); fetch('recherche.json').then(function(r){ return r.json(); }).then(function(j){ IDX = j.map(function(o){ o.nt = nz(o.t); o.nd = nz(o.d + ' ' + o.c + ' ' + o.u.replace(/-/g, ' ')); return o; }); cb(); }).catch(function(){ IDX = []; cb(); }); }
    function find(q){
      var w = nz(q).split(' ').filter(function(x){ return x.length > 1 || /\d/.test(x); }); if(!w.length) return [];
      return IDX.map(function(o){ var sc = 0;
        for(var i = 0; i < w.length; i++){ var k = w[i], re = new RegExp('(^| )' + k);
          if(re.test(o.nt)) sc += 10; else if(o.nt.indexOf(k) >= 0) sc += 6; else if(re.test(o.nd)) sc += 3; else if(o.nd.indexOf(k) >= 0) sc += 1; else return null; }
        if(o.c === 'Destinations' && w.length === 1 && o.nt.indexOf(w[0]) >= 0) sc += 2; return {o:o, sc:sc}; })
        .filter(Boolean).sort(function(a, b){ return b.sc - a.sc || a.o.t.length - b.o.t.length; }).slice(0, 20).map(function(x){ return x.o; });
    }
    function open(q0){
      var old = document.getElementById('vz-srch'); if(old) old.remove();
      var d = document.createElement('div'); d.id = 'vz-srch';
      d.innerHTML = '<div class="sb" role="dialog" aria-modal="true" aria-label="Rechercher"><div class="sh"><input type="search" placeholder="Une destination, un guide, une checklist…" aria-label="Rechercher sur vezoria.fr" autocomplete="off" enterkeyhint="search"><button type="button" class="sx" aria-label="Fermer">✕</button></div><div class="sr"></div></div>';
      document.body.appendChild(d); document.body.style.overflow = 'hidden';
      var inp = d.querySelector('input'), out = d.querySelector('.sr'), sel = 0;
      var close = function(){ d.remove(); document.body.style.overflow = ''; };
      d.querySelector('.sx').onclick = close; d.addEventListener('click', function(e){ if(e.target === d) close(); });
      function show(){
        var q = inp.value, L = q.trim() ? find(q) : null; sel = 0;
        if(!L){ out.innerHTML = '<div class="sn">Idées de recherche :</div><div class="sq">' + SUG.map(function(s){ return '<button type="button">' + esc(s) + '</button>'; }).join('') + '</div>';
          out.querySelectorAll('.sq button').forEach(function(b){ b.onclick = function(){ inp.value = b.textContent; show(); inp.focus(); }; }); return; }
        out.innerHTML = L.length ? L.map(function(o, i){ return '<a href="' + esc(o.u) + '"' + (i ? '' : ' class="on"') + '><i>' + esc(o.c) + '</i><b>' + esc(o.t) + '</b><small>' + esc(o.d) + '</small></a>'; }).join('')
          : '<div class="sn">Aucun résultat pour « ' + esc(q) + ' ». Essaie un pays, une ville ou un mot comme « valise », « budget », « week-end ».</div>';
      }
      inp.addEventListener('input', show);
      inp.addEventListener('keydown', function(e){ var A = out.querySelectorAll('a'); if(!A.length) return;
        if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); A[sel].classList.remove('on'); sel = (sel + (e.key === 'ArrowDown' ? 1 : A.length - 1)) % A.length; A[sel].classList.add('on'); A[sel].scrollIntoView({block:'nearest'}); }
        else if(e.key === 'Enter'){ e.preventDefault(); location.href = A[sel].getAttribute('href'); } else if(e.key === 'Escape') close(); });
      out.innerHTML = '<div class="sn">…</div>'; load(function(){ if(q0) inp.value = q0; show(); }); setTimeout(function(){ inp.focus(); }, 30);
    }
    var nav = document.querySelector('header.top nav');
    if(nav && !nav.querySelector('[data-srch]')){ var b = document.createElement('button'); b.type = 'button'; b.className = 'srch-mini'; b.setAttribute('data-srch', ''); b.setAttribute('aria-label', 'Rechercher'); b.textContent = '🔍';
      var lg = nav.querySelector('[data-lang]'), last = nav.lastElementChild; nav.insertBefore(b, lg || (last && /cta-mini/.test(last.className) ? last : null)); b.addEventListener('click', function(){ open(); }); }
    // barre de recherche bien visible : sur l’accueil (sous le titre) et en haut des guides et des destinations
    var path = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
    var spot = path === '/' || path === '/index' ? document.querySelector('.hero h1, .h2x h1, h1') : /\/(guides|destinations)$/.test(path) ? document.querySelector('.hero h1, h1') : null;
    if(spot){ var bar = document.createElement('button'); bar.type = 'button'; bar.className = 'srch-bar'; bar.innerHTML = '🔍 <span>Une destination, un guide, une checklist…</span>';
      bar.addEventListener('click', function(){ open(); }); var host = spot.parentNode; var nx = spot.nextElementSibling; if(nx && /lead|sub|p/i.test(nx.className + nx.tagName)) host.insertBefore(bar, nx.nextSibling); else host.insertBefore(bar, spot.nextSibling); }
    document.addEventListener('keydown', function(e){ if(e.key === '/' && !/input|textarea|select/i.test((e.target || {}).tagName || '') && !document.getElementById('vz-srch')){ e.preventDefault(); open(); } });
  })();

  // 🧭 (18/12/2026) pages destinations : « Préparer ce voyage dans l’appli » sous l’itinéraire type → l’appli ouvre l’assistant avec ces étapes
  (function(){
    var ol = document.querySelector('ol.itin'); if(!ol || ol.nextElementSibling && ol.nextElementSibling.classList.contains('prep-go')) return;
    var h1 = document.querySelector('h1'), dest = h1 ? h1.textContent.split(' :')[0].trim() : '';
    var et = [].map.call(ol.querySelectorAll('li'), function(li){ var t = li.textContent, m = t.match(/·\s*(.+?)\s*(\d+)\s*nuits?/); return m ? m[1].replace(/[|:]/g, ' ').trim() + ':' + m[2] : ''; }).filter(Boolean);
    if(!et.length) return;
    var u = 'https://vezoria.pages.dev/?go=prep&t=' + encodeURIComponent(dest) + '&e=' + encodeURIComponent(et.join('|'));
    var st = document.createElement('style'); st.textContent = '.prep-go{display:flex;flex-direction:column;gap:6px;margin:12px 0 4px}.prep-go a{display:inline-flex;align-self:flex-start;gap:8px;align-items:center;background:#2A1238;color:#fff;text-decoration:none;font-weight:700;border-radius:14px;padding:12px 18px}.prep-go small{color:#6b5a72;font-size:.8rem}'; document.head.appendChild(st);
    var d = document.createElement('div'); d.className = 'prep-go';
    d.innerHTML = '<a href="' + u.replace(/"/g, '&quot;') + '" rel="noopener">🧭 Préparer ce voyage dans l’appli</a><small>L’appli s’ouvre avec cet itinéraire : choisis tes dates, invite tes compagnons, ajuste les étapes. Pas encore l’appli ? Elle s’installe en un geste.</small>';
    ol.parentNode.insertBefore(d, ol.nextSibling);
  })();
  document.querySelectorAll('[data-lang]').forEach(function(b){ b.addEventListener('click', langSheet); });
  // visiteur dont le téléphone n’est pas en français : on propose une fois sa langue
  (function(){ if(onTr) return; var nl = (navigator.language || 'fr').toLowerCase(); if(/^fr/.test(nl)) return;
    // pas de stockage (promis dans la page confidentialité) : on ne le propose qu’en arrivant sur le site
    try { if(document.referrer && new URL(document.referrer).hostname === location.hostname) return; } catch(e){}
    var code = nl.indexOf('zh') === 0 ? 'zh-CN' : nl.slice(0, 2); var L = LANGS.filter(function(l){ return l[0] === code; })[0] || LANGS[0];
    var b = document.querySelector('[data-lang]'); if(b) b.classList.add('pulse');
    var t = document.createElement('div'); t.id = 'vz-lgtip'; t.setAttribute('lang', L[0]);
    t.innerHTML = '<span>' + L[1] + '</span><span style="flex:1">' + L[2] + ' ?</span><a href="' + trUrl(L[0]) + '">🌐 ' + L[2] + '</a><button type="button" aria-label="✕">✕</button>';
    document.body.appendChild(t);
    var done = function(){ t.remove(); };
    t.querySelector('button').onclick = done; t.querySelector('a').addEventListener('click', done);
  })();
  function iosSheet(){
    sheet('<h2>Installer Vezoria sur iPhone</h2>' +
      (safari ? '' : '<p class="vz-warn">⚠️ Ouvre d’abord cette page dans <b>Safari</b> : l’installation ne marche pas depuis ' + (inApp ? 'le navigateur de cette appli' : 'ce navigateur') + '.</p>') +
      '<ol class="vz-steps"><li>Touche <b>« Ouvrir Vezoria »</b> ci-dessous.</li><li>Dans Safari, touche le bouton <b>Partager</b> <span class="vz-ic">⬆︎</span> (le carré avec une flèche).</li><li>Choisis <b>« Sur l’écran d’accueil »</b>, puis <b>« Ajouter »</b>.</li></ol>' +
      '<a class="btn and vz-go" href="' + APP + '">🍏 Ouvrir Vezoria</a><p class="vz-small">Ensuite, ouvre toujours Vezoria depuis son icône.</p>');
  }
  function andSheet(){
    var chrome = /Chrome\//.test(ua) && !/SamsungBrowser|EdgA|OPR\/|Firefox/.test(ua) && !inApp;
    sheet('<h2>Installer Vezoria sur Android</h2>' +
      (chrome ? '' : '<p class="vz-warn">⚠️ Ouvre d’abord cette page dans <b>Chrome</b> : l’installation marche le mieux depuis Chrome' + (inApp ? ', pas depuis le navigateur de cette appli' : '') + '.</p>') +
      '<ol class="vz-steps"><li>Touche <b>« Ouvrir Vezoria »</b> ci-dessous.</li><li>Dans Chrome, touche le menu <b>⋮</b> (en haut à droite).</li><li>Choisis <b>« Installer l’application »</b> (ou « Ajouter à l’écran d’accueil »), puis <b>« Installer »</b>.</li></ol>' +
      '<a class="btn and vz-go" href="' + APP + '">🤖 Ouvrir Vezoria</a><p class="vz-small">Ensuite, ouvre toujours Vezoria depuis son icône.</p>');
  }
  function pcSheet(){
    var mac = /Macintosh/.test(ua), edge = /Edg\//.test(ua), chrome = /Chrome\//.test(ua) && !edge && !/OPR\//.test(ua), fx = /Firefox\//.test(ua), saf = !chrome && !edge && !fx && /Safari\//.test(ua);
    sheet('<h2>Installer Vezoria sur ordinateur</h2>' +
      (fx ? '<p class="vz-warn">⚠️ Firefox ne sait pas installer les applis web : ouvre plutôt cette page dans <b>Chrome</b> ou <b>Edge</b>' + (mac ? ' (ou Safari)' : '') + '.</p>' : '') +
      (saf ? '<ol class="vz-steps"><li>Clique sur <b>« Ouvrir Vezoria »</b> ci-dessous.</li><li>Menu <b>Fichier</b> → <b>« Ajouter au Dock »</b>.</li></ol>'
           : '<ol class="vz-steps"><li>Clique sur <b>« Ouvrir Vezoria »</b> ci-dessous.</li><li>Clique sur l’icône <b>« Installer »</b> au bout de la barre d’adresse, ou menu <b>⋮</b> → <b>« Installer Vezoria »</b>.</li><li>Vezoria s’ouvre dans sa propre fenêtre, comme un logiciel.</li></ol>') +
      '<a class="btn and vz-go" href="' + APP + '">💻 Ouvrir Vezoria</a><p class="vz-small">Pour garder le même carnet que sur ton téléphone : ☁️ Cloud → « Tu as déjà un code ? ». <a href="installer-vezoria-pc">Le guide complet</a></p>');
  }
  function deskSheet(){
    sheet('<h2>Installer Vezoria</h2><p>Vezoria marche sur ordinateur, sur Android et sur iPhone. Choisis :</p>' +
      '<div class="vz-two"><a class="btn and vz-go" href="#" data-pc>💻 Sur cet ordinateur</a>' + (PLAY_LIVE ? '<a class="btn and vz-go" href="' + PLAY + '">🤖 Android · Play Store</a>' : '<a class="btn and vz-go" href="#" data-and>🤖 Android · comment faire</a>') + '<a class="btn and vz-go" href="#" data-ios>🍏 iPhone · comment faire</a></div>');
    var b = document.querySelector('#vz-sheet [data-ios]'); if(b) b.onclick = function(e){ e.preventDefault(); iosSheet(); };
    var a = document.querySelector('#vz-sheet [data-and]'); if(a) a.onclick = function(e){ e.preventDefault(); andSheet(); };
    var c = document.querySelector('#vz-sheet [data-pc]'); if(c) c.onclick = function(e){ e.preventDefault(); pcSheet(); };
  }
  function install(e){ if(e) e.preventDefault(); if(and){ if(PLAY_LIVE) location.href = PLAY; else andSheet(); } else if(ios) iosSheet(); else deskSheet(); }

  // bouton « Installer » en haut à droite : décide au moment du toucher
  document.querySelectorAll('[data-store]').forEach(function(x){ x.addEventListener('click', install); });
  // boutons Android / iPhone des pages
  // boutons Android / iPhone / ordinateur des pages : sur un téléphone, seulement le sien ; sur ordinateur, « PC · Mac » en premier
  document.querySelectorAll('.cta').forEach(function(c){ var a = c.querySelector('.btn.and'), i = c.querySelector('.btn.ios'), p = c.querySelector('.btn.pc'); if(!a || !i) return;
    i.addEventListener('click', function(e){ e.preventDefault(); iosSheet(); });
    if(p) p.addEventListener('click', function(e){ e.preventDefault(); pcSheet(); });
    if(!PLAY_LIVE) a.addEventListener('click', function(e){ e.preventDefault(); andSheet(); });
    if(ios){ c.insertBefore(i, a); i.className = 'btn and'; a.className = 'btn ios'; a.style.display = 'none'; if(p) p.style.display = 'none'; }
    else if(and){ i.style.display = 'none'; if(p) p.style.display = 'none'; }
    else if(p){ c.insertBefore(p, a); p.className = 'btn and pc'; a.className = 'btn ios'; } });
} catch(err){} })();

/* Navigation flottante : ← Retour · Menu · ↑ Haut de page */
(function(){ try {
  var home = /\/(index(\.html)?)?$/.test(location.pathname);
  var n = document.createElement('nav'); n.className = 'vz-fnav'; n.setAttribute('aria-label', 'Navigation');
  n.innerHTML = (home ? '' : '<button type="button" class="vz-f" data-a="back" aria-label="Page précédente">←<span>Retour</span></button><a class="vz-f" href="./" aria-label="Retour au menu">☰<span>Menu</span></a>')
    + '<button type="button" class="vz-f vz-up" data-a="top" aria-label="Remonter en haut de la page">↑<span>Haut</span></button>';
  document.body.appendChild(n);
  var back = n.querySelector('[data-a=back]');
  if(back) back.onclick = function(){
    var same = false; try { same = document.referrer && new URL(document.referrer).origin === location.origin; } catch(e){}
    if(same && history.length > 1) history.back(); else location.href = './';
  };
  var up = n.querySelector('[data-a=top]');
  up.onclick = function(){ window.scrollTo({top:0, behavior:'smooth'}); };
  var tick = function(){ var y = window.scrollY || document.documentElement.scrollTop;
    up.classList.toggle('on', y > 500); n.classList.toggle('on', y > 200 || !home); };
  window.addEventListener('scroll', tick, {passive:true}); tick();
  // les rubriques dépliantes : une ancre (#rubrique) ouvre la bonne
  var openHash = function(){ var id = decodeURIComponent((location.hash || '').slice(1)); if(!id) return; var d = document.getElementById(id); if(d && d.tagName === 'DETAILS'){ d.open = true; d.scrollIntoView({block:'start'}); } };
  window.addEventListener('hashchange', openHash); openHash();
} catch(err){} })();

/* ✉️ « Me prévenir du lancement » : envoi sans recharger la page (sans script, le formulaire marche quand même) */
(function(){ try {
  var MSG = {ok:'🎉 C’est noté ! Tu recevras un seul e-mail, le jour du lancement.', deja:'👍 Tu es déjà sur la liste : à très vite !', email:'⚠️ Cette adresse e-mail ne semble pas valide.', consent:'⚠️ Coche la case pour accepter de recevoir l’e-mail du lancement.', trop:'⏳ Trop d’essais : réessaie dans un moment.', erreur:'⚠️ Petit souci, réessaie dans un instant.', stop:'✅ Tu es désinscrit·e : ton adresse a été effacée.'};
  document.querySelectorAll('form[data-wl]').forEach(function(f){
    var src = f.querySelector('[name=source]'); if(src) src.value = (location.pathname.replace(/^\//, '') || 'accueil').slice(0, 80);
    f.addEventListener('submit', function(e){
      e.preventDefault(); var m = f.querySelector('.wl-msg'), b = f.querySelector('button[type=submit]');
      var data = {}; new FormData(f).forEach(function(v, k){ data[k] = v; });
      if(b) b.disabled = true; if(m){ m.textContent = '…'; m.className = 'wl-msg'; }
      fetch('/api/waitlist', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)})
        .then(function(r){ return r.json().catch(function(){ return {code:'erreur'}; }); })
        .then(function(j){ var c = (j && j.code) || 'erreur'; if(m){ m.textContent = MSG[c] || MSG.erreur; m.className = 'wl-msg ' + (c === 'ok' || c === 'deja' ? 'ok' : 'ko'); }
          if(c === 'ok' || c === 'deja'){ f.classList.add('done'); } else if(b) b.disabled = false; })
        .catch(function(){ if(m){ m.textContent = MSG.erreur; m.className = 'wl-msg ko'; } if(b) b.disabled = false; });
    });
  });
  // page « merci » : le bon message selon le résultat
  var r = /[?&]r=([a-z]+)/.exec(location.search), t = document.getElementById('mr-t'), p = document.getElementById('mr-p');
  if(r && t && p && r[1] !== 'ok'){ t.textContent = r[1] === 'deja' || r[1] === 'stop' ? (r[1] === 'stop' ? 'C’est fait' : 'Déjà inscrit·e !') : 'Oups'; p.textContent = MSG[r[1]] || MSG.erreur; }
} catch(err){} })();
