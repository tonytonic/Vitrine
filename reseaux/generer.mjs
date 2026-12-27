// Vezoria — générateur des publications de la semaine (Pinterest, Instagram, TikTok).
// Usage : node reseaux/generer.mjs [AAAA-MM-JJ du lundi] [--jours 7] [--sans-video]
// Lit les données de vezoria.fr (destinations.json, pages destinations, carnets, photos) et les captures de l’appli (reseaux/app),
// fabrique les images et vidéos dans reseaux/sortie/<lundi>/ et le planning publications.json (légendes, liens, heures).
// Règles : vezoria.fr sur chaque visuel et dans chaque légende ; pas de musique ; pas de visage, d’hôtel ni de transport ; jamais Booking.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, '..');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const NOVID = args.includes('--sans-video'), NJ = +(opt('--jours') || 7);
const nextMonday = () => { const d = new Date(); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7)); return d.toISOString().slice(0, 10); };
const toMonday = iso => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
const LUNDI = toMonday((args.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a))) || nextMonday());   // une date en milieu de semaine est ramenée au lundi
const OUT = path.join(HERE, 'sortie', LUNDI); fs.mkdirSync(OUT, { recursive: true });
const MO = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const MOS = ['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').trim();
const week = Math.floor(Date.parse(LUNDI + 'T00:00:00Z') / (7 * 864e5));   // rotation sans mémoire : chaque semaine décale les listes

// ── données ──
const D = JSON.parse(fs.readFileSync(path.join(REPO, 'destinations.json'), 'utf8'));
D.forEach(o => { try { const s = fs.readFileSync(path.join(REPO, o.u + '.html'), 'utf8');
  o.itin = [...s.matchAll(/<li><b>[^<]*<\/b> · ([^<]+?) <small>(\d+) nuits?<\/small><\/li>/g)].map(m => [strip(m[1]), +m[2]]);
  o.photo = (s.match(/<div class="ourph">.*?<img src="([^"]+)" alt="([^"]*)"/) || []).slice(1); } catch(e){ o.itin = []; } });
const CARNETS = fs.readdirSync(REPO).filter(f => /^carnet-.+\.html$/.test(f) && f !== 'carnet-de-voyage-partage.html').map(f => { const s = fs.readFileSync(path.join(REPO, f), 'utf8');
  const t = strip((s.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]);
  const ph = [...s.matchAll(/<img[^>]*src="(assets\/img\/carnets\/[^"]+)"[^>]*alt="([^"]+)"/g)].map(m => [m[1], strip(m[2])])
    .filter(([src, alt]) => !/-ps/.test(src) && !/\d{4}$/.test(alt) && !/scène|concert|festival|open air|manson|statue|mémorial|memorial|buste|portrait|king|hôtel|hotel|train|avion|gare|aéroport|bus|ferry/i.test(alt) && fs.existsSync(path.join(REPO, src)));
  return { u: f.slice(0, -5), t, ph: [...new Map(ph.map(p => [p[0].replace(/-s\.webp$/, '.webp'), p])).values()] }; }).filter(c => c.ph.length >= 4 && c.t);
const APP = JSON.parse(fs.readFileSync(path.join(HERE, 'app', 'fonctions.json'), 'utf8'));
const pick = (L, i) => L.length ? L[((i % L.length) + L.length) % L.length] : null;

// ── rendu ──
const br = await chromium.launch(); const page = await br.newPage();
const SCENE = 'file://' + path.join(HERE, 'modeles', 'scene.html');
let THEME = 0;
async function png(spec, file){ spec = { th: THEME, ...spec }; const w = spec.w || 1000, h = spec.h || 1500; await page.setViewportSize({ width: w, height: h });
  await page.goto('about:blank'); await page.goto(SCENE + '#' + encodeURIComponent(JSON.stringify(spec))); await page.waitForFunction(() => document.title === 'ok', null, { timeout: 20000 });
  await page.waitForTimeout(80); await page.screenshot({ path: file, type: file.endsWith('.jpg') ? 'jpeg' : 'png', quality: file.endsWith('.jpg') ? 90 : undefined, omitBackground: !!spec.clip }); return file; }
