/* Prüft die Dateien einer Durchsicht und führt sie mit dem Stand auf main zusammen.   node uebernehmen.mjs
   Erwartet neben den Dateien von main die neuen als neu-stimmung.json und so weiter. Stimmt etwas nicht, bricht es ab, und nichts wird übernommen.
   Mit KORREKTUR=1 (Qualitätsmanager) gilt bei Titeln, die es schon gibt, die neue Angabe, höchstens 60 auf einmal. */
import fs from 'node:fs';
const lies = f => JSON.parse(fs.readFileSync(f, 'utf8')), halt = text => { throw new Error(text); }, eintraege = (f, d) => d && typeof d === 'object' && !Array.isArray(d) ? Object.entries(d) : halt(f + ' ist keine Zuordnung');
const TITEL = /^[fs]\d+$/, SERIE = /^s\d+$/, ZIFFERN = /^[0-3]{9}$/, ANLASS = /^([mnhlkswrfe]{1,3}|-)$/, HAUS = ['nf', 'pv', 'rt', 'di', 'hb', 'ap', 'wo', 'pa', 'jo', 'ar', 'zd', 'at'];

const s = lies('neu-stimmung.json'), a = lies('neu-anlass.json'), t = lies('neu-texte.json'), p = lies('neu-termine.json'), y = lies('neu-youtube.json');
for (const [k, v] of eintraege('stimmung.json', s)) if (!TITEL.test(k) || !ZIFFERN.test(v)) halt('stimmung.json: ' + k + ' ' + v);
for (const [k, v] of eintraege('anlass.json', a)) if (!TITEL.test(k) || !ANLASS.test(v)) halt('anlass.json: ' + k + ' ' + v);
for (const [k, v] of eintraege('texte.json', t)) if (!TITEL.test(k) || typeof v !== 'string' || v.length > 700 || /[<>]|https?:/.test(v)) halt('texte.json: ' + k);
for (const [k, v] of eintraege('termine.json', p)) if (!TITEL.test(k) || !v || !/^20\d\d-\d\d-\d\d$/.test(v.d) || isNaN(new Date(v.d)) || (v.h && !HAUS.includes(v.h)) || (v.s !== undefined && !(v.s >= 1 && v.s <= 80)) || !/^https:\/\//.test(v.q || '')) halt('termine.json: ' + k);
for (const [k, v] of eintraege('youtube.json', y.ja)) if (!SERIE.test(k) || !v || (v.k !== undefined && (typeof v.k !== 'string' || v.k.length > 40 || /[<>]|https?:/.test(v.k))) || (v.m && !ZIFFERN.test(v.m)) || (v.an && !ANLASS.test(v.an)) || Object.keys(v).some(x => !['k', 'm', 'an'].includes(x))) halt('youtube.json: ' + k);
if (!Array.isArray(y.nein) || y.nein.some(k => !SERIE.test(k))) halt('youtube.json: nein');

const alt = { s: lies('stimmung.json'), a: lies('anlass.json'), t: lies('texte.json'), y: lies('youtube.json') };
if (Object.keys(s).length < Object.keys(alt.s).length - 60) halt('Es fehlen Einschätzungen');
if (Object.keys(y.ja).length < Object.keys(alt.y.ja).length - 5) halt('Es fehlen YouTube-Serien');
const zeilen = o => '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n';
const KORREKTUR = process.env.KORREKTUR === '1', geaendert = ['s', 'a', 't'].reduce((n, k) => n + Object.keys(alt[k]).filter(i => ({ s, a, t })[k][i] !== undefined && ({ s, a, t })[k][i] !== alt[k][i]).length, 0);
if (KORREKTUR && geaendert > 60) halt('Zu viel auf einmal geändert: ' + geaendert);
const zusammen = (neu, da) => KORREKTUR ? { ...da, ...neu } : { ...neu, ...da };
/* Was inzwischen auf main dazukam, bleibt erhalten. */
fs.writeFileSync('stimmung.json', zeilen(zusammen(s, alt.s)));
fs.writeFileSync('anlass.json', zeilen(zusammen(a, alt.a)));
fs.writeFileSync('texte.json', zeilen(zusammen(t, alt.t)));
fs.writeFileSync('termine.json', zeilen(p));
fs.writeFileSync('youtube.json', '{"ja":' + zeilen(y.ja) + ',"nein":' + JSON.stringify([...new Set([...alt.y.nein, ...y.nein])].filter(k => !y.ja[k])) + '}\n');
for (const f of ['stimmung', 'anlass', 'texte', 'termine', 'youtube']) fs.rmSync('neu-' + f + '.json');
console.log(Object.keys(s).filter(k => !alt.s[k]).length + ' neue Einschätzungen, ' + Object.keys(t).length + ' Texte, ' + Object.keys(p).length + ' Termine, ' + Object.keys(y.ja).length + ' YouTube-Serien');
