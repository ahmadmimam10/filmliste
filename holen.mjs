/* Holt Filme, Serien und Reality von TMDB und schreibt aus/liste.json und aus/stand.json.
   TMDB_KEY=… node holen.mjs            alles
   TMDB_KEY=… node holen.mjs probe      nur Anbieter und Zahlen zeigen, nichts schreiben
   Der letzte Stand kommt aus VORHER (Adresse oder Datei). Daraus stammt, seit wann ein Titel bei einem Anbieter ist. */
import fs from 'node:fs';

const KEY = (process.env.TMDB_KEY || '').trim(), PROBE = process.argv[2] === 'probe';
if (!KEY) { console.error('TMDB_KEY fehlt'); process.exit(1); }
const DAY = 86400000, NOW = new Date(), day = (n = 0) => new Date(NOW.getTime() + n * DAY).toISOString().slice(0, 10), TODAY = day();
const read = (file, or) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return or; } };

/* ---------- Abfragen ---------- */

let asked = 0, failed = 0;
async function get(path, query = {}) {
  const url = new URL('https://api.themoviedb.org/3' + path), long = KEY.length > 60;
  for (const [k, v] of Object.entries({ language: 'de-DE', ...query, ...(long ? {} : { api_key: KEY }) })) url.searchParams.set(k, v);
  for (let go = 0; go < 6; go++) {
    asked++;
    let r;
    try { r = await fetch(url, { headers: long ? { Authorization: 'Bearer ' + KEY } : {}, signal: AbortSignal.timeout(20000) }); }
    catch { r = { status: 0 }; }
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    if (r.status === 401) { console.error('Der Schlüssel wird nicht angenommen'); process.exit(1); }
    await new Promise(done => setTimeout(done, r.status === 429 ? 2500 : 700 * (go + 1)));
  }
  failed++;
  return null;
}

async function each(list, width, work) {
  let next = 0;
  await Promise.all(Array.from({ length: width }, async () => { while (next < list.length) await work(list[next++]); }));
}

/* ---------- Anbieter ---------- */

/* Kürzel, Muster für den Namen bei TMDB, Muster für Sender und eigene Seiten. „+“-Kanäle innerhalb von Amazon kosten extra und zählen nicht. */
const HOUSES = [
  ['nf', /^netflix/i, /^netflix$/i, /netflix\.com/],
  ['pv', /^amazon prime video/i, /^(amazon|prime video|amazon prime video)$/i, /(primevideo|amazon)\.[a-z.]+/],
  ['rt', /^rtl\+$/i, /^(rtl\+?|rtl ?(zwei|ii)|vox|tvnow)$/i, /(plus\.)?rtl\.de|tvnow/],
  ['di', /^disney plus/i, /^disney\+$/i, /disneyplus/],
  ['hb', /^(hbo )?max$|^hbo max/i, /^(hbo|hbo max|max)$/i, /hbomax|\bmax\.com/],
  ['ap', /^apple tv(\+| plus)?$/i, /^apple tv\+?$/i, /tv\.apple\.com/],
  ['wo', /^wow$/i, /^sky/i, /wowtv/],
  ['pa', /^paramount plus$/i, /^paramount\+$/i, /paramountplus/],
  ['jo', /^joyn( plus)?$/i, /^(joyn|prosieben|sat\.1|sixx|kabel eins)$/i, /joyn\.de/],
  ['ar', /^ard( mediathek| plus)?$|^das erste/i, /^(das erste|ard)/i, /ardmediathek/],
  ['zd', /^zdf/i, /^zdf/i, /zdf\.de/],
  ['at', /^arte$/i, /^arte$/i, /arte\.tv/],
  ['cr', /^crunchyroll$/i, /^crunchyroll$/i, /crunchyroll/]
];
const CHANNEL = /channel|\bstore\b/i;
const houseOf = name => { if (CHANNEL.test(name)) return ''; const h = HOUSES.find(h => h[1].test(name.trim())); return h ? h[0] : ''; };

/* ---------- Kandidaten ---------- */

