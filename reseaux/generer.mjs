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
    .filter(([src, alt]) => !/-ps/.test(src) && !/\d{4}$/.test(alt) && !/scène|concert|festival|open air|manson|hôtel|hotel|train|avion|gare|aéroport|bus|ferry/i.test(alt) && fs.existsSync(path.join(REPO, src)));
  return { u: f.slice(0, -5), t, ph: [...new Map(ph.map(p => [p[0].replace(/-s\.webp$/, '.webp'), p])).values()] }; }).filter(c => c.ph.length >= 4 && c.t);
const APP = JSON.parse(fs.readFileSync(path.join(HERE, 'app', 'fonctions.json'), 'utf8'));
const pick = (L, i) => L.length ? L[((i % L.length) + L.length) % L.length] : null;

// ── rendu ──
const br = await chromium.launch(); const page = await br.newPage();
const SCENE = 'file://' + path.join(HERE, 'modeles', 'scene.html');
async function png(spec, file){ const w = spec.w || 1000, h = spec.h || 1500; await page.setViewportSize({ width: w, height: h });
  await page.goto('about:blank'); await page.goto(SCENE + '#' + encodeURIComponent(JSON.stringify(spec))); await page.waitForFunction(() => document.title === 'ok', null, { timeout: 20000 });
  await page.waitForTimeout(80); await page.screenshot({ path: file, type: file.endsWith('.jpg') ? 'jpeg' : 'png', quality: file.endsWith('.jpg') ? 90 : undefined, omitBackground: !!spec.clip }); return file; }