const rel = src => path.relative(path.join(HERE, 'modeles'), path.join(REPO, src));
// ── montage : 10 transitions et 4 mouvements de caméra qui tournent (seed) ; sans son ──
const TRANS = ['slideleft', 'fade', 'smoothleft', 'slideup', 'circleopen', 'wipeleft', 'smoothup', 'dissolve', 'radial', 'slideright'];
function video(pngs, file, seed = 0){
  const T = 0.4, tr = TRANS[((seed % TRANS.length) + TRANS.length) % TRANS.length], durs = pngs.map((p, i) => (p && p.d) || (i === pngs.length - 1 ? 3.6 : 3.0)), tmp = file + '.parts'; fs.mkdirSync(tmp, { recursive: true });
  const parts = pngs.map((p, i) => { const o = path.join(tmp, i + '.mp4'), fr = Math.round(durs[i] * 30), d = String(durs[i]), img = p.png || p;
    if(p.clip) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.5', '-t', d, '-i', p.clip, '-i', img, '-filter_complex', `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1[b];[b][1:v]overlay=0:0,format=yuv420p`, '-an', '-t', d, '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', o]);
    else { const mv = i === pngs.length - 1 ? 0 : (seed + i) % 4;   // 0 zoom avant, 1 zoom arrière, 2 travelling gauche→droite, 3 travelling vertical
      const z = mv === 0 ? `1+0.06*on/${fr}` : mv === 1 ? `1.06-0.06*on/${fr}` : '1.06', x = mv === 2 ? `(iw-iw/zoom)*on/${fr}` : 'iw/2-(iw/zoom/2)', y = mv === 3 ? `(ih-ih/zoom)*(1-on/${fr})` : 'ih/2-(ih/zoom/2)';
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-loop', '1', '-t', d, '-i', img, '-vf', `scale=1188:2112,zoompan=z='${z}':x='${x}':y='${y}':d=1:s=1080x1920:fps=30,setsar=1,format=yuv420p`, '-t', d, '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', o]); }
    return o; });
  let fc = [], prev = '[0]', acc = durs[0];
  for(let k = 1; k < parts.length; k++){ const out = k < parts.length - 1 ? `[x${k}]` : '[out]'; fc.push(`${prev}[${k}]xfade=transition=${tr}:duration=${T}:offset=${(acc - T).toFixed(3)}${out}`); prev = out; acc += durs[k] - T; }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...parts.flatMap(p => ['-i', p]), '-filter_complex', fc.join(';'), '-map', '[out]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file]);
  fs.rmSync(tmp, { recursive: true, force: true }); return file; }
const rmS = S => S.forEach(p => { try { fs.rmSync(p.png || p); } catch(e){} });
// ── vraies vidéos de ville, libres de droits (Pexels, Pixabay) : clés en secrets GitHub PEXELS_KEY / PIXABAY_KEY ; sans clé → scènes fixes ──
const PEXELS = process.env.PEXELS_KEY, PIXABAY = process.env.PIXABAY_KEY, STOCK_TEST = process.env.STOCK_TEST;
const PEOPLE = /\b(wom[ae]n|m[ae]n|girls?|boys?|people|persons?|couples?|crowds?|portraits?|faces?|selfies?|child(ren)?|kids?|famil(y|ies)|tourists?|brides?|models?|dancers?|lady|guy|hotel|plane|airplane|airport|train|bus|ferry)\b/i;
const STK = path.join(HERE, '.stock'); fs.mkdirSync(STK, { recursive: true });
const deacc = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
async function stock(queries, n, seed){
  if(STOCK_TEST) return fs.readdirSync(STOCK_TEST).filter(f => f.endsWith('.mp4')).slice(0, n).map(f => ({ file: path.join(STOCK_TEST, f), credit: 'Pexels / Test' }));
  if(!PEXELS && !PIXABAY) return [];
  const out = [], seen = new Set();
  for(const q of [...new Set(queries.filter(Boolean).map(deacc))]){ if(out.length >= n) break; const C = [];
    if(PEXELS) try { const j = await (await fetch(`https://api.pexels.com/videos/search?query=${encodeURIComponent(q)}&per_page=20`, { headers: { Authorization: PEXELS } })).json();
      for(const v of j.videos || []){ if(v.duration < 4 || PEOPLE.test(String(v.url).replace(/[-/]/g, ' '))) continue;
        const fl = (v.video_files || []).filter(x => x.file_type === 'video/mp4' && Math.min(x.width, x.height) >= 1080).sort((a, b) => a.width * a.height - b.width * b.height)[0];
        if(fl) C.push({ id: 'px' + v.id, url: fl.link, portrait: v.height > v.width, credit: 'Pexels / ' + ((v.user && v.user.name) || '') }); } } catch(e){ console.log('pexels', q, e.message); }
    if(PIXABAY) try { const j = await (await fetch(`https://pixabay.com/api/videos/?key=${PIXABAY}&q=${encodeURIComponent(q)}&per_page=20&safesearch=true&lang=fr&video_type=film`)).json();
      for(const h of j.hits || []){ if(h.duration < 4 || PEOPLE.test(h.tags || '')) continue; const v = ['large', 'medium'].map(k => h.videos && h.videos[k]).find(x => x && x.url && Math.min(x.width, x.height) >= 1080);
        if(v) C.push({ id: 'pb' + h.id, url: v.url, portrait: v.height > v.width || v.width >= 3000, credit: 'Pixabay / ' + (h.user || '') }); } } catch(e){ console.log('pixabay', q, e.message); }
    C.sort((a, b) => b.portrait - a.portrait);   // le vertical d’abord (moins de recadrage)
    for(let k = 0; k < C.length && out.length < n; k++){ const c = C[(k + seed) % C.length]; if(seen.has(c.id)) continue; seen.add(c.id);
      const file = path.join(STK, c.id + '.mp4');
      try { if(!fs.existsSync(file)){ const r = await fetch(c.url); if(!r.ok) continue; fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); } out.push({ file, credit: c.credit }); } catch(e){} } }
  return out; }
const credits = L => { const m = {}; L.forEach(c => { const [s, a] = c.credit.split(' / '); (m[s] = m[s] || new Set()).add(a); }); return Object.entries(m).map(([s, a]) => s + ' (' + [...a].filter(Boolean).join(', ') + ')').join(', '); };

// ── formats ──
const TAGS = { p: ['voyage', 'idée voyage', 'organiser un voyage'], ig: '#voyage #voyageentreamis #idéesvoyage #organisationvoyage #vezoria', tt: '#voyage #travel #idéesvoyage #vezoria' };
const site = u => 'https://vezoria.fr/' + (u || '');
const POSTS = [];
const fmtBest = o => { const b = [...new Set(o.b)].sort((x, y) => x - y); if(b.length >= 12) return 'toute l’année';
  let st = b.findIndex((m, i) => !b.includes(m === 1 ? 12 : m - 1)); if(st < 0) st = 0; const R = [];   // plages de mois consécutifs (déc.→janv. compris)
  for(let k = 0; k < b.length; k++){ const m = b[(st + k) % b.length], L = R[R.length - 1]; if(L && (L[1] % 12) + 1 === m) L[1] = m; else R.push([m, m]); }
  const t = R.map(([a, z]) => a === z ? MO[a - 1] : (z === (a % 12) + 1 ? MO[a - 1] + ' et ' + MO[z - 1] : 'de ' + MO[a - 1] + ' à ' + MO[z - 1]));
  return t.length > 1 ? t.slice(0, -1).join(', ') + ' et ' + t[t.length - 1] : t[0]; };
async function pinDest(o, m, f){ return png({ kind: 'rows', k: 'OÙ PARTIR EN ' + MO[m - 1].toUpperCase(), h1: esc(o.n) + '<br><em>en ' + MO[m - 1] + '</em>', sub: `Meilleure période : ${fmtBest(o)}`,
  rows: [{ n: 'Météo', d: 'maximales moyennes', t: o.t[m - 1] + ' °C', e: '' }, { n: 'Budget', d: 'sur place, par jour', t: '≈ ' + o.e + ' €', e: '' }, { n: 'Durée', d: 'idéale', t: o.d[0] + '–' + o.d[1] + ' j', e: '' }].concat(o.itin.slice(0, 2).map(([v, n]) => ({ n: v, d: 'itinéraire type', t: n + ' nuit' + (n > 1 ? 's' : ''), e: '' }))),
  more: 'Itinéraire complet, formalités, budget : sur vezoria.fr' }, f); }
async function pinMois(m, f){ const L = D.filter(o => o.b.includes(m)).sort((a, b) => b.t[m - 1] - a.t[m - 1]).slice(0, 5);
  return png({ kind: 'rows', k: 'VOYAGE', h1: 'Où partir<br>en <em>' + MO[m - 1] + ' ?</em>', sub: `${D.filter(o => o.b.includes(m)).length} destinations dans leur meilleure période`,
    rows: L.map(o => ({ n: o.n, d: o.d[0] + ' à ' + o.d[1] + ' jours', t: o.t[m - 1] + ' °C', e: '≈ ' + o.e + ' €/j' })), more: 'Toutes les destinations, météo et budgets' }, f); }
