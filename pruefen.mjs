/* Prüft das Sammeln und die Übernahme der Durchsicht, ohne TMDB und ohne Schlüssel.   node pruefen.mjs
   node pruefen.mjs aus/liste.json   prüft eine fertige Liste, bevor sie veröffentlicht wird */
import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { faellig, urteil } from './kontrolle.mjs';
let gut = 0, schlecht = 0;
const pruefe = (was, ok, statt) => { if (ok) gut++; else { schlecht++; console.log('FEHLER: ' + was + (statt === undefined ? '' : '  (' + JSON.stringify(statt) + ')')); } };
const ende = () => { console.log(gut + ' Prüfungen in Ordnung, ' + schlecht + ' Fehler'); process.exit(schlecht ? 1 : 0); };

if (process.argv[2]) {
  const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), n = a => d.t.filter(t => t.a === a).length, heute = new Date().toISOString().slice(0, 10), vor = tage => new Date(Date.now() - tage * 864e5).toISOString().slice(0, 10);
  pruefe('Kopf stimmt', d.v === 1 && d.u.slice(0, 10) === heute, d.u);
  pruefe('Jeder Titel ist vollständig', d.t.every(t => /^[fs]\d+$/.test(t.i) && 'fsry'.includes(t.a) && t.n && t.p && [t.g, t.k, t.z].every(Array.isArray) && typeof t.v === 'number' && typeof t.c === 'number'), d.t.find(t => !(t.n && t.p && Array.isArray(t.g))));
  pruefe('Kein Titel doppelt', new Set(d.t.map(t => t.i)).size === d.t.length);
  pruefe('Genug von allem', n('f') > 4000 && n('s') > 1500 && n('r') > 40 && n('y') >= 5, { f: n('f'), s: n('s'), r: n('r'), y: n('y') });
  pruefe('Shows nur mit aktueller Staffel', d.t.filter(t => t.a === 'r').every(t => t.r && t.r[1] > vor(200) || t.d > vor(200) || t.st && (t.st[1] >= vor(185) || t.st[2] >= vor(32))));
  pruefe('Bekanntes ist dabei', ['s1668', 'f438631', 's91239'].every(i => d.t.some(t => t.i === i)), ['s1668', 'f438631', 's91239'].filter(i => !d.t.some(t => t.i === i)));
  pruefe('Bei jedem Titel steht, wo er läuft', d.t.filter(t => !t.z.length && !t.e && !t.w && !t.k1 && !t.zu && !t.nix && !t.h1).length < d.t.length * .05, d.t.filter(t => !t.z.length && !t.e && !t.w && !t.k1 && !t.zu && !t.nix && !t.h1).length);
  ende();
}

/* ---------- Ein nachgebautes TMDB ---------- */