const wanted = new Map();
const want = (kind, results, why) => (results || []).forEach(x => { const id = kind + x.id; if (!wanted.has(id)) wanted.set(id, new Set()); wanted.get(id).add(why); });
async function pages(kind, query, count, why) {
  const path = kind === 'f' ? '/discover/movie' : '/discover/tv', first = await get(path, { include_adult: false, ...query, page: 1 });
  if (!first) return 0;
  want(kind, first.results, why);
  const last = Math.min(count, first.total_pages || 1);
  await each(Array.from({ length: Math.max(0, last - 1) }, (_, i) => i + 2), 6, async page => { const r = await get(path, { include_adult: false, ...query, page }); if (r) want(kind, r.results, why); });
  return first.total_results;
}

const [forFilms, forShows] = await Promise.all([get('/watch/providers/movie', { watch_region: 'DE' }), get('/watch/providers/tv', { watch_region: 'DE' })]);
const ids = {};
for (const p of [...forFilms.results, ...forShows.results]) { const h = houseOf(p.provider_name); if (h) (ids[h] = ids[h] || new Map()).set(p.provider_id, p.provider_name); }
for (const h of HOUSES) console.log(h[0], ids[h[0]] ? [...ids[h[0]]].map(e => e.join(' ')).join(', ') : 'nicht gefunden');
const at = h => ({ watch_region: 'DE', with_watch_providers: [...(ids[h] || new Map()).keys()].join('|'), with_watch_monetization_types: 'flatrate|free|ads' });

const REALITY = '10764', NOT = '10762,10763,10767';
const counts = {};
for (const [h, films, shows, reality] of [['nf', 45, 35, 25], ['pv', 45, 25, 12], ['rt', 25, 25, 25], ['di', 18, 14, 6], ['hb', 18, 14, 8], ['ap', 8, 10, 2], ['wo', 14, 10, 4], ['pa', 10, 8, 6], ['jo', 8, 12, 14], ['ar', 6, 6, 0], ['zd', 6, 6, 0], ['at', 4, 3, 0]]) {
  if (!ids[h]) continue;
  counts[h] = [
    await pages('f', { ...at(h), sort_by: 'popularity.desc', 'primary_release_date.gte': '1990-01-01', 'vote_count.gte': 30 }, films, h),
    await pages('s', { ...at(h), sort_by: 'popularity.desc', 'first_air_date.gte': '1990-01-01', without_genres: NOT + ',' + REALITY, 'vote_count.gte': 15 }, shows, h),
    reality ? await pages('s', { ...at(h), sort_by: 'popularity.desc', with_genres: REALITY }, reality, h) : 0
  ];
}
console.log('Filme, Serien, Reality je Anbieter:', JSON.stringify(counts));

/* Gutes, egal wo es läuft. */
for (const genre of ['35', '10749', '18', '14', '878', '12', '16', '80', '9648', '53', '36', '10402', '99', '10751'])
  await pages('f', { with_genres: genre, sort_by: 'vote_count.desc', 'primary_release_date.gte': '1990-01-01', 'vote_average.gte': 6.3, 'vote_count.gte': 400 }, 14, 'gut');
for (const genre of ['35', '18', '10765', '80', '9648', '16', '99'])
  await pages('s', { with_genres: genre, sort_by: 'vote_count.desc', 'first_air_date.gte': '1990-01-01', without_genres: NOT, 'vote_average.gte': 7, 'vote_count.gte': 150 }, 10, 'gut');
/* Kino aus aller Welt, Unabhängiges und Dokumentarfilme. 10183 ist bei TMDB das Schlagwort „independent film“. */
for (const lang of ['fr', 'es', 'it', 'ko', 'ja', 'da', 'sv', 'no', 'fa', 'pt', 'pl', 'tr', 'ar', 'zh', 'cn', 'hi', 'ru', 'he', 'nl', 'is'])
  await pages('f', { with_original_language: lang, without_genres: '16', sort_by: 'vote_count.desc', 'primary_release_date.gte': '1990-01-01', 'vote_average.gte': 7, 'vote_count.gte': 120 }, 4, 'welt');
