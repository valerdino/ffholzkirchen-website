// Erzeugt aus website/termine.csv für jeden kommenden Termin eine Kalenderdatei
// website/kalender/<JJJJMMTT>-<titel>.ics (für iPhone/iPad/Mac).
// Läuft automatisch in der GitHub Action (.github/workflows/pages.yml).
// Der Dateiname muss zur Funktion kalId() in website/index.html passen.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';

const csvPfad = process.argv[2] || 'website/termine.csv';
const ziel = process.argv[3] || 'website/kalender';

const parseCSV = text => {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i+1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === ';') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
};
const parseDate = s => {
  let m = s.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (m) return [+(m[3].length === 2 ? '20' + m[3] : m[3]), +m[2], +m[1]];
  m = s.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? [+m[1], +m[2], +m[3]] : null;
};
const pad = x => String(x).padStart(2, '0');
const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'termin';
const text = (s, max) => String(s || '').slice(0, max)
  .replace(/[\r\n]+/g, ' ').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m);
const tag = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;

const ics = ({ datum, zeit, titel, ort, info }) => {
  const d = new Date(Date.UTC(+datum.slice(0, 4), +datum.slice(4, 6) - 1, +datum.slice(6, 8)));
  let zeitraum;
  if (zeit) {
    const ende = new Date(d.getTime() + (+zeit.slice(0, 2) * 60 + +zeit.slice(2) + 120) * 60000);
    zeitraum = `DTSTART;TZID=Europe/Berlin:${datum}T${zeit}00\r\nDTEND;TZID=Europe/Berlin:${tag(ende)}T${pad(ende.getUTCHours())}${pad(ende.getUTCMinutes())}00`;
  } else {
    zeitraum = `DTSTART;VALUE=DATE:${datum}\r\nDTEND;VALUE=DATE:${tag(new Date(d.getTime() + 86400000))}`;
  }
  const jetzt = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FF Holzkirchen//Termine//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Berlin',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT', `UID:${datum}-${slug(titel)}@ff-holzkirchen-ufr.de`, `DTSTAMP:${jetzt}`, zeitraum,
    `SUMMARY:${text(titel, 200)}`, ort && `LOCATION:${text(ort, 200)}`, info && `DESCRIPTION:${text(info, 500)}`, 'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n') + '\r\n';
};

const [, ...rows] = parseCSV(readFileSync(csvPfad, 'utf8'));
const heute = new Date(); heute.setHours(0, 0, 0, 0);
rmSync(ziel, { recursive: true, force: true });
mkdirSync(ziel, { recursive: true });
let n = 0;
for (const [datum = '', uhrzeit = '', titel = '', ort = '', info = ''] of rows) {
  const d = parseDate(datum);
  if (!d || !titel.trim() || new Date(d[0], d[1] - 1, d[2]) < heute) continue;
  const z = /^(\d{1,2}):(\d{2})/.exec(uhrzeit.trim());
  const ymd = `${d[0]}${pad(d[1])}${pad(d[2])}`;
  writeFileSync(`${ziel}/${ymd}-${slug(titel.trim())}.ics`,
    ics({ datum: ymd, zeit: z ? pad(z[1]) + z[2] : '', titel: titel.trim(), ort: ort.trim(), info: info.trim() }));
  n++;
}
console.log(`${n} Kalenderdatei(en) erzeugt in ${ziel}`);
