// Vezoria / Heures sup France — envoie à Buffer les publications d'un jour (par défaut : demain, heure de Paris).
// Usage : BUFFER_KEY=… node reseaux/publier.mjs <dossier semaine> [AAAA-MM-JJ] [--brouillon] [--canaux]
//   <dossier semaine> : le dossier dézippé de semaine-complete-….zip (contient publications.json et un dossier par jour)
//   --brouillon : crée des brouillons dans Buffer au lieu de programmer (pour tester sans rien publier)
//   --canaux    : affiche seulement les canaux et les tableaux Pinterest trouvés, puis s'arrête
// Les fichiers sont envoyés directement à Buffer (pas de lien public nécessaire). Aucune dépendance : Node 20+.
import fs from 'node:fs'; import path from 'node:path';

const KEY = process.env.BUFFER_KEY; if(!KEY){ console.error('BUFFER_KEY manquant (secret GitHub).'); process.exit(1); }
const args = process.argv.slice(2), DIR = args.find(a => !a.startsWith('--') && !/^\d{4}-\d{2}-\d{2}$/.test(a));
const DRAFT = args.includes('--brouillon'), ONLY_CHANNELS = args.includes('--canaux');
const API = 'https://api.buffer.com', UP = 'https://uploads.buffer.com/uploads';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// demain à Paris
const parisDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const JOUR = args.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || parisDate(new Date(Date.now() + 864e5));
// "2026-12-21" + "09:00" à Paris → ISO UTC (gère heure d'été / d'hiver)
function parisToUTC(day, hm){
  const guess = new Date(`${day}T${hm}:00Z`);
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(guess);
  const g = k => +p.find(x => x.type === k).value;
  const shown = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'));
  return new Date(guess.getTime() - (shown - guess.getTime())).toISOString();
}

async function gql(query, variables = {}){
  for(let n = 0; ; n++){
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY }, body: JSON.stringify({ query, variables }) });
    if(r.status === 429 && n < 4){ await sleep(15000 * (n + 1)); continue; }
    const j = await r.json().catch(() => ({}));
    if(!r.ok || j.errors) throw new Error('API Buffer ' + r.status + ' : ' + JSON.stringify(j.errors || j).slice(0, 600));
    return j.data;
  }
}

// envoi d'un fichier (protocole tus, une seule requête jusqu'à 100 Mo)
async function upload(file, orgId){
  const buf = fs.readFileSync(file), b64 = s => Buffer.from(s).toString('base64');
  for(let n = 0; ; n++){
    const r = await fetch(UP, { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Tus-Resumable': '1.0.0', 'Upload-Length': String(buf.length),
      'Content-Type': 'application/offset+octet-stream', 'Upload-Metadata': `filename ${b64(path.basename(file))},organizationId ${b64(orgId)}` }, body: buf });
    if(r.status === 429 && n < 4){ await sleep(15000 * (n + 1)); continue; }
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch(e){}
    if(r.status !== 201 && r.status !== 200) throw new Error(`envoi ${path.basename(file)} : HTTP ${r.status} ${t.slice(0, 300)}`);
    const a = j.asset || j.data || j; if(!a.id) throw new Error(`envoi ${path.basename(file)} : pas d'id dans la réponse ${t.slice(0, 300)}`);
    return a.id;
  }
}

// ── organisation, canaux, tableaux Pinterest ──
const acc = await gql('query { account { organizations { id name } } }');
const org = acc.account.organizations[0]; if(!org) throw new Error('Aucune organisation Buffer.');
const ch = (await gql(`query($o: OrganizationId!){ channels(input: { organizationId: $o }) { id service name displayName isDisconnected
  metadata { ... on PinterestMetadata { boards { serviceId name } } } } }`, { o: org.id })).channels;
const CH = {}; for(const c of ch) if(!c.isDisconnected && !CH[c.service]) CH[c.service] = c;
const BOARDS = (CH.pinterest && CH.pinterest.metadata && CH.pinterest.metadata.boards) || [];
console.log('Canaux :', ch.map(c => `${c.service} (${c.displayName || c.name})${c.isDisconnected ? ' DÉCONNECTÉ' : ''}`).join(', '));
console.log('Tableaux Pinterest :', BOARDS.map(b => b.name).join(' · ') || 'aucun');
if(ONLY_CHANNELS) process.exit(0);