const tag = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), DE = (o = {}) => ({ results: { DE: o } }), nf = { flatrate: [{ provider_name: 'Netflix' }] };
const film = (id, o) => ({ id, title: 'Film ' + id, overview: 'Eine Geschichte über zwei Menschen.', poster_path: '/f' + id + '.jpg', backdrop_path: '/b.jpg', genres: [{ id: 18 }], release_date: '2015-05-05', runtime: 104, vote_average: 7.3, vote_count: 900, popularity: 12, original_language: 'en', origin_country: ['US'], imdb_id: 'tt00' + id, 'watch/providers': DE(nf), keywords: { keywords: [] }, release_dates: { results: [] }, production_companies: [], ...o });
const folgen = (...m) => ({ episodes: m.map(runtime => ({ runtime })) }), staffel = (n, d, o) => ({ season_number: n, air_date: d, ...o });
const serie = (id, o) => ({ id, name: 'Serie ' + id, overview: 'Eine Geschichte in vielen Folgen.', poster_path: '/s' + id + '.jpg', genres: [{ id: 18 }], first_air_date: '2016-01-01', last_air_date: '2018-01-01', vote_average: 7.6, vote_count: 300, popularity: 9, original_language: 'en', origin_country: ['US'], number_of_seasons: 2, episode_run_time: [], networks: [], status: 'Ended', seasons: [staffel(1, '2016-01-01'), staffel(2, '2017-01-01')], 'watch/providers': DE(nf), keywords: { results: [] }, content_ratings: { results: [] }, external_ids: { imdb_id: 'tt10' + id }, ...o });
const show = (id, seasons, last, o) => serie(id, { name: 'Show ' + id, genres: [{ id: 10764 }], seasons, last_air_date: last, first_air_date: seasons[0].air_date, ...o });
const FILME = [...Array.from({ length: 12 }, (_, i) => film(100 + i)), film(201, { 'watch/providers': DE({ rent: [{ provider_name: 'Apple TV Store' }] }) }), film(202, { 'watch/providers': DE() }), film(203, { 'watch/providers': DE(), vote_average: 6.4 }), film(204, { 'watch/providers': DE({ flatrate: [{ provider_name: 'ARTHAUS+ Amazon Channel' }] }) }), film(205, { overview: '' }), film(206, { vote_average: 4.4 }), film(207, { release_date: '1972-03-14' })];
const SERIEN = [serie(301, { last_episode_to_air: { runtime: 48 }, 'season/1': folgen(22, 23, 22, 45), 'season/2': folgen(22, 22) }), serie(302, { last_episode_to_air: { runtime: 72 }, 'season/1': folgen(58, 61, 59) }), serie(303, { episode_run_time: [50] }), serie(304, { genres: [{ id: 10767 }] }),
  show(401, [staffel(1, '2020-01-01'), staffel(11, tag(-60), { poster_path: '/elf.jpg', overview: 'In der elften Staffel ziehen wieder zwanzig Singles in die Kabinen und verlieben sich, ohne sich zu sehen.' })], tag(-35)), show(402, [staffel(1, '2015-01-01'), staffel(4, tag(-300))], tag(-240)), show(403, [staffel(1, '2015-01-01'), staffel(5, tag(-400)), staffel(6, tag(30))], tag(-350)), show(404, [staffel(9, tag(-250))], tag(-3)), show(405, [staffel(2, tag(-20))], tag(-6), { 'watch/providers': DE() }), show(406, [staffel(17, '2017-02-14'), staffel(18, '2050-12-01')], '2017-05-09')];
const TUBE = [show(501, [staffel(1, '2024-06-16'), staffel(3, tag(-250))], tag(-200), { name: 'The Race', 'watch/providers': DE({ free: [{ provider_name: 'Joyn' }] }), origin_country: ['DE'], networks: [{ name: 'YouTube' }] }), show(502, [staffel(1, tag(-50))], tag(-10), { name: 'Neu bei YouTube', 'watch/providers': DE(), origin_country: ['DE'], networks: [{ name: 'YouTube' }] })];
let lage = {}, zahl = 0;
const tmdb = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), p = u.pathname, raus = (s, b) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(typeof b === 'string' ? b : JSON.stringify(b)); };
  zahl++;
  if (lage.schluessel) return raus(401, {});
  if (lage.tot) return raus(500, {});
  if (lage.wackelt && zahl % 3 === 0) return raus(zahl % 2 ? 500 : 429, {});
  if (lage.halb && zahl % 4 === 0) return raus(200, '{"results":[{"id":1');
  if (lage.weg && zahl % 5 === 0) return r.destroy();
  if (p.startsWith('/watch/providers')) return raus(200, { results: [{ provider_id: 8, provider_name: 'Netflix' }, { provider_id: 9, provider_name: 'Amazon Prime Video' }] });
  if (p === '/discover/movie') return raus(200, { results: lage.leer ? [] : FILME, total_pages: 1, total_results: FILME.length });
  if (p === '/discover/tv') { const g = u.searchParams.get('with_genres'), l = u.searchParams.get('with_networks') === '247' ? TUBE : g === '10764' ? SERIEN.filter(s => s.id > 400) : SERIEN.filter(s => s.id < 400); return raus(200, { results: lage.leer ? [] : l, total_pages: 1, total_results: l.length }); }
  const m = /^\/(movie|tv)\/(\d+)$/.exec(p), d = m && (m[1] === 'movie' ? FILME : [...SERIEN, ...TUBE]).find(x => x.id === +m[2]);
  if (lage.einzeln && m && +m[2] === lage.einzeln) return raus(500, {});
  return d ? raus(200, d) : raus(404, {});
});
await new Promise(ok => tmdb.listen(0, '127.0.0.1', ok));
const HIER = path.dirname(fileURLToPath(import.meta.url)), URL_ = 'http://127.0.0.1:' + tmdb.address().port, ORTE = [];
function ort(dateien = {}) {
  const o = fs.mkdtempSync(path.join(os.tmpdir(), 'filmliste-')); ORTE.push(o);
  const alle = { 'stimmung.json': { f100: '300210002' }, 'anlass.json': { f100: 'ml' }, 'texte.json': {}, 'termine.json': {}, 'youtube.json': { ja: { s501: { k: 'Dave', m: '210003213', an: 'fl' } }, nein: [] }, ...dateien };
  for (const [n, d] of Object.entries(alle)) fs.writeFileSync(path.join(o, n), typeof d === 'string' ? d : JSON.stringify(d));
  return o;
}
const laufe = (skript, o, env = {}) => new Promise(ok => { const k = spawn(process.execPath, [path.join(HIER, skript)], { cwd: o, env: { ...process.env, TMDB_KEY: 'x', TMDB_URL: URL_, PAUSE: '0', MINDESTENS: '5', VORHER: '', ...env } }); let text = ''; k.stdout.on('data', d => text += d); k.stderr.on('data', d => text += d); k.on('close', code => ok({ code, text, liste: fs.existsSync(path.join(o, 'aus/liste.json')) ? JSON.parse(fs.readFileSync(path.join(o, 'aus/liste.json'), 'utf8')) : null, o })); });
const hole = async (l, dateien, env) => { lage = l; zahl = 0; const r = await laufe('holen.mjs', ort(dateien), env); lage = {}; return r; };
const von = (r, i) => r.liste && r.liste.t.find(t => t.i === i);

