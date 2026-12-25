// Turns timetable text or JSON into ElectiveIQ sections. No DOM, so it runs in the browser and in Node.
const DAYS = ['M', 'T', 'W', 'TH', 'F', 'S'];

/** "M W 5 Th 10" -> [{d:0,h:5},{d:2,h:5},{d:3,h:10}] */
export function parseSlots(text) {
  const out = []; let days = [], hours = [];
  const flush = () => { for (const d of days) for (const h of hours) out.push({ d, h }); };
  for (const tok of String(text || '').toUpperCase().match(/TH|[MTWFS]|\d+/g) || []) {
    if (/\d/.test(tok)) { const h = +tok; if (h >= 1 && h <= 12) hours.push(h); }
    else { if (hours.length) { flush(); days = []; hours = []; } days.push(DAYS.indexOf(tok)); }
  }
  flush();
  return out;
}

/** One section per line: courseNo|title|L P U|section|instructor|room|days and hours|midsem|compre */
export function parseRows(text) {
  const map = new Map(), errors = [];
  String(text).split('\n').forEach((line, i) => {
    line = line.trim(); if (!line || line.startsWith('#')) return;
    const f = line.split('|').map(s => s.trim());
    if (f.length < 7 || !/^[A-Z]{2,4} [A-Z]\d{3}[A-Z]?$/.test(f[0]) || !/^[LTP]\d+/.test(f[3])) { errors.push(`Line ${i + 1} is not in the expected format`); return; }
    const [no, title, lpu, sec, instructor, room, when, mid, compre] = f;
    const slots = parseSlots(when);
    if (!slots.length) errors.push(`Line ${i + 1}: no class hours found for ${no} ${sec}`);
    if (!map.has(no)) {
      const [L, P, U] = lpu.split(/\s+/).map(x => (/^\d+$/.test(x) ? +x : null));
      map.set(no, { no, title, L, P, U, sections: [], midsem: null, compre: null });
    }
    const c = map.get(no);
    c.midsem ||= mid || null; c.compre ||= compre || null;
    c.sections.push({ id: sec, kind: sec[0], instructor, room, slots });
  });
  return { courses: [...map.values()], errors };
}

/** Accepts the JSON shape used by student timetable tools: {courses:{"CS F211":{course_name,units,sections:{L1:{instructor,schedule:[{room,days,hours}]}}}}} */
export function parseTimetableJson(json) {
  const src = json.courses || json, courses = [], errors = [];
  for (const [no, c] of Object.entries(src)) {
    if (!c || typeof c.sections !== 'object') { errors.push(`${no}: no sections`); continue; }
    const ex = (c.exams_iso || c.exams || [])[0] || {};
    courses.push({
      no, title: c.course_name || c.title || no, L: null, P: null, U: +c.units || null,
      midsem: ex.midsem || c.midsem || null, compre: ex.compre || c.compre || null,
      sections: Object.entries(c.sections).map(([id, s]) => ({
        id, kind: id[0], instructor: [].concat(s.instructor || []).join(', '), room: s.schedule?.[0]?.room || '',
        slots: (s.schedule || []).flatMap(x => parseSlots([].concat(x.days || []).join(' ') + ' ' + [].concat(x.hours || []).join(' ')))
      }))
    });
  }
  return { courses, errors };
}
export function parseAny(text) {
  const t = String(text).trim();
  if (t.startsWith('{')) { try { return parseTimetableJson(JSON.parse(t)); } catch (e) { return { courses: [], errors: ['That JSON could not be read: ' + e.message] }; } }
  return parseRows(t);
}