async function pinCarnet(c, p, f){ return png({ kind: 'photo', k: 'NOS CARNETS DE VOYAGE', h1: esc(c.t), hs: 84, src: rel(p[0]), cap: p[1] }, f); }
async function pinApp(a, f){ return png({ kind: 'phone', k: 'L’APPLI VEZORIA', h1: esc(a.titre), hs: 92, sub: a.benefice, img: a.img, pw: 520 }, f); }
const esc = x => String(x).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const V = { w: 1080, h: 1920, hs: 120 }, C = { w: 1080, h: 1350, hs: 104 };
const shuf = (L, s) => L.map((x, i) => [Math.imul(i + 1, 2654435761) ^ Math.imul(s + 7, 40503), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
const paysOf = o => o.n.replace(/\(.*?\)/g, '').split(/&|,|·/)[0].trim();
const qOf = o => [o.itin[0] && o.itin[0][0] + ' ' + paysOf(o), paysOf(o)];
const THL = { plage: '🏖️ plage', ville: '🏙️ city trip', nature: '🌿 nature', randonnee: '🥾 randonnée', gastronomie: '🍽️ gastronomie', culture: '🏛️ culture', fete: '🎉 fête', romantique: '💞 romantique', aventure: '🧭 aventure', detente: '🧘 détente', histoire: '🏰 histoire' };
const chipsOf = (o, m) => [o.t[m - 1] + ' °C', '≈ ' + o.e + ' €/jour', o.d[0] + '–' + o.d[1] + ' jours'];
// Tops qui tournent : chaque semaine un autre classement
const TOPS = [
  { h: 'au soleil', cap: 'les plus chaudes', f: (L, m) => L.sort((a, b) => b.t[m - 1] - a.t[m - 1]) },
  { h: 'petit budget', cap: 'les plus douces pour le budget', f: L => L.sort((a, b) => a.e - b.e) },
  { h: 'pour un week-end', cap: 'parfaites pour 2 à 4 jours', f: L => L.filter(o => o.d[0] <= 3) },
  { h: 'grand voyage', cap: 'pour partir 2 semaines ou plus', f: L => L.filter(o => o.d[1] >= 12) },
  { h: 'nature', cap: 'pour les amoureux de nature', f: L => L.filter(o => o.th.includes('nature') || o.th.includes('randonnee')) },
  { h: 'city trips', cap: 'pour un city trip', f: L => L.filter(o => o.th.includes('ville')) },
  { h: 'plages', cap: 'pour la plage', f: L => L.filter(o => o.th.includes('plage')) },
  { h: 'gourmandes', cap: 'pour bien manger', f: L => L.filter(o => o.th.includes('gastronomie')) },
  { h: 'en amoureux', cap: 'pour un voyage en amoureux', f: L => L.filter(o => o.th.includes('romantique')) },
  { h: 'aventure', cap: 'pour les aventuriers', f: L => L.filter(o => o.th.includes('aventure')) }];
// ── 27/12/2026 · jamais deux fois la même chose à quelques jours : on prend toujours ce qui a été montré il y a le plus longtemps.
//    VU = tout ce qui est déjà passé, dans l’ordre : les semaines précédentes (reseaux/historique, rempli par le workflow), puis cette semaine.
const VU = [], kD = o => 'd:' + o.n, kC = c => 'c:' + c.u, kA = t => 'a:' + t.h, kT = T => 't:' + T.h;
const vieux = (L, k, s) => { const r = new Map(L.map(x => [x, VU.lastIndexOf(k(x))])); return shuf(L, s).sort((a, b) => r.get(a) - r.get(b)); };
const prends = (L, k, s, n = 1) => { const R = vieux(L, k, s).slice(0, n); R.forEach(x => VU.push(k(x))); return R; };
const topOf = (m, seed) => { const LB = D.filter(o => o.b.includes(m) && o.itin.length);
  for(const T of vieux(TOPS, kT, seed)){ const L = T.f(vieux(LB, kD, seed), m).slice(0, 5); if(L.length === 5){ VU.push(kT(T), ...L.map(kD)); return { T, L }; } }
  return { T: TOPS[0], L: TOPS[0].f(LB.slice(), m).slice(0, 5) }; };
// Astuces de voyage (générales, intemporelles), chacune reliée à une fonction de l'appli
const ASTUCES = [
  { h: 'Garde une demi-journée libre', txt: 'Tous les 3 ou 4 jours, prévois <b>une demi-journée sans programme</b> : pour la pluie, la fatigue ou un coup de cœur.', app: 'prog' },
  { h: 'Un pot commun sans tableur', txt: 'Chacun note ce qu’il paie <b>au moment où il paie</b>. À la fin, les comptes sont déjà faits.', app: 'comptes' },
  { h: 'La météo de chaque étape', txt: 'Regarde la météo <b>de toutes les étapes</b>, pas seulement de la première : un road trip peut passer de 30 °C à 15 °C.', app: 'valise' },
  { h: 'Les prises électriques', txt: 'Royaume-Uni, Suisse, États-Unis, Japon… les prises changent d’un pays à l’autre : un <b>adaptateur universel</b> évite les surprises.', app: 'valise' },
  { h: 'Étale le paiement', txt: 'Divise le prix du voyage par le nombre de mois avant le départ : tu sais <b>combien mettre de côté</b> chaque mois.', app: 'ech' },
  { h: 'Une checklist pour le groupe', txt: 'Crème solaire, trousse à pharmacie, chargeurs : une <b>liste partagée</b> évite que tout le monde emporte la même chose.', app: 'check' },
  { h: 'Vérifie ton passeport', txt: 'Certains pays demandent un passeport <b>valable plusieurs mois après le retour</b> : vérifie avant de réserver.', app: 'live' },
  { h: 'Tout hors ligne', txt: 'Billets, adresses, programme : garde-les <b>sur ton téléphone, hors ligne</b>. À l’arrivée, le réseau n’est pas toujours là.', app: 'live' },
  { h: 'Un budget par jour', txt: 'Fixe un <b>budget par jour sur place</b> (repas, visites, transports) : plus facile à suivre qu’un gros total.', app: 'budget' },
  { h: 'Chaque réservation au bon jour', txt: 'Hôtel, train, visite : range chaque réservation <b>au bon jour</b>, avec l’adresse et la référence.', app: 'prog' },
  { h: 'Photo de tes papiers', txt: 'Prends en photo ta pièce d’identité et tes billets : en cas de perte, <b>les démarches vont plus vite</b>.', app: 'live' },
  { h: 'Moins, mais mieux', txt: 'Mieux vaut <b>2 étapes de 3 nuits</b> que 6 étapes d’une nuit : moins de valises à refaire, plus de temps sur place.', app: 'prog' }];
{ const HD = path.join(HERE, 'historique'); let H = []; try { H = fs.readdirSync(HD).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(HD, f), 'utf8'))).filter(h => h.semaine < LUNDI).sort((a, b) => a.semaine < b.semaine ? -1 : 1); } catch(e){}
  for(const h of H) for(const p of h.publications || []){ if(p.reseau === 'pinterest') continue; const t = [p.legende, p.sticker].join(' ');
    D.forEach(o => { if(t.includes(o.n) || p.lien === 'https://vezoria.fr/' + o.u) VU.push(kD(o)); }); CARNETS.forEach(c => { if(p.lien === 'https://vezoria.fr/' + c.u) VU.push(kC(c)); });
    ASTUCES.forEach(a => { if(t.includes(a.h)) VU.push(kA(a)); }); TOPS.forEach(T => { if(t.includes(T.cap) || t.includes('top 5 ' + T.h)) VU.push(kT(T)); }); }
  console.log(`Historique : ${H.map(h => h.semaine).join(', ') || 'aucun'} · ${VU.length} sujets déjà montrés`); }
