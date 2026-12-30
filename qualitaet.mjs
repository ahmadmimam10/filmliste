/* Prüft den neuen Eintrag des Qualitätsmanagers und hängt ihn an qualitaet.json an.   node qualitaet.mjs
   Erwartet neben qualitaet.json von main die neue Fassung als neu-qualitaet.json. Ein Eintrag:
   { "d": Tag, "ok": alles in Ordnung, "t": was war und was getan wurde, "start": Liste neu holen, "an": was nur der Besitzer kann, "zu": die Meldung an ihn ist erledigt }. */
import fs from 'node:fs';
const halt = text => { throw new Error(text); }, lies = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const alt = lies('qualitaet.json'), neu = lies('neu-qualitaet.json');
if (!Array.isArray(neu)) halt('qualitaet.json ist keine Liste');
const da = new Set(alt.map(e => JSON.stringify(e))), dazu = neu.filter(e => !da.has(JSON.stringify(e)));
if (dazu.length !== 1) halt('Genau ein neuer Eintrag je Durchgang, hier ' + dazu.length);
const e = dazu[0], text = (x, n) => typeof x === 'string' && x.length > 0 && x.length <= n && !/[<>@`\r\n]|https?:/.test(x);
if (e !== neu[neu.length - 1]) halt('Der neue Eintrag gehört ans Ende');
if (!/^20\d\d-\d\d-\d\d$/.test(e.d) || Math.abs(Date.parse(e.d) - Date.now()) > 2 * 864e5) halt('Falscher Tag: ' + e.d);
if (typeof e.ok !== 'boolean' || !text(e.t, 900) || e.an !== undefined && !text(e.an, 600)) halt('Eintrag unvollständig, zu lang oder mit fremden Zeichen');
if (['start', 'zu'].some(k => e[k] !== undefined && e[k] !== true) || Object.keys(e).some(k => !['d', 'ok', 't', 'start', 'an', 'zu'].includes(k))) halt('Unbekanntes Feld');
fs.writeFileSync('qualitaet.json', '[\n' + [...alt, e].slice(-200).map(x => JSON.stringify(x)).join(',\n') + '\n]\n'); fs.rmSync('neu-qualitaet.json');
console.log(e.d + (e.ok ? ' in Ordnung: ' : ' nicht in Ordnung: ') + e.t);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, 'start=' + !!e.start + '\nan=' + (e.an || '') + '\nzu=' + !!e.zu + '\n');