await pages('f', { with_keywords: '10183', sort_by: 'vote_count.desc', 'primary_release_date.gte': '1990-01-01', 'vote_average.gte': 6.8, 'vote_count.gte': 120 }, 14, 'indie');
await pages('f', { with_genres: '99', sort_by: 'vote_count.desc', 'primary_release_date.gte': '1995-01-01', 'vote_average.gte': 7.2, 'vote_count.gte': 60 }, 14, 'doku');
await pages('s', { with_genres: '99', without_genres: NOT, sort_by: 'vote_count.desc', 'first_air_date.gte': '2000-01-01', 'vote_average.gte': 7.4, 'vote_count.gte': 40 }, 6, 'doku');
await pages('s', { with_genres: REALITY, with_origin_country: 'US', sort_by: 'popularity.desc' }, 14, 'reality');
await pages('s', { with_genres: REALITY, with_origin_country: 'DE', 'air_date.gte': day(-5 * 365), sort_by: 'popularity.desc' }, 50, 'reality');
/* Bei Shows zählt nur die laufende oder gerade gelaufene Staffel, deshalb gezielt danach suchen. */
for (const land of ['US', 'DE', 'GB']) await pages('s', { with_genres: REALITY, with_origin_country: land, 'air_date.gte': day(-130), 'air_date.lte': day(150), sort_by: 'popularity.desc' }, 14, 'reality');

/* Von Hand nachgetragene Termine: { "s123": { "s": 14, "d": "2027-01-20", "h": "rt", "q": "Quelle" } }. Sie gehen den Angaben von TMDB vor. */
const planned = read('termine.json', {});
for (const id of Object.keys(planned)) want(id[0], [{ id: id.slice(1) }], 'termin');

/* Neu und demnächst. */
await pages('f', { region: 'DE', with_release_type: '2|3', 'release_date.gte': day(-45), 'release_date.lte': day(200), sort_by: 'popularity.desc' }, 14, 'neu');
await pages('f', { region: 'DE', with_release_type: '4|6', 'release_date.gte': day(-45), 'release_date.lte': day(150), sort_by: 'popularity.desc' }, 8, 'neu');
await pages('f', { 'primary_release_date.gte': day(-60), 'primary_release_date.lte': day(200), sort_by: 'popularity.desc' }, 14, 'neu');
await pages('s', { 'first_air_date.gte': day(-60), 'first_air_date.lte': day(200), without_genres: NOT, sort_by: 'popularity.desc' }, 16, 'neu');
await pages('s', { 'air_date.gte': day(-30), 'air_date.lte': day(120), without_genres: NOT + ',10766', sort_by: 'popularity.desc' }, 20, 'neu');
await pages('s', { 'first_air_date.gte': day(-90), 'first_air_date.lte': day(200), with_genres: REALITY, sort_by: 'popularity.desc' }, 8, 'neu');
/* Ankündigungen der großen Dienste, auch wenn sie noch kaum jemand kennt. Nummern der Sender bei TMDB: Netflix, Prime Video, Disney+, Apple TV, HBO, Paramount+. */
await pages('s', { with_networks: '213|1024|2739|2552|49|4330', 'first_air_date.gte': day(-60), 'first_air_date.lte': day(200), sort_by: 'popularity.desc' }, 14, 'neu');
await pages('f', { region: 'US', with_release_type: '4', 'release_date.gte': day(-20), 'release_date.lte': day(150), sort_by: 'popularity.desc' }, 10, 'neu');
console.log('Kandidaten:', wanted.size, 'Abfragen:', asked);
if (PROBE) {
  for (const name of (process.env.SUCHE || '').split(';').filter(Boolean)) {
    const r = await get('/search/tv', { query: name });
    for (const x of (r.results || []).slice(0, 2)) {
      const d = await get('/tv/' + x.id, { append_to_response: 'watch/providers' }), w = ((d['watch/providers'] || {}).results || {}).DE || {};
      console.log(name, '→', d.name, d.first_air_date, 'Staffeln', d.number_of_seasons, 'zuletzt', d.last_air_date, '| Sender', d.networks.map(n => n.name).join('/'), '| läuft bei', ['flatrate', 'free', 'ads'].flatMap(k => (w[k] || []).map(p => p.provider_name)).join('/') || '–', '| Text', (d.overview || '').length, '| in der Auswahl', wanted.has('s' + x.id));
    }
  }
  process.exit(0);
}