const appById = id => APP.find(a => a.id === id) || APP[0];

async function vidDest(o, m, f, seed){ const b = f.replace(/\.mp4$/, '');
  const V1 = o.itin[0] && o.itin[0][0], V2 = o.itin[1] && o.itin[1][0], pays = paysOf(o);   // ville + pays d’abord : « Antigua » seul donne Antigua-et-Barbuda
  const cl = await stock([V1 && V1 + ' ' + pays, pays, V2 && V2 + ' ' + pays], 2, seed), c0 = cl[0], c1 = cl[1] || cl[0];
  const S = [{ png: await png({ ...V, clip: !!c0, kind: 'chips', k: 'OÙ PARTIR EN ' + MO[m - 1].toUpperCase(), h1: esc(o.n) + '<br><em>en ' + MO[m - 1] + '</em>', sub: 'Tout pour préparer ce voyage', chips: [...chipsOf(o, m), 'meilleure période'] }, b + '-1.png'), clip: c0 && c0.file },
    await png({ ...V, kind: 'bars', k: 'QUAND PARTIR ?', h1: 'La météo<br><em>mois par mois</em>', t: o.t, best: o.b, note: 'En couleur : la meilleure période' }, b + '-2.png')];
  if(o.itin.length) S.push({ png: await png({ ...V, clip: !!c1, kind: 'itin', k: 'COMBIEN DE JOURS ?', h1: 'L’itinéraire<br><em>type</em>', itin: o.itin.slice(0, 6), note: o.d[0] + ' à ' + o.d[1] + ' jours pour en profiter' }, b + '-3.png'), clip: c1 && c1.file });
  S.push(await png({ ...V, kind: 'phone', k: 'ET ENSUITE ?', h1: 'Prépare-le<br><em>à plusieurs</em>', img: pick(['prog.jpg', 'budget.jpg', 'valise.jpg'], seed), pw: 640 }, b + '-4.png'), await png({ ...V, kind: 'outro' }, b + '-5.png'));
  video(S, f, seed); rmS(S); return { f, credits: cl.length ? credits(cl) : '' }; }
async function vidApp(A, f, seed){ const b = f.replace(/\.mp4$/, ''), S = [];
  for(const [i, a] of A.entries()) S.push(await png({ ...V, kind: 'phone', k: 'L’APPLI VEZORIA', h1: esc(a.titre), hs: 96, sub: a.benefice, img: a.img, pw: 600 }, `${b}-${i}.png`));
  S.push(await png({ ...V, kind: 'outro' }, b + '-z.png')); video(S, f, seed); rmS(S); return f; }
async function vidTop(m, f, seed){ const b = f.replace(/\.mp4$/, ''), { T, L } = topOf(m, seed), CL = [];
  const S = [{ png: await png({ ...V, kind: 'chips', k: 'EN ' + MO[m - 1].toUpperCase(), h1: 'Top 5<br><em>' + T.h + '</em>', sub: 'Du n°5 au n°1, dans leur meilleure période 👇', chips: L.map(o => o.n).reverse() }, b + '-0.png'), d: 3.2 }];
  for(const [i, o] of [...L].reverse().entries()){ const c = (await stock(qOf(o), 1, seed + i))[0]; if(c) CL.push(c);
    S.push({ png: await png({ ...V, clip: !!c, kind: 'count', k: 'TOP 5 · ' + T.h.toUpperCase(), num: 5 - i, h1: esc(o.n), chips: chipsOf(o, m) }, `${b}-${i + 1}.png`), clip: c && c.file, d: 2.6 }); }
  S.push(await png({ ...V, kind: 'outro', sub: 'Les itinéraires, la météo et les budgets des 175 destinations, gratuits.' }, b + '-z.png'));
  video(S, f, seed); rmS(S); return { f, T, L, credits: CL.length ? credits(CL) : '' }; }
async function vidDuel(A, B, m, f, seed){ const b = f.replace(/\.mp4$/, ''), side = o => ({ n: o.n, ph: o.photo && o.photo[0] ? rel(o.photo[0]) : '', st: [[o.t[m - 1] + ' °C', 'en ' + MO[m - 1]], ['≈ ' + o.e + ' €', 'par jour sur place'], [o.d[0] + '–' + o.d[1] + ' j', 'pour en profiter']] });
  const ca = (await stock(qOf(A), 1, seed))[0], cb = (await stock(qOf(B), 1, seed + 1))[0], CL = [ca, cb].filter(Boolean);
  const S = [{ png: await png({ ...V, kind: 'duel', k: 'EN ' + MO[m - 1].toUpperCase(), h1: 'Plutôt <em>laquelle</em> ?', sides: [side(A), side(B)], note: 'Regarde bien, on compare 👇' }, b + '-0.png'), d: 3.6 },
    { png: await png({ ...V, clip: !!ca, kind: 'chips', k: 'OPTION 1', h1: esc(A.n), sub: A.itin.slice(0, 3).map(([v]) => v).join(' · '), chips: chipsOf(A, m) }, b + '-1.png'), clip: ca && ca.file },
    { png: await png({ ...V, clip: !!cb, kind: 'chips', k: 'OPTION 2', h1: esc(B.n), sub: B.itin.slice(0, 3).map(([v]) => v).join(' · '), chips: chipsOf(B, m) }, b + '-2.png'), clip: cb && cb.file },
    { png: await png({ ...V, kind: 'duel', k: 'À TOI DE CHOISIR', h1: 'Et toi, <em>tu pars où</em> ?', sides: [side(A), side(B)], note: 'Ton choix en commentaire 💬' }, b + '-3.png'), d: 3.4 },
    await png({ ...V, kind: 'outro' }, b + '-z.png')];
  video(S, f, seed); rmS(S); return { f, credits: CL.length ? credits(CL) : '' }; }
