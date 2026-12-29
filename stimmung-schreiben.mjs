/* Nimmt Zeilen „<Kennung> <neun Ziffern> <Anlässe>“ und trägt sie in stimmung.json und anlass.json ein. Die Anlässe dürfen fehlen, „-“ heißt: zu keinem.
     node stimmung-schreiben.mjs <datei>
   Ziffern von 0 (gar nicht) bis 3 (sehr): leicht, dunkel, gewalt, liebe, sexy, spannung, schoen, billig, seele. */
import fs from 'node:fs';
const alt = JSON.parse(fs.readFileSync('stimmung.json', 'utf8')), text = fs.readFileSync(process.argv[2], 'utf8');
const anlass = fs.existsSync('anlass.json') ? JSON.parse(fs.readFileSync('anlass.json', 'utf8')) : {};
let neu = 0, falsch = [];
for (const zeile of text.split(/\r?\n/)) {
  if (!zeile.trim()) continue;
  const m = /^([fs]\d+)\s+([0-3]{9})(?:\s+([mnhlkswrfe]{1,3}|-))?$/.exec(zeile.trim());
  if (!m) { falsch.push(zeile); continue; }
  if (alt[m[1]] !== m[2]) neu++;
  alt[m[1]] = m[2];
  if (m[3]) anlass[m[1]] = m[3];
}
if (falsch.length) { console.error('Nicht lesbar, nichts gespeichert:\n' + falsch.slice(0, 10).join('\n')); process.exit(1); }
const sortiert = Object.fromEntries(Object.entries(alt).sort((a, b) => a[0][0] === b[0][0] ? a[0].slice(1) - b[0].slice(1) : a[0] < b[0] ? -1 : 1));
fs.writeFileSync('stimmung.json', '{\n' + Object.entries(sortiert).map(([k, v]) => `"${k}":"${v}"`).join(',\n') + '\n}\n');
console.log(neu + ' neu oder geändert, ' + Object.keys(sortiert).length + ' insgesamt');
fs.writeFileSync('anlass.json', '{\n' + Object.entries(anlass).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => `"${k}":"${v}"`).join(',\n') + '\n}\n');