const rel = src => path.relative(path.join(HERE, 'modeles'), path.join(REPO, src));
function video(pngs, file){   // chaque scène : léger zoom ; enchaînement en glissé ; 3 s par scène, 3,6 s pour la fin ; sans son
  const T = 0.35, durs = pngs.map((_, i) => i === pngs.length - 1 ? 3.6 : 3.0), tmp = file + '.parts'; fs.mkdirSync(tmp, { recursive: true });
  const parts = pngs.map((p, i) => { const o = path.join(tmp, i + '.mp4'), fr = Math.round(durs[i] * 30), d = String(durs[i]);
    if(p.clip) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0.5', '-t', d, '-i', p.clip, '-i', p.png, '-filter_complex', `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,setsar=1[b];[b][1:v]overlay=0:0,format=yuv420p`, '-an', '-t', d, '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', o]);
    else execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-loop', '1', '-t', d, '-i', p.png || p, '-vf', `scale=1188:2112,zoompan=z='1+0.05*on/${fr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,setsar=1,format=yuv420p`, '-t', d, '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', o]);
    return o; });
  let fc = [], prev = '[0]', acc = durs[0];
  for(let k = 1; k < parts.length; k++){ const out = k < parts.length - 1 ? `[x${k}]` : '[out]'; fc.push(`${prev}[${k}]xfade=transition=slideleft:duration=${T}:offset=${(acc - T).toFixed(3)}${out}`); prev = out; acc += durs[k] - T; }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...parts.flatMap(p => ['-i', p]), '-filter_complex', fc.join(';'), '-map', '[out]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file]);
  fs.rmSync(tmp, { recursive: true, force: true }); return file; }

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
async function vidDest(o, m, f, seed){ const b = f.replace(/\.mp4$/, ''), pays = o.n.replace(/\(.*?\)/g, '').split(/&|,|·/)[0].trim();
  const V1 = o.itin[0] && o.itin[0][0], V2 = o.itin[1] && o.itin[1][0];   // ville + pays d’abord : « Antigua » seul donne Antigua-et-Barbuda
  const cl = await stock([V1 && V1 + ' ' + pays, pays, V2 && V2 + ' ' + pays], 2, seed), c0 = cl[0], c1 = cl[1] || cl[0];
  const S = [{ png: await png({ ...V, clip: !!c0, kind: 'chips', k: 'OÙ PARTIR EN ' + MO[m - 1].toUpperCase(), h1: esc(o.n) + '<br><em>en ' + MO[m - 1] + '</em>', sub: 'Tout pour préparer ce voyage', chips: [o.t[m - 1] + ' °C', '≈ ' + o.e + ' €/jour', o.d[0] + '–' + o.d[1] + ' jours', 'meilleure période'] }, b + '-1.png'), clip: c0 && c0.file },
    await png({ ...V, kind: 'bars', k: 'QUAND PARTIR ?', h1: 'La météo<br><em>mois par mois</em>', t: o.t, best: o.b, note: 'En couleur : la meilleure période' }, b + '-2.png')];
  if(o.itin.length) S.push({ png: await png({ ...V, clip: !!c1, kind: 'itin', k: 'COMBIEN DE JOURS ?', h1: 'L’itinéraire<br><em>type</em>', itin: o.itin.slice(0, 6), note: o.d[0] + ' à ' + o.d[1] + ' jours pour en profiter' }, b + '-3.png'), clip: c1 && c1.file });
  S.push(await png({ ...V, kind: 'phone', k: 'ET ENSUITE ?', h1: 'Prépare-le<br><em>à plusieurs</em>', img: 'prog.jpg', pw: 640 }, b + '-4.png'), await png({ ...V, kind: 'outro' }, b + '-5.png'));
  video(S, f); S.forEach(p => fs.rmSync(p.png || p)); return { f, credits: cl.length ? credits(cl) : '' }; }
async function vidApp(A, f){ const b = f.replace(/\.mp4$/, ''), S = [];
  for(const [i, a] of A.entries()) S.push(await png({ ...V, kind: 'phone', k: 'L’APPLI VEZORIA', h1: esc(a.titre), hs: 96, sub: a.benefice, img: a.img, pw: 600 }, `${b}-${i}.png`));
  S.push(await png({ ...V, kind: 'outro' }, b + '-z.png')); video(S, f); S.forEach(p => fs.rmSync(p)); return f; }
async function carMois(m, b){ const L = D.filter(o => o.b.includes(m)).sort((a, x) => x.t[m - 1] - a.t[m - 1]).slice(0, 5), F = [];
  F.push(await png({ ...C, kind: 'rows', k: 'VOYAGE', hs: 92, rb: 34, h1: 'Où partir<br>en <em>' + MO[m - 1] + ' ?</em>', sub: '5 idées dans leur meilleure période', rows: L.map(o => ({ n: o.n, d: o.d[0] + ' à ' + o.d[1] + ' jours', t: o.t[m - 1] + ' °C', e: '' })), more: 'Glisse pour le détail 👉' }, b + '-0.jpg'));
  for(const [i, o] of L.entries()) F.push(await png({ ...C, kind: 'stat', k: (i + 1) + ' / 5', h1: esc(o.n), stats: [[o.t[m - 1] + ' °C', 'en ' + MO[m - 1]], ['≈ ' + o.e + ' €', 'par jour sur place'], [o.d[0] + '–' + o.d[1] + ' j', 'pour en profiter']] }, `${b}-${i + 1}.jpg`));
  F.push(await png({ ...C, kind: 'outro', sub: 'Les 175 destinations, et l’appli pour préparer le voyage à plusieurs.' }, b + '-9.jpg')); return F; }
async function carCarnet(c, b){ const F = [], P = c.ph.slice(0, 4);
  F.push(await png({ ...C, kind: 'photo', k: 'NOS CARNETS DE VOYAGE', h1: esc(c.t), hs: 78, src: rel(P[0][0]), cap: P[0][1] }, b + '-0.jpg'));
  for(const [i, p] of P.slice(1).entries()) F.push(await png({ ...C, kind: 'photo', k: (i + 2) + ' / ' + P.length, h1: '', src: rel(p[0]), cap: p[1] }, `${b}-${i + 1}.jpg`));
  F.push(await png({ ...C, kind: 'outro', sub: 'Tout le carnet, nos adresses et nos conseils sur vezoria.fr' }, b + '-9.jpg')); return F; }

// ── planning de la semaine ──
const H = { p: ['09:00', '14:00', '20:30'], ig: '18:30', tt: '19:30' };
for(let j = 0; j < NJ; j++){
  const day = addDays(LUNDI, j), g = week * 7 + j, mNow = +day.slice(5, 7), mT = ((mNow + 1) % 12) + 1, mNext = (mNow % 12) + 1;   // on parle des voyages dans ~2 mois
  const LD = D.filter(o => o.b.includes(mT) && o.itin.length), dP = pick(LD, g), c1 = pick(CARNETS, g), a1 = pick(APP, g), ph = pick(c1.ph, week);
  const dir = path.join(OUT, day); fs.mkdirSync(dir, { recursive: true });
  // Pinterest : 3 épingles, 3 pages différentes
  POSTS.push({ date: day, heure: H.p[0], reseau: 'pinterest', type: 'epingle', fichiers: [await pinDest(dP, mT, path.join(dir, 'pin-1.jpg'))], lien: site(dP.u), tableau: 'Où partir ? Idées de voyage',
    titre: `${dP.n} en ${MO[mT - 1]} : météo, budget, itinéraire`, description: `Partir en ${dP.n} en ${MO[mT - 1]} ? ${dP.t[mT - 1]} °C, environ ${dP.e} € par jour sur place, ${dP.d[0]} à ${dP.d[1]} jours conseillés. Meilleure période : ${fmtBest(dP)}. Itinéraire type, formalités et budget sur vezoria.fr — guides de voyage gratuits, sans pub.` });
  const second = j % 3 === 0 ? { f: await pinMois(mNext, path.join(dir, 'pin-2.jpg')), lien: site('ou-partir-en-' + MOS[mNext - 1]), titre: `Où partir en ${MO[mNext - 1]} ? Les destinations au bon moment`, description: `Les destinations dans leur meilleure période en ${MO[mNext - 1]} : météo, budget par jour et durée idéale. Toutes les idées sur vezoria.fr, gratuit et sans pub.`, tableau: 'Où partir ? Idées de voyage' }
    : { f: await pinCarnet(c1, ph, path.join(dir, 'pin-2.jpg')), lien: site(c1.u), titre: c1.t, description: `${ph[1]}. Notre carnet de voyage « ${c1.t} » : nos photos, nos adresses et nos conseils, sur vezoria.fr.`, tableau: 'Carnet de voyage & souvenirs' };
  POSTS.push({ date: day, heure: H.p[1], reseau: 'pinterest', type: 'epingle', fichiers: [second.f], lien: second.lien, tableau: second.tableau, titre: second.titre, description: second.description });
  POSTS.push({ date: day, heure: H.p[2], reseau: 'pinterest', type: 'epingle', fichiers: [await pinApp(a1, path.join(dir, 'pin-3.jpg'))], lien: a1.lien, tableau: (a1.id === 'valise' || a1.id === 'check') ? 'Checklist valise & astuces voyage' : 'Carnet de voyage et organisation',
    titre: `${a1.titre} — l’appli de voyage Vezoria`, description: `${a1.benefice} Vezoria, l’appli gratuite et sans pub pour préparer un voyage à plusieurs : programme, budget partagé, réservations, valise, souvenirs. Android, iPhone et ordinateur : vezoria.fr` });
  // Instagram et TikTok : 1 publication chacun, en décalé (jamais la même le même jour)
  const kinds = ['vdest', 'cmois', 'vapp', 'ccarnet', 'vdest', 'ccarnet', 'vapp'];
  for(const [net, off] of [['instagram', 0], ['tiktok', 2]]){
    const k = kinds[(j + off) % 7], b = path.join(dir, net);
    let fichiers, cap, lien = site('');
    if(k[0] === 'v' && NOVID){ continue; }
    if(k === 'vdest'){ const o = pick(LD, g + 3 + off), r = await vidDest(o, mT, b + '.mp4', week + j); fichiers = [r.f]; lien = site(o.u);
      cap = `${o.n} en ${MO[mT - 1]} ✈️ ${o.t[mT - 1]} °C, ≈ ${o.e} €/jour sur place, ${o.d[0]}–${o.d[1]} jours. Meilleure période : ${fmtBest(o)}.\nL’itinéraire type et tout le guide sur vezoria.fr (lien en bio), puis prépare-le à plusieurs dans l’appli Vezoria — gratuite, sans pub, sur Android, iPhone et ordinateur.` + (r.credits ? `\nImages vidéo : ${r.credits}, libres de droits.` : ''); }
    else if(k === 'vapp'){ const A = [0, 1, 2].map(i => pick(APP, g + i * 2 + off)); fichiers = [await vidApp([...new Map(A.map(a => [a.id, a])).values()], b + '.mp4')];
      cap = `Préparer un voyage à plusieurs sans 40 messages 🙌 ${A.map(a => a.titre).join(' · ')}.\nVezoria, l’appli de voyage gratuite et sans pub : Android, iPhone et ordinateur → vezoria.fr (lien en bio)`; }
    else if(k === 'cmois'){ fichiers = await carMois(mT, b); lien = site('ou-partir-en-' + MOS[mT - 1]);
      cap = `Où partir en ${MO[mT - 1]} ? 5 destinations dans leur meilleure période ☀️ Glisse pour la météo, le budget et la durée 👉\nLes ${D.filter(o => o.b.includes(mT)).length} destinations du mois sur vezoria.fr (lien en bio).`; }
    else { const c = pick(CARNETS, g + 5 + off); fichiers = await carCarnet(c, b); lien = site(c.u);
      cap = `${c.t} 📸 Nos photos, sans filtre. Le carnet complet, nos adresses et nos conseils sur vezoria.fr (lien en bio).\nOn a préparé ce voyage à deux avec Vezoria, notre appli de voyage gratuite et sans pub.`; }
    POSTS.push({ date: day, heure: H[net === 'instagram' ? 'ig' : 'tt'], reseau: net, type: k[0] === 'v' ? 'video' : 'carrousel', fichiers, lien, legende: cap + '\n\n' + (net === 'instagram' ? TAGS.ig : TAGS.tt) });
  }
  console.log('✓', day);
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
    if(p.reseau === 'pinterest') md += `Tableau : ${p.tableau}\n\nTitre :\n${bloc(p.titre)}Description :\n${bloc(p.description)}Lien :\n${bloc(p.lien)}`;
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
    if(p.reseau === 'pinterest') tx += `Tableau : ${p.tableau}\nTitre : ${p.titre}\nDescription : ${p.description}\nLien : ${p.lien}\n`;
    else tx += `${p.legende}\n(Lien à mettre en bio : ${p.lien})\n`;
  }
}
fs.writeFileSync(path.join(OUT, 'textes.txt'), tx);
console.log(`${POSTS.length} publications → ${path.relative(REPO, OUT)}/publications.json`);