async function vidDevine(o, m, f, seed){ const b = f.replace(/\.mp4$/, ''), last = o.itin[o.itin.length - 1][0], amb = o.th.map(t => THL[t]).filter(Boolean).slice(0, 3);
  const c = (await stock(qOf(o), 1, seed))[0];
  const S = [];
  S.push({ png: await png({ ...V, kind: 'clue', k: 'DEVINE LA DESTINATION · 1/3', h1: 'L’ambiance', big: amb.join(' · ') || '🌍', lab: 'Meilleure période : ' + fmtBest(o), note: '3 indices, à toi de trouver 🤔' }, b + '-1.png'), d: 3.4 },
    { png: await png({ ...V, kind: 'clue', k: 'DEVINE LA DESTINATION · 2/3', h1: 'Le climat et le budget', big: o.t[m - 1] + ' °C · ≈ ' + o.e + ' €', lab: 'en ' + MO[m - 1] + ', par jour sur place', note: 'Toujours pas ? 👀' }, b + '-2.png'), d: 3.2 },
    { png: await png({ ...V, kind: 'clue', k: 'DEVINE LA DESTINATION · 3/3', h1: 'Une des étapes', big: last, lab: o.d[0] + ' à ' + o.d[1] + ' jours conseillés', note: 'Dernière chance… 3, 2, 1' }, b + '-3.png'), d: 3.2 },
    { png: await png({ ...V, clip: !!c, kind: 'chips', k: 'C’ÉTAIT…', h1: esc(o.n) + ' !', sub: 'Tu avais trouvé ? Dis-le en commentaire', chips: chipsOf(o, m) }, b + '-4.png'), clip: c && c.file, d: 3.4 },
    await png({ ...V, kind: 'outro' }, b + '-z.png'));
  video(S, f, seed); rmS(S); return { f, credits: c ? credits([c]) : '' }; }
async function vidCarnet(c, f, seed){ const b = f.replace(/\.mp4$/, ''), P = shuf(c.ph, seed).slice(0, 5), S = [];
  for(const [i, p] of P.entries()) S.push({ png: await png({ ...V, kind: 'photofull', k: i ? (i + 1) + ' / ' + P.length : 'NOS CARNETS DE VOYAGE', h1: i ? '' : esc(c.t), src: rel(p[0]), cap: p[1] }, `${b}-${i}.png`), d: i ? 2.6 : 3.4 });
  S.push(await png({ ...V, kind: 'outro', sub: 'Tout le carnet, nos adresses et nos conseils sur vezoria.fr' }, b + '-z.png'));
  video(S, f, seed); rmS(S); return f; }
async function vidAstuce(seed, f){ const b = f.replace(/\.mp4$/, ''), T = prends(ASTUCES, kA, seed, 3), S = [];
  S.push({ png: await png({ ...V, kind: 'chips', k: 'ASTUCES VOYAGE', h1: '3 astuces<br><em>pour voyager à plusieurs</em>', sub: 'À garder pour ton prochain départ 📌', chips: T.map(t => t.h) }, b + '-0.png'), d: 3 });
  for(const [i, t] of T.entries()) S.push({ png: await png({ ...V, kind: 'tip', k: 'ASTUCE ' + (i + 1) + ' / 3', h1: esc(t.h), txt: t.txt }, `${b}-${i + 1}.png`), d: 4.4 });
  const a = appById(T[0].app); S.push(await png({ ...V, kind: 'phone', k: 'ET DANS VEZORIA', h1: esc(a.titre), hs: 96, sub: a.benefice, img: a.img, pw: 600 }, b + '-a.png'));
  S.push(await png({ ...V, kind: 'outro' }, b + '-z.png')); video(S, f, seed); rmS(S); return { f, T, a }; }
async function pinAstuce(t, f){ return png({ kind: 'tip', k: 'ASTUCE VOYAGE', h1: esc(t.h), hs: 96, txt: t.txt, note: 'Et l’appli qui le fait pour toi : vezoria.fr' }, f); }
async function carMois(m, b){ const L = D.filter(o => o.b.includes(m)).sort((a, x) => x.t[m - 1] - a.t[m - 1]).slice(0, 5), F = [];
  F.push(await png({ ...C, kind: 'rows', k: 'VOYAGE', hs: 92, rb: 34, h1: 'Où partir<br>en <em>' + MO[m - 1] + ' ?</em>', sub: '5 idées dans leur meilleure période', rows: L.map(o => ({ n: o.n, d: o.d[0] + ' à ' + o.d[1] + ' jours', t: o.t[m - 1] + ' °C', e: '' })), more: 'Glisse pour le détail 👉' }, b + '-0.jpg'));
  for(const [i, o] of L.entries()) F.push(await png({ ...C, kind: 'stat', k: (i + 1) + ' / 5', h1: esc(o.n), stats: [[o.t[m - 1] + ' °C', 'en ' + MO[m - 1]], ['≈ ' + o.e + ' €', 'par jour sur place'], [o.d[0] + '–' + o.d[1] + ' j', 'pour en profiter']] }, `${b}-${i + 1}.jpg`));
  F.push(await png({ ...C, kind: 'outro', sub: 'Les 175 destinations, et l’appli pour préparer le voyage à plusieurs.' }, b + '-9.jpg')); return F; }
async function carCarnet(c, b, seed = 0){ const F = [], P = shuf(c.ph, seed).slice(0, 4);
  F.push(await png({ ...C, kind: 'photo', k: 'NOS CARNETS DE VOYAGE', h1: esc(c.t), hs: 78, src: rel(P[0][0]), cap: P[0][1] }, b + '-0.jpg'));
  for(const [i, p] of P.slice(1).entries()) F.push(await png({ ...C, kind: 'photo', k: (i + 2) + ' / ' + P.length, h1: '', src: rel(p[0]), cap: p[1] }, `${b}-${i + 1}.jpg`));
  F.push(await png({ ...C, kind: 'outro', sub: 'Tout le carnet, nos adresses et nos conseils sur vezoria.fr' }, b + '-9.jpg')); return F; }
async function carAstuces(seed, b){ const T = prends(ASTUCES, kA, seed, 4), F = [];
  F.push(await png({ ...C, kind: 'rows', k: 'ASTUCES VOYAGE', hs: 92, rb: 44, h1: '4 astuces<br><em>avant de partir</em>', rows: T.map((t, i) => ({ n: t.h, d: 'astuce ' + (i + 1), t: '', e: '' })), more: 'Glisse 👉 et enregistre pour plus tard 📌' }, b + '-0.jpg'));
  for(const [i, t] of T.entries()) F.push(await png({ ...C, kind: 'tip', k: (i + 1) + ' / 4', h1: esc(t.h), hs: 88, txt: t.txt }, `${b}-${i + 1}.jpg`));
  F.push(await png({ ...C, kind: 'outro' }, b + '-9.jpg')); return { F, T }; }