/* ---------- Ein gewöhnlicher Tag ---------- */

const normal = await hole({}), N = i => von(normal, i);
pruefe('Läuft durch und schreibt alle vier Dateien', normal.code === 0 && ['liste', 'stand', 'offen', 'arbeit'].every(n => fs.existsSync(path.join(normal.o, 'aus', n + '.json'))), normal.text.slice(-300));
pruefe('Folgenlänge ist die übliche, nicht die des Finales', N('s301')?.l === 22 && N('s302')?.l === 59 && N('s303')?.l === 50, [N('s301')?.l, N('s302')?.l, N('s303')?.l]);
pruefe('Show mit Staffel vom letzten halben Jahr ist dabei, mit Plakat und Text der Staffel', N('s401')?.st[0] === 11 && N('s401').p === '/elf.jpg' && /elften/.test(N('s401').b), N('s401'));
pruefe('Show mit alter Staffel fehlt', !N('s402') && !N('s406'));
pruefe('Angekündigte Staffel zählt', N('s403')?.r[0] === 6, N('s403'));
pruefe('Lange laufende Staffel bleibt, solange Folgen kommen', !!N('s404'));
pruefe('Show, die hier nirgends läuft, fehlt', !N('s405'));
pruefe('Ausgesuchte YouTube-Serie ist dabei, auch ohne neue Staffel', N('s501')?.a === 'y' && N('s501').z[0] === 'yt' && N('s501').an === 'fl' && N('s501').ka === 'Dave', N('s501'));
pruefe('Neues bei YouTube kommt nicht von selbst hinein, sondern aufs Arbeitsblatt', !N('s502') && JSON.parse(fs.readFileSync(path.join(normal.o, 'aus/arbeit.json'), 'utf8')).youtube.some(t => t.i === 's502'));
pruefe('Leihen, Zusatzkanal und nirgends sind gekennzeichnet', N('f201')?.e === 1 && N('f202')?.nix === 1 && N('f204')?.zu === 'ARTHAUS+', [N('f201')?.e, N('f202')?.nix, N('f204')?.zu]);
pruefe('Mittelmäßiges, das nirgends läuft, Schlechtes und Titel ohne Text fehlen', !N('f203') && !N('f206') && !N('f205'));
pruefe('Klassiker sind dabei', !!N('f207'));
pruefe('Talkshows fehlen', !N('s304'));
pruefe('Einschätzung und Anlässe hängen am Titel', N('f100')?.m === '300210002' && N('f100').an === 'ml');