/* ---------- Der letzte Stand ---------- */

async function before() {
  const from = process.env.VORHER;
  if (!from) return null;
  if (!/^http/.test(from)) return read(from, null);
  const r = await fetch(from).catch(() => null);
  if (r && r.status === 404) return null;
  if (!r || !r.ok) { console.error('Der letzte Stand ist nicht erreichbar, lieber abbrechen als „seit wann“ verlieren'); process.exit(1); }
  return r.json();
}
const old = await before(), was = new Map((old && old.t || []).map(t => [t.i, t]));
const fits = read('anlass.json', {}), moods = read('stimmung.json', {}), texts = read('texte.json', {});

/* ---------- Einzelheiten ---------- */

/* Merkmale aus den Schlagwörtern, grob. Genauer ist stimmung.json. */
const SIGNS = {
  lieb: /romance|love|dating|relationship|wedding|couple|crush|falling in love/, feind: /enemies to lovers|fake (dating|relationship)|opposites attract|love-hate|forbidden love|slow burn/,
  sexy: /\bsex|erotic|affair|seduction|nudity|desire|passion|steamy/, blut: /gore|blood|slasher|torture|brutal|massacre|serial killer|cannibal|splatter|\bwar\b|gang|cartel|hitman|assassin|revenge|murder/,
  dunkel: /dystopia|suicide|depression|grief|death|cancer|terminal|abuse|rape|trauma|addiction|bleak|holocaust|kidnapping|nihilis/, warm: /feel.?good|friendship|heartwarming|family|cozy|christmas|holiday|small town|uplifting/,
  raetsel: /whodunit|murder mystery|amateur (detective|sleuth)|cozy mystery|mystery|secret|con (artist|man)|heist/, reich: /wealth|rich|luxury|high society|billionaire|socialite|resort|elite|mansion/,
  welt: /fantasy world|magic|dragon|kingdom|royal|witch|fairy|space opera|mythology|alternate world|epic/, kostuem: /period drama|regency|victorian|costume|19th century|18th century|aristocracy|based on novel/, schlecht: /softcore|erotic thriller|mockbuster/,
  wahr: /based on (a )?true story|biography|true crime|historical figure|based on real/, sport: /\bsport|football|soccer|boxing|basketball|ice hockey|racing|olympic|athlete|formula one/, weihnacht: /christmas|santa claus|holiday season/,
  reise: /road trip|travel|vacation|journey|\bisland\b|expedition|backpack|italy|paris, france|summer holiday|globetrotter|abroad/, tanz: /\bdanc|musical|concert|singer|music band|ballet/, indie: /independent film|arthouse|art.?house|mumblecore|low.?budget/
};
const signs = words => Object.keys(SIGNS).filter(k => SIGNS[k].test(words));
const short = text => { text = (text || '').replace(/\s+/g, ' ').trim(); if (text.length <= 420) return text; const cut = text.slice(0, 420), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? ')); return end > 160 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')) + ' …'; };