const pickN = (L, s, n, not) => shuf(L.filter(x => !(not || []).includes(x)), s).slice(0, n);

// ── accroches qui tournent ──
const HOOK = {
  vdest: [o => `${o.n} en ${MO[mTg - 1]} ✈️`, o => `Et si tu partais en ${o.n} ? ☀️`, o => `On t’a préparé ${o.n} 🗺️`, o => `${o.n}, c’est le bon moment 👌`],
  vtop: [r => `Top 5 des destinations ${r.T.cap} en ${MO[mTg - 1]} 🏆`, r => `Où partir en ${MO[mTg - 1]} ? Notre top 5 ${r.T.h} 👇`],
  vduel: [(A, B) => `${A.n} ou ${B.n} ? 🤔`, (A, B) => `Match du jour : ${A.n} vs ${B.n} ⚔️`, (A, B) => `Tu choisis quoi : ${A.n} ou ${B.n} ?`],
  vdevine: [o => `Devine la destination en 3 indices 🕵️`, o => `3 indices, une destination. Tu trouves ? 🤔`],
  vastuce: [() => `3 astuces pour voyager à plusieurs sans prise de tête 📌`, () => `Enregistre ces astuces pour ton prochain voyage 📌`],
  vcarnet: [c => `${c.t} 📸`, c => `Quelques souvenirs de « ${c.t} » 📸`] };
let mTg = 1;