/* ---------- Pannen ---------- */

const [stoer, halb, weg] = [await hole({ wackelt: 1 }), await hole({ halb: 1 }), await hole({ weg: 1 })];
for (const [was, r] of [['Jede dritte Anfrage scheitert', stoer], ['Jede vierte Antwort ist abgeschnitten', halb], ['Verbindung reißt ab', weg]]) pruefe(was + ': Liste trotzdem vollständig', r.code === 0 && r.liste.t.length === normal.liste.t.length, [r.code, r.liste?.t.length, r.text.slice(-200)]);
const [zu, tot, leer] = [await hole({ schluessel: 1 }), await hole({ tot: 1 }), await hole({ leer: 1 })];
for (const [was, r] of [['Schlüssel ungültig', zu], ['TMDB ganz aus', tot], ['TMDB liefert nichts', leer]]) pruefe(was + ': Abbruch, nichts wird geschrieben', r.code !== 0 && !r.liste, [r.code, !!r.liste]);
const alt = JSON.parse(JSON.stringify(normal.liste)), altDatei = path.join(normal.o, 'alt.json');
fs.writeFileSync(altDatei, JSON.stringify({ ...alt, t: alt.t.map(t => t.i === 'f101' ? { ...t, z: ['pv'] } : t) }));
const folge = await hole({ einzeln: 102 }, {}, { VORHER: altDatei });
pruefe('Neu bei einem Dienst bekommt das Datum von heute', von(folge, 'f101')?.x?.nf === tag(0), von(folge, 'f101')?.x);
pruefe('Einen Titel, den TMDB gerade nicht hergibt, behält die Liste', !!von(folge, 'f102'));
fs.writeFileSync(altDatei, JSON.stringify({ ...alt, t: Array.from({ length: 90 }, (_, i) => ({ ...alt.t[0], i: 'f9' + i })) }));
const schrumpf = await hole({}, {}, { VORHER: altDatei });
pruefe('Schrumpft die Liste um mehr als ein Drittel, bleibt die alte', schrumpf.code !== 0 && !schrumpf.liste);
const ohne = await hole({}, {}, { VORHER: 'http://127.0.0.1:1/liste.json' });
pruefe('Letzter Stand nicht erreichbar: Abbruch statt Gedächtnisverlust', ohne.code !== 0 && !ohne.liste);
const plan = await hole({}, { 'termine.json': { s402: { s: 5, d: tag(-3), h: 'rt', q: 'https://x' }, s401: { s: 12, d: tag(40), h: 'nf', q: 'https://x' } } });
pruefe('Nachgetragener Start zählt, bevor TMDB ihn kennt', von(plan, 's402')?.st[0] === 5 && von(plan, 's401')?.r[0] === 12, [von(plan, 's402')?.st, von(plan, 's401')?.r]);

/* ---------- Durchsicht übernehmen ---------- */