const out = [];
const failedIds = [];
await each([...wanted.keys()], 24, async id => {
  const film = id[0] === 'f', n = id.slice(1);
  const d = await get((film ? '/movie/' : '/tv/') + n, { append_to_response: 'watch/providers,keywords,' + (film ? 'release_dates' : 'content_ratings,external_ids') });
  if (!d) { if (was.has(id)) failedIds.push(id); return; }
  const w = ((d['watch/providers'] || {}).results || {}).DE || {}, names = k => (w[k] || []).map(p => p.provider_name);
  let on = [...new Set(['flatrate', 'free', 'ads'].flatMap(names).map(houseOf).filter(Boolean))];
  const pay = names('rent').length > 0 || names('buy').length > 0;
  const words = (d.keywords && (d.keywords.keywords || d.keywords.results) || []).map(k => k.name).join(', ').toLowerCase();
  const de = film ? ((d.release_dates || {}).results || []).find(r => r.iso_3166_1 === 'DE') : null;
  const dates = t => (de ? de.release_dates : []).filter(r => t.includes(r.type)).map(r => r.release_date.slice(0, 10)).sort()[0];
  const cinema = film ? dates([2, 3]) : undefined, first = film ? d.release_date : d.first_air_date;
  const age = film ? (de ? de.release_dates.map(r => r.certification).find(Boolean) : '') : ((((d.content_ratings || {}).results || []).find(r => r.iso_3166_1 === 'DE') || {}).rating || '');
  const genres = (d.genres || []).map(g => g.id);
  if (!film && genres.some(g => NOT.split(',').includes(String(g)))) return;
  const show = !film && genres.includes(+REALITY), nets = (d.networks || []).map(n => n.name);
  /* Schweizer und österreichische Ausgaben tragen dieselben Namen wie die deutschen. */
  if (show && nets.length && nets.every(n => /^(3\+|4\+|ATV2?|PULS 4|ORF.*|SRF.*|ServusTV)$/i.test(n))) return;
  /* Bei deutschen Shows fehlt oft der Anbieter, obwohl der Sender dasteht. Eigene Shows laufen beim Dienst des Senders. */
  if (show && !on.length && (d.origin_country || []).includes('DE') && first && first <= TODAY && (d.last_air_date || '') > day(-4 * 365)) {
    const h = HOUSES.find(h => ['rt', 'jo', 'nf', 'pv'].includes(h[0]) && nets.some(n => h[2].test(n)));
    if (h) on = [h[0]];
  }

  /* Noch nirgends zu sehen: Sender oder eigene Seite sagen, wo es kommt. */
  let soon;
  if (!on.length && first && first > day(-20)) {
    const h = HOUSES.find(h => (d.networks || []).some(x => h[2].test(x.name))) || HOUSES.find(h => d.homepage && h[3].test(d.homepage));
    if (h) soon = h[0];
  }
  const t = {
    i: id, a: film ? 'f' : genres.includes(+REALITY) ? 'r' : 's', n: film ? d.title : d.name, j: +(first || '').slice(0, 4) || 0, d: first || '', p: d.poster_path || '', b: short(texts[id] || d.overview),
    g: genres, k: signs(words), v: Math.round(d.vote_average * 10) / 10, c: d.vote_count, y: Math.round(d.popularity), h: ((d.origin_country || [])[0] || (d.production_countries || [])[0]?.iso_3166_1 || ''), o: d.original_language, z: on
  };
  const imdb = film ? d.imdb_id : (d.external_ids || {}).imdb_id;
  if (/^tt\d+$/.test(imdb || '')) t.t = +imdb.slice(2);
  if (pay) t.e = 1;
  if (soon) t.w = soon;
  if (age) t.f = age;
  if (moods[id]) t.m = moods[id];
  if (fits[id]) t.an = fits[id];
  /* Von Disney oder Pixar selbst, nicht nur dort zu sehen: 2 Walt Disney Pictures, 3 Pixar, 6125 Walt Disney Animation Studios. */
  if (film && genres.includes(16) && (d.production_companies || []).some(c => [2, 3, 6125].includes(c.id))) t.dp = 1;
  if (film) { if (d.runtime) t.l = d.runtime; if (cinema && cinema > day(-120)) t.k1 = cinema; const home = dates([4, 6]); if (home && home > day(-60)) t.h1 = home; }
  else {
    const run = (d.episode_run_time || [])[0] || (d.last_episode_to_air || {}).runtime; if (run) t.l = run;
    t.s = d.number_of_seasons || 1;
    if (/ended|canceled/i.test(d.status || '')) t.q = 1;
    const fresh = (d.seasons || []).filter(s => s.season_number > 1 && s.air_date && s.air_date > day(-45)).sort((a, b) => a.air_date < b.air_date ? -1 : 1)[0];
    if (fresh) t.r = [fresh.season_number, fresh.air_date];
    /* Neueste begonnene Staffel: Nummer, erster Tag, letzte Folge bisher. */
    if (t.a === 'r') {
      const last = (d.seasons || []).filter(s => s.season_number > 0 && s.air_date && s.air_date <= TODAY).sort((a, b) => a.air_date < b.air_date ? 1 : -1)[0];
      if (last) t.st = [last.season_number, last.air_date, [d.last_air_date, last.air_date].filter(x => x && x <= TODAY).sort().pop()];
    }
  }

  const plan = planned[id] && planned[id].d > day(-45) ? planned[id] : null;
  if (plan) {
    if (!film && plan.s > 1) { t.r = [plan.s, plan.d]; if (plan.h && !on.includes(plan.h)) on.push(plan.h); }
    else if (plan.d > TODAY) { if (plan.h) t.w = plan.h; if (film) t.h1 = plan.d; else { t.d = plan.d; t.j = +plan.d.slice(0, 4); } }
  }

  /* Seit wann bei welchem Anbieter. Kommt ein Titel zum ersten Mal in die Liste, ist das unbekannt und bleibt leer. */
  const prior = was.get(id), since = {};
  if (prior) for (const h of on) { const s = (prior.x && prior.x[h]) || (prior.z.includes(h) ? '' : TODAY); if (s && s > day(-60)) since[h] = s; }
  if (Object.keys(since).length) t.x = since;

  if (!t.p || !t.n || !t.b && t.a !== 'r') return;
  if (!/[a-zà-ÿ0-9]/i.test(t.n)) return;
  const isNew = first > day(-60) || cinema > day(-45) || t.r || t.x, seen = on.length || pay;
  if (isNew && d.backdrop_path) t.u = d.backdrop_path;
  const known = d.popularity || 0;
  const good = t.a === 'r' ? on.length > 0 || isNew && known >= 2 : isNew ? known >= (soon ? 1.2 : 4) || t.c >= 20 : seen && (on.length ? t.c >= 30 && t.v >= 5.3 : t.c >= 300 && t.v >= 6.3);
  if (good || plan) out.push(t);
});
for (const id of failedIds) out.push(was.get(id));