// ── planning de la semaine ──
const H = { p: ['09:00', '14:00', '20:30'], ig: '08:00', tt: '19:30', story: '11:00' };
// Reels / TikTok : cycle de 14 formats (2 semaines), décalé entre Instagram et TikTok
const KINDS = ['vdest', 'vtop', 'cmois', 'vduel', 'vapp', 'vcarnet', 'vdevine', 'vdest', 'vastuce', 'ccarnet', 'vtop', 'vduel', 'castuce', 'vdevine'];
const STORIES = ['dest', 'sondage', 'devine', 'carnet', 'mois', 'appli', 'astuce'];
for(let j = 0; j < NJ; j++){
  const day = addDays(LUNDI, j), g = week * 7 + j, mNow = +day.slice(5, 7), mT = ((mNow + 1) % 12) + 1, mNext = (mNow % 12) + 1;   // on parle des voyages dans ~2 mois
  mTg = mT;
  const LD = D.filter(o => o.b.includes(mT) && o.itin.length), dP = pick(LD, g), c1 = pick(CARNETS, g), a1 = pick(APP, g), ph = pick(c1.ph, week);
  const dir = path.join(OUT, day); fs.mkdirSync(dir, { recursive: true });
  THEME = g;   // couleur du jour (6 ambiances qui tournent)
  // Pinterest : 3 épingles, 3 pages différentes
  POSTS.push({ date: day, heure: H.p[0], reseau: 'pinterest', type: 'epingle', fichiers: [await pinDest(dP, mT, path.join(dir, 'pin-1.jpg'))], lien: site(dP.u), tableau: 'Où partir ? Idées de voyage',
    titre: `${dP.n} en ${MO[mT - 1]} : météo, budget, itinéraire`, description: `Partir en ${dP.n} en ${MO[mT - 1]} ? ${dP.t[mT - 1]} °C, environ ${dP.e} € par jour sur place, ${dP.d[0]} à ${dP.d[1]} jours conseillés. Meilleure période : ${fmtBest(dP)}. Itinéraire type, formalités et budget sur vezoria.fr — guides de voyage gratuits, sans pub.` });
  const tP = pick(ASTUCES, g * 2 + 1), aP = appById(tP.app);
  const second = j % 4 === 0 ? { f: await pinMois(mNext, path.join(dir, 'pin-2.jpg')), lien: site('ou-partir-en-' + MOS[mNext - 1]), titre: `Où partir en ${MO[mNext - 1]} ? Les destinations au bon moment`, description: `Les destinations dans leur meilleure période en ${MO[mNext - 1]} : météo, budget par jour et durée idéale. Toutes les idées sur vezoria.fr, gratuit et sans pub.`, tableau: 'Où partir ? Idées de voyage' }
    : j % 4 === 2 ? { f: await pinAstuce(tP, path.join(dir, 'pin-2.jpg')), lien: aP.lien, titre: `Astuce voyage : ${tP.h}`, description: `${strip(tP.txt)} D’autres astuces et l’appli gratuite pour préparer un voyage à plusieurs sur vezoria.fr.`, tableau: 'Checklist valise & astuces voyage' }
    : { f: await pinCarnet(c1, ph, path.join(dir, 'pin-2.jpg')), lien: site(c1.u), titre: c1.t, description: `${ph[1]}. Notre carnet de voyage « ${c1.t} » : nos photos, nos adresses et nos conseils, sur vezoria.fr.`, tableau: 'Carnet de voyage & souvenirs' };
  POSTS.push({ date: day, heure: H.p[1], reseau: 'pinterest', type: 'epingle', fichiers: [second.f], lien: second.lien, tableau: second.tableau, titre: second.titre, description: second.description });
  POSTS.push({ date: day, heure: H.p[2], reseau: 'pinterest', type: 'epingle', fichiers: [await pinApp(a1, path.join(dir, 'pin-3.jpg'))], lien: a1.lien, tableau: (a1.id === 'valise' || a1.id === 'check') ? 'Checklist valise & astuces voyage' : 'Carnet de voyage et organisation',
    titre: `${a1.titre} — l’appli de voyage Vezoria`, description: `${a1.benefice} Vezoria, l’appli gratuite et sans pub pour préparer un voyage à plusieurs : programme, budget partagé, réservations, valise, souvenirs. Android, iPhone et ordinateur : vezoria.fr` });

  // Story Instagram avec sticker lien (publiée « par notification » : Instagram n'accepte pas les liens de story en automatique) — 7 modèles qui tournent
  THEME = g + 2;
  const st = STORIES[(j + week) % STORIES.length], sf = path.join(dir, 'story.jpg'); let sp, sl, sticker = '';
  if(st === 'sondage'){ const [A, B] = prends(LD, kD, g + 11, 2); sl = site('ou-partir-en-' + MOS[mT - 1]); sticker = `Sticker « Sondage » : ${A.n} / ${B.n}`;
    sp = { k: 'PLUTÔT… EN ' + MO[mT - 1].toUpperCase(), h1: esc(A.n) + '<br><em>ou</em> ' + esc(B.n) + ' ?', sub: `${A.t[mT - 1]} °C · ≈ ${A.e} €/j   vs   ${B.t[mT - 1]} °C · ≈ ${B.e} €/j`, poll: [A.n, B.n], tap: 'Vote, puis les guides 👇', photo: A.photo && A.photo[0] ? rel(A.photo[0]) : undefined }; }
  else if(st === 'devine'){ const [o] = prends(LD, kD, g + 13); sl = site(o.u);
    sp = { k: 'DEVINE LA DESTINATION', h1: `<em>${o.t[mT - 1]} °C</em> en ${MO[mT - 1]}…`, sub: `≈ ${o.e} €/jour · ${o.d[0]}–${o.d[1]} jours · une étape : ${o.itin[o.itin.length - 1][0]}`, chips: o.th.map(t => THL[t]).filter(Boolean).slice(0, 3), tap: 'La réponse est derrière le lien 👇' }; }
  else if(st === 'carnet'){ const [c] = prends(CARNETS, kC, g + 3), p = pick(c.ph, g); sl = site(c.u);
    sp = { k: 'NOS CARNETS DE VOYAGE', h1: esc(c.t), sub: p[1], photo: rel(p[0]), tap: 'Tout le carnet 👇' }; }
  else if(st === 'mois'){ const L = pickN(LD, g, 4); sl = site('ou-partir-en-' + MOS[mT - 1]);
    sp = { k: 'VOYAGE', h1: 'Où partir<br>en <em>' + MO[mT - 1] + '</em> ?', sub: `${D.filter(o => o.b.includes(mT)).length} destinations dans leur meilleure période`, chips: L.map(o => o.n), tap: 'Toutes les idées du mois 👇' }; }
  else if(st === 'appli'){ const a = pick(APP, g + 4); sl = a.lien;
    sp = { k: 'L’APPLI VEZORIA', h1: esc(a.titre), sub: a.benefice, photo: '../app/' + a.img, tap: 'Essaie-la, c’est gratuit 👇' }; }
  else if(st === 'astuce'){ const t = pick(ASTUCES, g * 5 + 2), a = appById(t.app); sl = a.lien;
    sp = { k: 'ASTUCE VOYAGE', h1: esc(t.h), sub: strip(t.txt), tap: 'Et l’appli qui le fait pour toi 👇' }; }
  else { sl = site(dP.u);
    sp = { k: 'OÙ PARTIR EN ' + MO[mT - 1].toUpperCase(), h1: esc(dP.n) + '<br><em>en ' + MO[mT - 1] + '</em>', sub: `${dP.t[mT - 1]} °C · ≈ ${dP.e} €/jour · ${dP.d[0]}–${dP.d[1]} jours`, chips: dP.itin.slice(0, 4).map(([v]) => v), tap: 'L’itinéraire complet 👇', photo: dP.photo && dP.photo[0] ? rel(dP.photo[0]) : undefined }; }
  POSTS.push({ date: day, heure: H.story, reseau: 'instagram', type: 'story', format: st, lien: sl, sticker, fichiers: [await png({ ...V, kind: 'story', ...sp }, sf)], legende: sl });

  // TikTok : 1 publication. Instagram : la même vidéo que TikTok ce jour-là, avec ses hashtags ; si TikTok a un carrousel, Instagram a sa propre publication.
  let videoJour = null;
  for(const [net, off] of [['tiktok', 5], ['instagram', 0]]){
    if(net === 'instagram' && videoJour){ POSTS.push({ ...videoJour, heure: H.ig, reseau: 'instagram', legende: videoJour.legende.replace(TAGS.tt, TAGS.ig) }); continue; }
    const kt = KINDS[(g + 5) % KINDS.length], k = net === 'tiktok' ? kt : ({ cmois: 'vastuce', castuce: 'vcarnet', ccarnet: 'vapp' }[kt] || KINDS[g % KINDS.length]), b = path.join(dir, net), seed = g * 3 + off;
    THEME = g + off + 1;
    let fichiers, cap, lien = site('');
    if(k[0] === 'v' && NOVID) continue;
    const H0 = L => pick(L, seed);
    if(k === 'vdest'){ const [o] = prends(LD, kD, seed + 3), r = await vidDest(o, mT, b + '.mp4', seed); fichiers = [r.f]; lien = site(o.u);
      cap = `${H0(HOOK.vdest)(o)} ${o.t[mT - 1]} °C, ≈ ${o.e} €/jour sur place, ${o.d[0]}–${o.d[1]} jours. Meilleure période : ${fmtBest(o)}.\nL’itinéraire type et tout le guide sur vezoria.fr (lien en bio), puis prépare-le à plusieurs dans l’appli Vezoria — gratuite, sans pub, sur Android, iPhone et ordinateur.` + (r.credits ? `\nImages vidéo : ${r.credits}, libres de droits.` : ''); }
    else if(k === 'vtop'){ const r = await vidTop(mT, b + '.mp4', seed); fichiers = [r.f]; lien = site('ou-partir-en-' + MOS[mT - 1]);
      cap = `${H0(HOOK.vtop)(r)}\n${r.L.map((o, i) => `${i + 1}. ${o.n} — ${o.t[mT - 1]} °C, ≈ ${o.e} €/j`).join('\n')}\nTon préféré ? 👇 Météo, budgets et itinéraires sur vezoria.fr (lien en bio).` + (r.credits ? `\nImages vidéo : ${r.credits}, libres de droits.` : ''); }
    else if(k === 'vduel'){ const [A, B] = prends(LD, kD, seed + 17, 2), r = await vidDuel(A, B, mT, b + '.mp4', seed); fichiers = [r.f]; lien = site('ou-partir-en-' + MOS[mT - 1]);
      cap = `${H0(HOOK.vduel)(A, B)} En ${MO[mT - 1]} :\n• ${A.n} : ${A.t[mT - 1]} °C, ≈ ${A.e} €/jour, ${A.d[0]}–${A.d[1]} jours\n• ${B.n} : ${B.t[mT - 1]} °C, ≈ ${B.e} €/jour, ${B.d[0]}–${B.d[1]} jours\nDis-nous en commentaire 💬 Les 2 guides complets sur vezoria.fr (lien en bio).` + (r.credits ? `\nImages vidéo : ${r.credits}, libres de droits.` : ''); }
    else if(k === 'vdevine'){ const [o] = prends(LD, kD, seed + 23), r = await vidDevine(o, mT, b + '.mp4', seed); fichiers = [r.f]; lien = site(o.u);
      cap = `${H0(HOOK.vdevine)(o)} Réponse à la fin de la vidéo… pas de triche 😄\nC’était ${o.n} : l’itinéraire type, la météo et le budget sur vezoria.fr (lien en bio).` + (r.credits ? `\nImages vidéo : ${r.credits}, libres de droits.` : ''); }
    else if(k === 'vcarnet'){ const [c] = prends(CARNETS, kC, seed + 7); fichiers = [await vidCarnet(c, b + '.mp4', seed)]; lien = site(c.u);
      cap = `${H0(HOOK.vcarnet)(c)} Nos photos, sans filtre. Le carnet complet, nos adresses et nos conseils sur vezoria.fr (lien en bio).\nOn a préparé ce voyage avec Vezoria, notre appli de voyage gratuite et sans pub.`; }
    else if(k === 'vastuce'){ const r = await vidAstuce(seed, b + '.mp4'); fichiers = [r.f]; lien = r.a.lien;
      cap = `${H0(HOOK.vastuce)()}\n${r.T.map((t, i) => `${i + 1}. ${t.h}`).join('\n')}\nEt Vezoria, l’appli gratuite et sans pub qui s’occupe du reste : vezoria.fr (lien en bio).`; }
    else if(k === 'vapp'){ const A = [0, 1, 2].map(i => pick(APP, g + i * 2 + off)); fichiers = [await vidApp([...new Map(A.map(a => [a.id, a])).values()], b + '.mp4', seed)];
      cap = `Préparer un voyage à plusieurs sans 40 messages 🙌 ${A.map(a => a.titre).join(' · ')}.\nVezoria, l’appli de voyage gratuite et sans pub : Android, iPhone et ordinateur → vezoria.fr (lien en bio)`; }
    else if(k === 'cmois'){ fichiers = await carMois(mT, b); lien = site('ou-partir-en-' + MOS[mT - 1]);
      cap = `Où partir en ${MO[mT - 1]} ? 5 destinations dans leur meilleure période ☀️ Glisse pour la météo, le budget et la durée 👉\nLes ${D.filter(o => o.b.includes(mT)).length} destinations du mois sur vezoria.fr (lien en bio).`; }
    else if(k === 'castuce'){ const r = await carAstuces(seed, b); fichiers = r.F; lien = site('');
      cap = `4 astuces avant de partir 📌 ${r.T.map(t => t.h).join(' · ')}.\nGlisse 👉 et enregistre pour ton prochain voyage. L’appli gratuite pour tout préparer à plusieurs : vezoria.fr (lien en bio).`; }
    else { const [c] = prends(CARNETS, kC, seed + 5); fichiers = await carCarnet(c, b, seed); lien = site(c.u);
      cap = `${c.t} 📸 Nos photos, sans filtre. Le carnet complet, nos adresses et nos conseils sur vezoria.fr (lien en bio).\nOn a préparé ce voyage à deux avec Vezoria, notre appli de voyage gratuite et sans pub.`; }
    POSTS.push({ date: day, heure: H[net === 'instagram' ? 'ig' : 'tt'], reseau: net, type: k[0] === 'v' ? 'video' : 'carrousel', format: k, fichiers, lien, legende: cap + '\n\n' + (net === 'instagram' ? TAGS.ig : TAGS.tt) });
    if(net === 'tiktok' && k[0] === 'v') videoJour = POSTS[POSTS.length - 1];
  }
  { const P = POSTS.filter(p => p.date === day && p.type !== 'story'), F = r => (P.find(p => p.reseau === r) || {}).format; console.log('✓', day, 'story', st, '· tiktok', F('tiktok'), '· instagram', F('instagram')); }
}

