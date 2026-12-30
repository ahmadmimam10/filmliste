/* Schaut nach, ob Tageslauf, Durchsicht und Qualitätsmanager gelaufen sind, startet den Tageslauf und schreibt aus, was los ist.   node kontrolle.mjs
   Läuft bei GitHub zweimal am Tag und nach jedem anderen Lauf (.github/workflows/kontrolle.yml). Das Ergebnis steht in zustand.json auf dem Zweig zustand. */
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const H = 3600000, tag = t => new Date(t).toISOString().slice(0, 10), stunden = (a, b) => Math.round((a - Date.parse(b)) / H);

/* Der letzte Termin der Durchsicht, montags, mittwochs und freitags um 18 Uhr deutscher Zeit, mit einer Dreiviertelstunde zum Arbeiten. */
export function faellig(jetzt) {
  for (let t = jetzt - .75 * H, i = 0; i < 200; i++, t -= H) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(t).map(x => [x.type, x.value]));
    if (['Mon', 'Wed', 'Fri'].includes(p.weekday) && p.hour === '18') return Math.floor(t / H) * H;
  }
}

/* laeufe und durchsichten: das Neueste zuerst, { start, stand: 'completed' oder anderes, ergebnis }. stand: { u, n } der veröffentlichten Liste. qm: Tag des letzten Eintrags. */
export function urteil({ jetzt, stand, laeufe, durchsichten, qm }) {
  const befunde = [], fertig = laeufe.filter(l => l.stand === 'completed' && !['cancelled', 'skipped'].includes(l.ergebnis)), laeuft = laeufe.some(l => l.stand !== 'completed');
  let reihe = 0; while (reihe < fertig.length && fertig[reihe].ergebnis !== 'success') reihe++;
  const heute = fertig.some(l => l.ergebnis === 'success' && tag(l.start) === tag(jetzt)), alter = stand ? stunden(jetzt, stand.u) : null;
  if (reihe) befunde.push('Der Tageslauf ist ' + (reihe === 1 ? 'beim letzten Mal' : reihe + '-mal hintereinander') + ' gescheitert.');
  if (alter === null) befunde.push('Die veröffentlichte Liste ist nicht erreichbar.');
  else if (alter > 36) befunde.push('Die veröffentlichte Liste ist ' + alter + ' Stunden alt.');
  const soll = faellig(jetzt), gut = durchsichten.find(l => l.ergebnis === 'success');
  if (!gut || Date.parse(gut.start) < soll) befunde.push('Die Durchsicht vom ' + tag(soll) + ' fehlt.');
  if (durchsichten[0] && durchsichten[0].stand === 'completed' && durchsichten[0].ergebnis !== 'success') befunde.push('Die letzte Durchsicht wurde nicht übernommen.');
  const still = qm ? Math.floor((Date.parse(tag(jetzt)) - Date.parse(qm)) / (24 * H)) : 99;
  if (still > 1) befunde.push('Der Qualitätsmanager hat sich seit ' + still + ' Tagen nicht gemeldet.');
  /* Höchstens drei Versuche hintereinander, danach alle sechs Stunden einer. */
  const start = !laeuft && (!heute || reihe > 0) && (reihe < 3 || stunden(jetzt, fertig[0].start) >= 6);
  const ruf = alter !== null && alter > 72 ? 'Die Filmliste ist seit ' + Math.round(alter / 24) + ' Tagen nicht mehr neu.' : still > 3 ? 'Der Qualitätsmanager läuft seit ' + still + ' Tagen nicht.' : '';
  return { befunde, start, ruf };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const REPO = process.env.GITHUB_REPOSITORY, api = async (weg, text) => { for (let i = 0; i < 4; i++) { const r = await fetch('https://api.github.com/repos/' + REPO + weg, { headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, Accept: 'application/vnd.github+json' } }).catch(() => null); if (r && r.ok) return text ? r.text() : r.json(); await new Promise(ok => setTimeout(ok, 3000 * (i + 1))); } if (text) return ''; throw new Error('GitHub antwortet nicht: ' + weg); };
  const kurz = r => ({ id: r.id, titel: r.display_title, start: r.created_at, stand: r.status, ergebnis: r.conclusion, durch: r.event });
  const hol = async (datei, zusatz) => (await api('/actions/workflows/' + datei + '/runs?per_page=12' + zusatz)).workflow_runs.map(kurz);
  const laeufe = (await hol('taeglich.yml', '&branch=main')).filter(l => l.titel !== 'Probe'), durchsichten = await hol('durchsicht.yml', ''), qualitaet = await hol('qualitaet.yml', '');
  const stand = await fetch('https://' + REPO.replace('/', '.github.io/') + '/stand.json?' + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null);
  const eintraege = JSON.parse(fs.readFileSync('qualitaet.json', 'utf8')), jetzt = Date.now();
  const u = urteil({ jetzt, stand, laeufe, durchsichten, qm: (eintraege[eintraege.length - 1] || {}).d });
  /* Bei Gescheitertem der Schritt und das Ende seines Protokolls, damit sich die Ursache ohne Anmeldung nachlesen lässt. */
  for (const l of [...laeufe, ...durchsichten, ...qualitaet].filter(l => l.ergebnis === 'failure' && jetzt - Date.parse(l.start) < 4 * 24 * H).slice(0, 6)) {
    const j = ((await api('/actions/runs/' + l.id + '/jobs')).jobs || []).find(j => j.conclusion === 'failure'); if (!j) continue;
    l.schritt = (j.steps.find(s => s.conclusion === 'failure') || {}).name;
    const zeilen = (await api('/actions/jobs/' + j.id + '/logs', true)).split('\n').map(z => z.replace(/^\S+Z /, '').trim()).filter(Boolean), da = zeilen.findIndex(z => /##\[error\]/.test(z));
    l.protokoll = zeilen.slice(Math.max(0, da - 14), da + 6).map(z => z.slice(0, 300));
  }
  fs.writeFileSync('zustand.json', JSON.stringify({ u: new Date(jetzt).toISOString(), liste: stand, ...u, tageslauf: laeufe, durchsicht: durchsichten, qualitaet }, null, 1));
  console.log(u.befunde.length ? u.befunde.join('\n') : 'Alles in Ordnung.'); console.log(u.start ? 'Der Tageslauf wird gestartet.' : 'Kein Start nötig.');
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'start=' + u.start + '\nruf=' + u.ruf + '\n');
}