const sicht = async (neu, env) => { const o = ort(), da = { stimmung: { f100: '300210002', f101: '111111111' }, anlass: { f100: 'ml', f101: '-' }, texte: { f101: 'Ein Text.' }, termine: { s401: { s: 12, d: '2027-01-20', h: 'nf', q: 'https://dwdl.de/x' } }, youtube: { ja: { s501: { k: 'Dave' }, s502: { an: 'f' } }, nein: ['s503'] }, ...neu }; for (const [n, d] of Object.entries(da)) fs.writeFileSync(path.join(o, 'neu-' + n + '.json'), typeof d === 'string' ? d : JSON.stringify(d)); const r = await laufe('uebernehmen.mjs', o, env), lies = n => JSON.parse(fs.readFileSync(path.join(o, n + '.json'), 'utf8')); return { ...r, s: lies('stimmung'), y: lies('youtube'), p: lies('termine') }; };
const okay = await sicht({});
pruefe('Gute Durchsicht wird übernommen', okay.code === 0 && okay.s.f101 === '111111111' && okay.y.ja.s502 && okay.y.nein[0] === 's503' && okay.p.s401, okay.text.slice(-300));
const eigen = await sicht({ stimmung: { f100: '000000000', f101: '111111111' } });
pruefe('Was auf main steht, überschreibt die Durchsicht nicht', eigen.code === 0 && eigen.s.f100 === '300210002');
for (const [was, neu] of [['falsche Ziffern', { stimmung: { f100: '300210002', f101: '1111111119' } }], ['fremder Buchstabe', { anlass: { f101: 'xyz' } }], ['Adresse im Text', { texte: { f101: 'Siehe https://x.y' } }], ['Termin ohne Quelle', { termine: { s401: { d: '2027-01-20' } } }], ['unmögliches Datum', { termine: { s401: { d: '2027-13-45', q: 'https://x' } } }], ['kaputte Datei', { texte: '{"f101": "Ein' }], ['Befehl statt Kanal', { youtube: { ja: { s501: { k: '<script>' } }, nein: [] } }], ['fremdes Feld', { youtube: { ja: { s501: { url: 'x' } }, nein: [] } }]]) {
  const r = await sicht(neu); pruefe('Durchsicht mit Fehler (' + was + ') wird ganz abgelehnt', r.code !== 0 && Object.keys(r.s).length === 1, [r.code, Object.keys(r.s).length]);
}

/* ---------- Kontrolle und Qualitätsmanager ---------- */

const korr = await sicht({ stimmung: { f100: '000000000', f101: '111111111' } }, { KORREKTUR: '1' });
pruefe('Der Qualitätsmanager darf eine Einschätzung berichtigen', korr.code === 0 && korr.s.f100 === '000000000', korr.text.slice(-200));
{
  const o = ort({ 'stimmung.json': Object.fromEntries(Array.from({ length: 70 }, (_, i) => ['f' + (1000 + i), '111111111'])) });
  for (const n of ['anlass', 'texte', 'termine']) fs.writeFileSync(path.join(o, 'neu-' + n + '.json'), '{}');
  fs.writeFileSync(path.join(o, 'neu-youtube.json'), '{"ja":{},"nein":[]}'); fs.writeFileSync(path.join(o, 'neu-stimmung.json'), JSON.stringify(Object.fromEntries(Array.from({ length: 70 }, (_, i) => ['f' + (1000 + i), '222222222']))));
  const r = await laufe('uebernehmen.mjs', o, { KORREKTUR: '1' }); pruefe('Aber nicht 70 auf einmal', r.code !== 0 && /Zu viel/.test(r.text), r.text.slice(-200));
}
const eintrag = async (...neu) => { const alt = [{ d: tag(-1), ok: true, t: 'Alles gut.' }], o = ort({ 'qualitaet.json': alt, 'neu-qualitaet.json': [...alt, ...neu] }), aus = path.join(o, 'ausgabe'); fs.writeFileSync(aus, ''); const r = await laufe('qualitaet.mjs', o, { GITHUB_OUTPUT: aus }); return { ...r, aus: fs.readFileSync(aus, 'utf8'), n: JSON.parse(fs.readFileSync(path.join(o, 'qualitaet.json'), 'utf8')).length }; };
const [e1, e2] = [await eintrag({ d: tag(0), ok: true, t: 'Alles gelaufen.' }), await eintrag({ d: tag(0), ok: false, t: 'TMDB nimmt den Schlüssel nicht an.', start: true, an: 'Bitte einen neuen Schlüssel eintragen.' })];
pruefe('Eintrag wird angehängt', e1.code === 0 && e1.n === 2 && /start=false\nan=\nzu=false/.test(e1.aus), [e1.text, e1.aus]);
pruefe('Neustart und Meldung kommen an', e2.code === 0 && /start=true\nan=Bitte einen neuen/.test(e2.aus), [e2.text, e2.aus]);
for (const [was, ...neu] of [['kein neuer'], ['zwei neue', { d: tag(0), ok: true, t: 'A' }, { d: tag(0), ok: true, t: 'B' }], ['Adresse im Text', { d: tag(0), ok: true, t: 'Siehe https://x.y' }], ['zweite Zeile in der Meldung', { d: tag(0), ok: true, t: 'A', an: 'x\nstart=true' }], ['fremdes Feld', { d: tag(0), ok: true, t: 'A', url: 'x' }], ['falscher Tag', { d: '2020-01-01', ok: true, t: 'A' }]]) { const r = await eintrag(...neu); pruefe('Eintrag mit Fehler (' + was + ') wird abgelehnt', r.code !== 0 && r.n === 1, r.text.slice(-200)); }

