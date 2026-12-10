// Liefert einen einzelnen Termin als Kalenderdatei (.ics).
// iPhone und Mac öffnen die Datei direkt im Kalender, wenn sie von einer echten Adresse kommt.
// Aufruf: /termin.ics?titel=...&datum=JJJJMMTT&zeit=HHMM&ort=...&info=...

const text = (s, max) => String(s || '').slice(0, max)
  .replace(/[\r\n]+/g, ' ')
  .replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m);

const pad = x => String(x).padStart(2, '0');
const tag = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;

export default async (req) => {
  const p = new URL(req.url).searchParams;
  const datum = p.get('datum') || '', zeit = p.get('zeit') || '';
  const titel = text(p.get('titel'), 200);
  if (!/^\d{8}$/.test(datum) || !titel || (zeit && !/^\d{4}$/.test(zeit))) {
    return new Response('Ungültiger Termin', { status: 400 });
  }
  const d = new Date(Date.UTC(+datum.slice(0, 4), +datum.slice(4, 6) - 1, +datum.slice(6, 8)));
  let zeitraum;
  if (zeit) {
    const ende = new Date(d.getTime() + (+zeit.slice(0, 2) * 60 + +zeit.slice(2) + 120) * 60000);
    zeitraum = `DTSTART;TZID=Europe/Berlin:${datum}T${zeit}00\r\nDTEND;TZID=Europe/Berlin:${tag(ende)}T${pad(ende.getUTCHours())}${pad(ende.getUTCMinutes())}00`;
  } else {
    zeitraum = `DTSTART;VALUE=DATE:${datum}\r\nDTEND;VALUE=DATE:${tag(new Date(d.getTime() + 86400000))}`;
  }
  const ort = text(p.get('ort'), 200), info = text(p.get('info'), 500);
  const jetzt = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FF Holzkirchen//Termine//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Berlin',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT', `UID:${datum}-${encodeURIComponent(titel).slice(0, 40)}@ff-holzkirchen-ufr.de`, `DTSTAMP:${jetzt}`, zeitraum,
    `SUMMARY:${titel}`, ort && `LOCATION:${ort}`, info && `DESCRIPTION:${info}`, 'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="termin.ics"',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};

export const config = { path: '/termin.ics' };
