/* 🧭 (18/12/2026) « Trouver ma destination » : filtre mois · envie · budget · chaleur sur les destinations du site.
   Les données (destinations.json) sont tirées des pages destinations ; tout se passe dans le navigateur, rien n’est envoyé. */
(function(){ try {
  var box = document.getElementById('finder'); if(!box) return;
  var MO = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  var MOS = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
  var TH = [['plage','🏖️ Plage'],['ville','🏙️ Ville'],['nature','🌿 Nature'],['culture','🏛️ Culture'],['gastronomie','🍜 Gastronomie'],['randonnee','🥾 Randonnée'],['histoire','📜 Histoire'],['detente','🧘 Détente'],['aventure','🧗 Aventure'],['fete','🎉 Fête'],['romantique','💕 Romantique']];
  var BU = [[0,'Tous budgets'],[50,'≤ 50 €/j'],[80,'≤ 80 €/j'],[120,'≤ 120 €/j']];
  var CH = [['','Peu importe'],['chaud','☀️ Chaud (25 °C et +)'],['doux','🌤️ Doux (18–27 °C)'],['frais','🧥 Frais (moins de 15 °C)']];
  var DU = [['','Toute durée'],['court','Moins d’une semaine'],['moyen','1 à 2 semaines'],['long','2 semaines et +']];
  var S = {m:(new Date().getMonth() + 1) % 12 + 1, th:[], b:0, c:'', d:'', best:true}, D = null;
  try { var h = new URLSearchParams(location.hash.slice(1)); if(h.get('m')) S.m = Math.min(12, Math.max(1, +h.get('m') || S.m)); if(h.get('th')) S.th = h.get('th').split(',').filter(function(x){ return TH.some(function(t){ return t[0] === x; }); });
    if(h.get('b')) S.b = +h.get('b') || 0; if(h.get('c')) S.c = h.get('c'); if(h.get('d')) S.d = h.get('d'); if(h.get('all') === '1') S.best = false; } catch(e){}
  var esc = function(x){ return String(x).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); };
  function chips(name, list, on, multi){ return '<div class="fd-chips" data-k="' + name + '">' + list.map(function(x){ var v = String(x[0]), act = multi ? on.indexOf(v) >= 0 : String(on) === v;
    return '<button type="button" data-v="' + esc(v) + '" class="' + (act ? 'on' : '') + '" aria-pressed="' + act + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; }
  function ui(){
    box.innerHTML = '<div class="fd-f"><label>📅 Quand ?</label>' + chips('m', MO.map(function(m, i){ return [i + 1, MOS[i]]; }), S.m) + '</div>'
      + '<div class="fd-f"><label>✨ Quelle envie ? <small>(plusieurs choix possibles)</small></label>' + chips('th', TH, S.th, true) + '</div>'
      + '<div class="fd-f"><label>🌡️ Quel temps ?</label>' + chips('c', CH, S.c) + '</div>'
      + '<div class="fd-f"><label>💶 Budget sur place, par personne</label>' + chips('b', BU, S.b) + '</div>'
      + '<div class="fd-f"><label>⏱️ Combien de temps ?</label>' + chips('d', DU, S.d) + '</div>'
      + '<label class="fd-tg"><input type="checkbox" id="fd-best"' + (S.best ? ' checked' : '') + '> Seulement les destinations dont c’est la <b>meilleure période</b></label>'
      + '<div class="fd-n" aria-live="polite"></div><div class="fd-r"></div>';
    box.querySelectorAll('.fd-chips').forEach(function(g){ g.addEventListener('click', function(e){ var b = e.target.closest('button'); if(!b) return; var k = g.getAttribute('data-k'), v = b.getAttribute('data-v');
      if(k === 'th'){ var i = S.th.indexOf(v); if(i >= 0) S.th.splice(i, 1); else S.th.push(v); } else if(k === 'm' || k === 'b') S[k] = +v; else S[k] = v;
      g.querySelectorAll('button').forEach(function(x){ var a = k === 'th' ? S.th.indexOf(x.getAttribute('data-v')) >= 0 : String(S[k]) === x.getAttribute('data-v'); x.classList.toggle('on', a); x.setAttribute('aria-pressed', a); }); res(); }); });
    box.querySelector('#fd-best').addEventListener('change', function(e){ S.best = e.target.checked; res(); });
    res();
  }
  function res(){
    var n = box.querySelector('.fd-n'), out = box.querySelector('.fd-r'); if(!D){ n.textContent = '…'; return; }
    var m = S.m, L = D.filter(function(o){ var t = o.t[m - 1];
      if(S.best && o.b.indexOf(m) < 0) return false;
      if(S.th.length && !S.th.some(function(x){ return o.th.indexOf(x) >= 0; })) return false;
      if(S.b && o.e > S.b) return false;
      if(S.c === 'chaud' && t < 25) return false; if(S.c === 'doux' && (t < 18 || t > 27)) return false; if(S.c === 'frais' && t >= 15) return false;
      if(S.d === 'court' && o.d[0] > 7) return false; if(S.d === 'moyen' && (o.d[1] < 7 || o.d[0] > 14)) return false; if(S.d === 'long' && o.d[1] < 14) return false;
      return true; }).sort(function(a, b){ return (b.b.indexOf(m) >= 0) - (a.b.indexOf(m) >= 0) || (S.c === 'frais' ? a.t[m-1] - b.t[m-1] : b.t[m-1] - a.t[m-1]) || a.e - b.e; });
    n.innerHTML = '<b>' + L.length + '</b> destination' + (L.length > 1 ? 's' : '') + ' en ' + MO[m - 1];
    out.innerHTML = L.length ? L.map(function(o){ var best = o.b.indexOf(m) >= 0;
      return '<a class="fd-c" href="' + esc(o.u) + '"><b>' + esc(o.n) + '</b><span class="fd-t">' + o.t[m - 1] + ' °C</span><span>≈ ' + o.e + ' €/jour</span><span>' + o.d[0] + '–' + o.d[1] + ' jours</span>'
        + (best ? '<em>✓ meilleure période</em>' : '<em class="no">hors meilleure période</em>') + '</a>'; }).join('')
      : '<p class="fd-0">Aucune destination avec tous ces critères. Enlève un filtre, ou décoche « meilleure période ».</p>';
    try { var p = new URLSearchParams(); p.set('m', m); if(S.th.length) p.set('th', S.th.join(',')); if(S.b) p.set('b', S.b); if(S.c) p.set('c', S.c); if(S.d) p.set('d', S.d); if(!S.best) p.set('all', '1'); history.replaceState(null, '', '#' + p.toString()); } catch(e){}
  }
  var st = document.createElement('style');
  st.textContent = '#finder{background:#fff;border:1px solid #efe4da;border-radius:22px;padding:16px 14px;box-shadow:0 16px 40px -28px rgba(42,18,56,.45)}'
    + '.fd-f{margin-bottom:12px}.fd-f label{display:block;font-weight:700;color:#2A1238;margin:0 0 6px}.fd-f small{font-weight:500;color:#8a7a90}'
    + '.fd-chips{display:flex;flex-wrap:wrap;gap:6px}.fd-chips button{border:1.5px solid #ecdccf;background:#fffaf5;border-radius:99px;padding:7px 12px;font:inherit;font-size:.88rem;color:#2A1238;cursor:pointer}'
    + '.fd-chips button.on{background:#2A1238;border-color:#2A1238;color:#fff}.fd-tg{display:flex;gap:8px;align-items:center;font-size:.9rem;margin:6px 0 10px;color:#2A1238}'
    + '.fd-n{font-size:1.05rem;margin:10px 2px;color:#2A1238}.fd-r{display:grid;gap:8px}'
    + '.fd-c{display:grid;grid-template-columns:1fr auto;gap:2px 12px;text-decoration:none;color:#2A1238;border:1px solid #efe4da;border-radius:16px;padding:12px 14px;background:#fffaf5}'
    + '.fd-c b{font-family:"Bodoni Moda",serif;font-style:italic;font-size:1.15rem}.fd-c .fd-t{color:#e2337f;font-weight:700;text-align:right}.fd-c span{font-size:.86rem;color:#5b4a63}'
    + '.fd-c em{grid-column:1/-1;font-style:normal;font-size:.74rem;font-weight:700;color:#1f8a5b}.fd-c em.no{color:#a06d00}.fd-0{color:#5b4a63}';
  document.head.appendChild(st);
  ui();
  fetch('destinations.json').then(function(r){ return r.json(); }).then(function(j){ D = j; res(); }).catch(function(){ box.querySelector('.fd-n').textContent = 'Impossible de charger les destinations : recharge la page.'; });
} catch(err){} })();