/* Mittwoch, 30.12.2026, 19 Uhr in Deutschland. */
const J = Date.parse('2026-12-30T18:00:00Z'), vorStd = h => new Date(J - h * 3600000).toISOString(), lauf = (h, ergebnis = 'success', stand = 'completed') => ({ start: vorStd(h), stand, ergebnis }), lageVon = o => urteil({ jetzt: J, stand: { u: vorStd(7), n: 1 }, laeufe: [lauf(7), lauf(31)], durchsichten: [lauf(.8)], qm: '2026-12-29', ...o });
pruefe('Fälliger Termin der Durchsicht, im Winter und im Sommer', new Date(faellig(J)).toISOString() === '2026-12-30T17:00:00.000Z' && new Date(faellig(J - 3600000)).toISOString() === '2026-12-28T17:00:00.000Z' && new Date(faellig(Date.parse('2026-07-04T12:00:00Z'))).toISOString() === '2026-07-03T16:00:00.000Z', new Date(faellig(J)).toISOString());
pruefe('Alles gelaufen: nichts zu tun', (u => !u.befunde.length && !u.start && !u.ruf)(lageVon({})), lageVon({}));
pruefe('Noch keine Liste von heute: starten', (u => u.start && !u.befunde.length)(lageVon({ laeufe: [lauf(31)], stand: { u: vorStd(31), n: 1 } })));
pruefe('Läuft gerade: nicht noch einmal starten', !lageVon({ laeufe: [lauf(.1, null, 'in_progress'), lauf(31)] }).start);
pruefe('Einmal gescheitert: neu starten und vermerken', (u => u.start && u.befunde.length === 1 && !u.ruf)(lageVon({ laeufe: [lauf(.2, 'failure'), lauf(7)] })));
pruefe('Dreimal hintereinander gescheitert: erst nach sechs Stunden wieder', !lageVon({ laeufe: [lauf(.2, 'failure'), lauf(.5, 'failure'), lauf(1, 'timed_out'), lauf(31)] }).start && lageVon({ laeufe: [lauf(6.6, 'failure'), lauf(7, 'failure'), lauf(8, 'failure'), lauf(31)] }).start);
pruefe('Abgebrochenes zählt nicht als Fehler', (u => !u.start && !u.befunde.length)(lageVon({ laeufe: [lauf(.2, 'cancelled'), lauf(7)] })));
pruefe('Fehlende und abgelehnte Durchsicht fallen auf', lageVon({ durchsichten: [lauf(40)] }).befunde.length === 1 && lageVon({ durchsichten: [lauf(.8, 'failure'), lauf(48)] }).befunde.length === 2 && lageVon({ durchsichten: [] }).befunde.length === 1);
pruefe('Alte oder unerreichbare Liste fällt auf, der Besitzer wird erst nach drei Tagen gerufen', (u => u.befunde.length === 1 && !u.ruf)(lageVon({ stand: { u: vorStd(50), n: 1 } })) && /Tagen nicht mehr neu/.test(lageVon({ stand: { u: vorStd(90), n: 1 } }).ruf) && lageVon({ stand: null }).befunde.length === 1);
pruefe('Schweigt der Qualitätsmanager, fällt auch das auf', !lageVon({ qm: '2026-12-29' }).befunde.length && (u => u.befunde.length === 1 && !u.ruf)(lageVon({ qm: '2026-12-27' })) && /läuft seit 4 Tagen nicht/.test(lageVon({ qm: '2026-12-26' }).ruf));

for (const o of ORTE) fs.rmSync(o, { recursive: true, force: true });
ende();