// ── publications du jour ──
if(!DIR) throw new Error('Dossier de la semaine manquant.');
const PUB = JSON.parse(fs.readFileSync(path.join(DIR, 'publications.json'), 'utf8')).publications.filter(p => p.date === JOUR && p.aPublier !== false);
if(!PUB.length){ console.log(`Rien à programmer pour le ${JOUR}.`); process.exit(0); }
// Instagram part à 8 h (heure de Paris) : les semaines fabriquées avant ce changement ont encore 18:30 dans publications.json
for(const p of PUB) if(p.reseau === 'instagram' && p.type !== 'story' && p.heure === '18:30') p.heure = '08:00';
// 24/12/2026 : Instagram reçoit la même VIDÉO que TikTok ce jour-là (plus parlante), avec ses propres hashtags. Si TikTok a un carrousel, Instagram garde sa publication.
{ const tt = PUB.find(p => p.reseau === 'tiktok' && p.type === 'video'), ig = PUB.find(p => p.reseau === 'instagram' && p.type !== 'story');
  if(tt && ig){ const cut = t => { const L = String(t || '').split('\n\n'), h = L.length > 1 && /^#/.test(L[L.length - 1].trim()) ? L.pop() : ''; return [L.join('\n\n'), h]; };
    Object.assign(ig, { type: 'video', format: tt.format, fichiers: tt.fichiers, lien: tt.lien, legende: [cut(tt.legende)[0], cut(ig.legende)[1]].filter(Boolean).join('\n\n') }); } }
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const board = name => (BOARDS.find(b => norm(b.name) === norm(name)) || BOARDS.find(b => norm(b.name).includes(norm(name).split(' ')[0])) || BOARDS[0]);
const SUCCESS = `... on PostActionSuccess { post { id dueAt } } ... on MutationError { message }`;
// ── 27/12/2026 · pas de doublon : ce que Buffer a déjà pour ce jour (programmé ou parti). Relancer l’action deux fois ne crée plus deux fois la même publication.
const LIENSEUL = t => /^https?:\/\/\S+$/.test(String(t || '').trim());
let DEJA = [];
if(!DRAFT) try {
  for(let after = null, n = 0; n < 5; n++){
    const r = (await gql(`query($i: PostsInput!, $a: String){ posts(first: 100, after: $a, input: $i){ edges { node { id text dueAt channelId status } } pageInfo { hasNextPage endCursor } } }`,
      { a: after, i: { organizationId: org.id, // 31/12/2026 : filtre sur la date de PUBLICATION. « startDate » regardait la date de création : un post préparé deux jours avant n’était pas vu, et chaque passage le recréait
        filter: { status: ['scheduled', 'sending', 'sent'], channelIds: Object.values(CH).map(c => c.id), dueAt: { start: parisToUTC(JOUR, '00:00'), end: parisToUTC(JOUR, '23:59') } } } })).posts;
    DEJA.push(...r.edges.map(e => e.node)); if(!r.pageInfo.hasNextPage) break; after = r.pageInfo.endCursor; }
  DEJA = DEJA.filter(x => x.dueAt && parisDate(new Date(x.dueAt)) === JOUR); console.log(`Déjà dans Buffer pour le ${JOUR} : ${DEJA.length}`);
  // 🧹 31/12/2026 : copies exactes encore en attente (même canal, même heure, même texte) → on en garde une seule
  const vu = new Set();
  for(const x of [...DEJA].sort((a, b) => (a.status === 'scheduled') - (b.status === 'scheduled'))){
    const k = [x.channelId, Math.round(Date.parse(x.dueAt) / 6e4), norm(x.text)].join('|'); if(!vu.has(k)){ vu.add(k); continue; } if(x.status !== 'scheduled') continue;
    try { const d = (await gql('mutation($i: DeletePostInput!){ deletePost(input: $i){ __typename ... on MutationError { message } } }', { i: { id: x.id } })).deletePost;
      if(d.message) throw new Error(d.message); DEJA = DEJA.filter(y => y !== x); console.log(`🧹 copie en trop supprimée : ${x.dueAt} ${x.text.slice(0, 40).replace(/\n/g, ' ')}`); }
    catch(e){ console.log(`Copie en trop non supprimée (à enlever à la main) : ${e.message}`); } }
} catch(e){ console.error(`Impossible de lire ce que Buffer a déjà : ${e.message}`);
  // 29/12/2026 : il y a plusieurs passages par jour, donc on s’arrête toujours ici (jamais de doublon) et le passage suivant rattrape
  console.error('Je m’arrête sans rien programmer : le prochain passage réessaiera.'); process.exit(1); }
// TikTok et Instagram : une seule publication par jour (la story compte à part) ; Pinterest : pas deux fois la même épingle ni deux à la même heure
const deja = (p, c, due) => DEJA.find(x => x.channelId === c.id && (p.reseau === 'pinterest' ? norm(x.text) === norm(p.description) || Math.abs(Date.parse(x.dueAt) - Date.parse(due)) < 6e4
  : p.reseau === 'instagram' ? LIENSEUL(x.text) === (p.type === 'story') : true));
let ok = 0, ko = 0;
for(const p of PUB){
  const c = CH[p.reseau]; const tag = `${p.date} ${p.heure} ${p.reseau} ${p.type}`;
  if(!c){ console.log(`– ${tag} : canal ${p.reseau} non connecté dans Buffer, ignoré`); continue; }
  const due = parisToUTC(p.date, p.heure);
  if(!DRAFT && Date.parse(due) < Date.now() + 10 * 60e3){ console.log(`– ${tag} : heure déjà passée, ignorée`); continue; }
  if(!DRAFT && deja(p, c, due)){ console.log(`= ${tag} : déjà dans Buffer, pas renvoyée`); continue; }
  try {
    const files = p.fichiers.map(f => path.join(DIR, f)), isVid = p.type === 'video' || /\.mp4$/.test(p.fichiers[0] || '');
    const ids = []; for(const f of files) ids.push(await upload(f, org.id));
    const assets = ids.map(id => isVid ? { video: { id } } : { image: { id } });
    const input = { channelId: c.id, schedulingType: 'automatic', mode: DRAFT ? 'addToQueue' : 'customScheduled', assets };
    if(!DRAFT) input.dueAt = due; else input.saveToDraft = true;
    if(p.reseau === 'pinterest'){
      const b = board(p.tableau); if(!b) throw new Error('aucun tableau Pinterest');
      input.text = p.description; input.metadata = { pinterest: { boardServiceId: b.serviceId, title: p.titre.slice(0, 100), url: p.lien } };
    } else if(p.reseau === 'instagram' && p.type === 'story'){
      // story avec sticker lien : Buffer envoie une notification, on termine dans l'appli Instagram (le lien est copié avec le texte)
      input.schedulingType = 'notification'; input.text = p.lien;
      input.metadata = { instagram: { type: 'story', shouldShareToFeed: false, stickerFields: { other: (p.sticker ? p.sticker + ' · ' : '') + 'Sticker « Lien » : ' + p.lien } } };
    } else if(p.reseau === 'instagram'){
      // 24/12/2026 : Reel par notification → la vidéo et le texte arrivent dans l'appli Instagram, la musique est ajoutée à la main
      if(isVid) input.schedulingType = 'notification';
      input.text = p.legende; input.metadata = { instagram: { type: isVid ? 'reel' : (ids.length > 1 ? 'carousel' : 'post'), shouldShareToFeed: true } };
    } else if(p.reseau === 'facebook'){
      input.text = p.legende; input.metadata = { facebook: { type: isVid ? 'reel' : 'post' } };
    } else if(p.reseau === 'youtube'){
      input.text = p.legende; input.metadata = { youtube: { title: (p.titre || 'Vidéo').slice(0, 100), categoryId: '27', privacy: 'public', madeForKids: false, notifySubscribers: true, type: 'short' } };
    } else if(p.reseau === 'tiktok'){
      input.text = p.legende; input.metadata = { tiktok: { title: (p.legende.split('\n')[0] || 'Vezoria').slice(0, 90) } };
    }
    // une vidéo peut être encore « en traitement » chez Buffer juste après l'envoi : on réessaie
    for(let n = 0; ; n++){
      const r = (await gql(`mutation($i: CreatePostInput!){ createPost(input: $i){ __typename ${SUCCESS} } }`, { i: input })).createPost;
      if(r.post){ console.log(`✓ ${tag} → ${DRAFT ? 'brouillon' : r.post.dueAt}`); ok++; break; }
      if(n < 6 && /process|ready|pending/i.test(r.message || '')){ await sleep(20000); continue; }
      throw new Error(r.message || r.__typename);
    }
  } catch(e){ console.log(`✗ ${tag} : ${e.message}`); ko++; }
}
console.log(`${ok} programmée(s), ${ko} en échec, pour le ${JOUR}.`);
if(ko) process.exit(1);
