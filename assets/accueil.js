/* Vezoria · accueil : bouton selon le téléphone, vidéo du tuto (son au toucher, plein écran). Fichier séparé : la sécurité du site (CSP) bloque les scripts écrits dans la page. */
(function(){ try {
  var PLAY = 'https://play.google.com/store/apps/details?id=fr.vezoria.app', APP = 'https://vezoria.pages.dev/';
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var and = /Android/i.test(ua), inApp = /Instagram|FBAN|FBAV|FB_IAB|Line\/|Snapchat|TikTok|Twitter|LinkedInApp/i.test(ua);
  var h = document.querySelector('.h2x'); if(!h) return;
  var mode = and ? 'and' : ios ? (inApp ? 'iosapp' : 'ios') : 'pc'; h.classList.add('m-' + mode);
  var L = {and:'Télécharger sur Google Play', ios:'Installer sur mon iPhone', iosapp:'Essayer l’appli maintenant', pc:'Ouvrir l’appli'};
  var I = {and:'<path d="M12 3v12"/><path d="m6 10 6 6 6-6"/><path d="M4 20h16"/>', ios:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>', iosapp:'<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>', pc:'<path d="M7 17 17 7"/><path d="M8 7h9v9"/>'};
  document.querySelectorAll('[data-h2go]').forEach(function(a){
    var t = a.querySelector('.t'); if(t) t.textContent = L[mode];
    var s = a.querySelector('svg'); if(s) s.innerHTML = I[mode];
    a.href = mode === 'and' ? PLAY : APP;
    if(mode === 'ios') a.setAttribute('data-store', '');   // site.js : le mode d’emploi « écran d’accueil »
  });
  var c = document.querySelector('[data-h2copy]');
  if(c) c.addEventListener('click', function(){ var u = 'https://vezoria.fr/?src=safari';
    var ok = function(){ c.textContent = 'Lien copié ✓ Colle-le dans Safari'; };
    if(navigator.clipboard) navigator.clipboard.writeText(u).then(ok, function(){ prompt('Copie ce lien :', u); }); else prompt('Copie ce lien :', u); });
  var tv = document.getElementById('h2tv'), snd = document.querySelector('[data-h2snd]'), box = document.getElementById('h2vid');
  if(tv){
    var quiet = matchMedia('(prefers-reduced-motion:reduce)').matches || (navigator.connection && navigator.connection.saveData);
    if(quiet){ tv.removeAttribute('autoplay'); tv.pause(); if(snd) snd.querySelector('span').textContent = 'Voir le tuto (avec le son)'; }
    else if('IntersectionObserver' in window){ new IntersectionObserver(function(es){ es.forEach(function(e){ if(!tv.muted) return; if(e.isIntersecting){ var p = tv.play(); if(p && p.catch) p.catch(function(){}); } else tv.pause(); }); }, {threshold:.25}).observe(tv); }
    var full = function(){ try { if(tv.requestFullscreen) tv.requestFullscreen().catch(function(){}); else if(tv.webkitEnterFullscreen) tv.webkitEnterFullscreen(); else if(tv.webkitRequestFullscreen) tv.webkitRequestFullscreen(); } catch(x){} };
    var sound = function(){ if(!tv.muted) return; tv.muted = false; tv.loop = false; try { tv.currentTime = 0; } catch(x){} tv.controls = true; box.classList.add('on'); var p = tv.play(); if(p && p.catch) p.catch(function(){}); full(); };
    if(snd) snd.addEventListener('click', sound);
    tv.addEventListener('click', function(e){ if(tv.muted){ e.preventDefault(); sound(); } });
    document.querySelectorAll('[data-h2vid]').forEach(function(b){ b.addEventListener('click', function(e){ e.preventDefault(); box.scrollIntoView({behavior:'smooth', block:'center'}); sound(); }); });
  }
  var ph = h.querySelector('.phones');
  if(ph && matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches){
    h.addEventListener('pointermove', function(e){ var r = h.getBoundingClientRect();
      ph.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3)); ph.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3)); });
    h.addEventListener('pointerleave', function(){ ph.style.setProperty('--mx', 0); ph.style.setProperty('--my', 0); });
  }
} catch(err){} })();