await br.close();
POSTS.forEach(p => p.fichiers = p.fichiers.map(f => path.relative(OUT, f)));
fs.writeFileSync(path.join(OUT, 'publications.json'), JSON.stringify({ semaine: LUNDI, fuseau: 'Europe/Paris', publications: POSTS }, null, 1));

// ── semaine.md : le texte de la Release GitHub (un bloc à copier par publication) ──
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'], RN = { pinterest: 'Pinterest', instagram: 'Instagram', tiktok: 'TikTok' };
const bloc = t => '```text\n' + String(t).replace(/`{3,}/g, '´´´') + '\n```\n';
let md = `Semaine du ${LUNDI} — ${POSTS.length} publications.\nTout en bas : « semaine-complete-….zip » contient toute la semaine (images, vidéos et textes.txt), ou le .zip d’un seul jour. Ouvre-le dans Fichiers, enregistre les images/vidéos dans Photos, puis copie les textes ici (bouton copier de chaque bloc).\n`;
for(const day of [...new Set(POSTS.map(p => p.date))]){
  const d = new Date(day + 'T12:00:00Z'); md += `\n## ${JOURS[d.getUTCDay()]} ${day.slice(8)}/${day.slice(5, 7)} — fichier ${day}.zip\n`;
  for(const p of POSTS.filter(x => x.date === day).sort((a, b) => a.heure.localeCompare(b.heure))){
    md += `\n### ${p.heure} · ${RN[p.reseau]} · ${p.type} · ${p.fichiers.map(f => path.basename(f)).join(', ')}\n`;
    if(p.type === 'story') md += (p.sticker ? p.sticker + '\n\n' : '') + `Story : ajoute le sticker « Lien » avec ce lien :\n${bloc(p.lien)}`;
    else if(p.reseau === 'pinterest') md += `Tableau : ${p.tableau}\n\nTitre :\n${bloc(p.titre)}Description :\n${bloc(p.description)}Lien :\n${bloc(p.lien)}`;
    else md += bloc(p.legende) + `Lien à mettre en bio : ${p.lien}\n`;
  }
}
fs.writeFileSync(path.join(OUT, 'semaine.md'), md);
// ── textes.txt : tous les textes de la semaine en texte brut (lisible sur iPhone, dans le zip complet) ──
let tx = `VEZORIA — publications de la semaine du ${LUNDI} (${POSTS.length})\nLes fichiers sont dans le dossier du jour (ex. ${POSTS[0] ? POSTS[0].date : LUNDI}/pin-1.jpg).\n`;
for(const day of [...new Set(POSTS.map(p => p.date))]){
  const d = new Date(day + 'T12:00:00Z'); tx += `\n\n==================== ${JOURS[d.getUTCDay()].toUpperCase()} ${day.slice(8)}/${day.slice(5, 7)} — dossier ${day} ====================\n`;
  for(const p of POSTS.filter(x => x.date === day).sort((a, b) => a.heure.localeCompare(b.heure))){
    tx += `\n--- ${p.heure} · ${RN[p.reseau]} · ${p.type} · ${p.fichiers.map(f => path.basename(f)).join(', ')}\n`;
    if(p.type === 'story') tx += (p.sticker ? p.sticker + '\n' : '') + `Story : ajoute le sticker « Lien » avec ${p.lien}\n`;
    else if(p.reseau === 'pinterest') tx += `Tableau : ${p.tableau}\nTitre : ${p.titre}\nDescription : ${p.description}\nLien : ${p.lien}\n`;
    else tx += `${p.legende}\n(Lien à mettre en bio : ${p.lien})\n`;
  }
}
fs.writeFileSync(path.join(OUT, 'textes.txt'), tx);
console.log(`${POSTS.length} publications → ${path.relative(REPO, OUT)}/publications.json`);