/* ---------- Schreiben ---------- */

out.sort((a, b) => a.i < b.i ? -1 : 1);
const tally = out.reduce((m, t) => (m[t.a] = (m[t.a] || 0) + 1, m), {});
console.log('Fertig:', out.length, JSON.stringify(tally), 'Abfragen:', asked, 'gescheitert:', failed);
if (failed > 60 || out.length < 1500 || old && out.length < old.t.length * .7) { console.error('Das Ergebnis ist unvollständig, der alte Stand bleibt'); process.exit(1); }
const time = NOW.toISOString().slice(0, 16) + 'Z';
fs.mkdirSync('aus', { recursive: true });
fs.writeFileSync('aus/liste.json', JSON.stringify({ v: 1, u: time, t: out }));
fs.writeFileSync('aus/stand.json', JSON.stringify({ v: 1, u: time, n: out.length }));

/* Was noch keine Stimmung hat, das Wichtigste zuerst. Davon lebt die wöchentliche Durchsicht. */
const open = out.filter(t => !t.m || !t.an && t.u).sort((a, b) => (b.x || b.r || b.d > day(-60) ? 1e6 : 0) + b.c + b.y * 20 - ((a.x || a.r || a.d > day(-60) ? 1e6 : 0) + a.c + a.y * 20));
fs.writeFileSync('aus/offen.json', JSON.stringify(open.slice(0, 1500).map(t => ({ i: t.i, a: t.a, n: t.n, j: t.j, z: t.z.concat(t.w || []), b: t.b, k: t.k, f: t.f })), null, 0));
/* Für die Durchsicht: die ersten 260 offenen Titel und zum Nachschlagen die Kennungen aller Serien und Shows, dazu alles Neue. */
fs.writeFileSync('aus/arbeit.json', JSON.stringify({ offen: open.slice(0, 260).map(t => ({ i: t.i, a: t.a, n: t.n, j: t.j, z: t.z.concat(t.w || []), b: t.b, k: t.k, f: t.f })), kennungen: Object.fromEntries(out.filter(t => t.a !== 'f' || t.u).map(t => [t.i, t.n + ' (' + t.j + ')'])) }, null, 0));
console.log('liste.json:', Math.round(fs.statSync('aus/liste.json').size / 1024), 'KB, ohne Stimmung:', open.length);
