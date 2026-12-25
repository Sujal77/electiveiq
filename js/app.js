import * as E from './engine.js';
import { CAREERS, TOPIC_GROUPS, TOPICS, SKILLS, STYLES, PRIORITIES, FACTORS, GRADES, DAY } from './taxonomy.js';
import { openStore, local } from './store.js';
import { parseAny } from './importer.js';
import { buildFacts, buildPrompt, rulesAnswer, unknownCodes } from './advisor.js';
import { SEMESTER } from './config.js';
import { SAMPLES, CUTS, problem, parseGrading, toRow } from './grading.js';
import { gradingPage, gradingSheet, curve, calc } from './grading-view.js';

const $ = s => document.querySelector(s), h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = $('#view'), sheet = $('#sheet');
const BLANK = { branch: 'ME', cgpa: '', priority: 'balanced', workload: 'moderate', commitments: 0, maxUnits: '', interests: [], strengths: [], weaknesses: [], styles: [], sop: '', career: '', grades: [], done: '' };
const FRESH = { profile: BLANK, asked: false, home: null, base: null, pins: {}, tray: [], pattern: { DEL: 1, HUEL: 1, OPEL: 0 }, compare: [], chat: [], demo: false, imported: null, filter: { q: '', type: 'all', fit: 'fits', sort: 'score' }, at: 0 };
let book = [], S = { ...FRESH, ...(local.read() || {}) }, db, demo, store = null, reports = {}, M;
const ROUTES = [['overview', 'Overview', 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z', 1], ['courses', 'Courses', 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 8h6M9 12h6', 1], ['combinations', 'Sets', 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', 1], ['grading', 'Grading', 'M4 20V4M4 20h16M7 16c3 0 3-9 6-9s3 9 6 9', 1], ['timetable', 'Timetable', 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4M9 10v10M15 10v10', 1], ['advisor', 'Advisor', 'M4 5h16v11H10l-5 4v-4H4zM8 10h8', 1], ['profile', 'Profile', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6', 0], ['data', 'Data', 'M12 3c4.500 0 8 1.300 8 3s-3.500 3-8 3-8-1.300-8-3 3.500-3 8-3zM4 6v12c0 1.700 3.500 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.500 3 8 3s8-1.300 8-3', 0]];
const route = () => { const r = location.hash.slice(1); return ROUTES.some(x => x[0] === r) ? r : 'overview'; };

/* ---------- model: everything the views need, recomputed from state ---------- */
const byNo = n => M.map.get(n);
function model() {
  const p = S.profile, all = S.imported ? mergeImport(db.courses, S.imported) : db.courses;
  const courses = S.demo ? [...all, ...demo.courses] : all, map = new Map(courses.map(c => [c.no, c]));
  const rep = S.demo ? { ...reports, ...demo.reports } : reports;
  const base = (S.base || db.branches[p.branch].preset).map(n => map.get(n)).filter(Boolean), baseSet = new Set(base.map(c => c.no));
  const done = new Set([...(p.grades || []).map(g => g.code), ...String(p.done || '').split(/[,;\n]/)].map(x => x.trim().toUpperCase()).filter(Boolean));
  const type = c => (baseSet.has(c.no) ? null : E.electiveType(c, p.branch, db));
  const curves = [...book.map((r, i) => ({ ...r, id: 'b' + i })), ...(S.book || []).map((r, i) => ({ ...r, id: 'm' + i, mine: true }))].map(r => ({ ...r, title: r.title || map.get(r.no)?.title || '' }));
  const curveOf = no => curves.filter(r => r.no === no);
  const scored = new Map(courses.map(c => [c.no, E.scoreCourse(c, p, rep[c.no], curveOf(c.no))]));
  const electives = courses.filter(c => type(c) && !done.has(c.no)), fitMap = new Map(electives.map(c => [c.no, E.fits(base, c, S.pins)]));
  const byType = { DEL: [], HUEL: [], OPEL: [] };
  for (const c of electives) byType[type(c)].push(c);
  for (const t in byType) byType[t].sort((a, b) => scored.get(b.no).score - scored.get(a.no).score);
  M = { curves, curveOf, courses, map, rep, base, type, scored, electives, byType, fit: c => fitMap.get(c.no) || E.fits(base, c, S.pins) };
  M.gen = E.generateCombos(S.pattern, byType, scored, p, base, S.pins);
  M.tray = S.tray.map(byNo).filter(c => c && type(c));
}
function mergeImport(old, imp) {
  const tags = new Map(old.map(c => [c.no, c])), out = imp.courses.map(c => { const o = tags.get(c.no); return o ? { ...o, ...c, title: o.title, L: c.L ?? o.L, P: c.P ?? o.P, U: c.U ?? o.U } : { ...c, dept: c.no.split(' ')[0], humanities: /^(GS|HSS)/.test(c.no), institute: false, prereq: null, untagged: true, tags: { topics: [], skills: [], styles: [] } }; }).filter(c => c.tags.topics.length);
  if (imp.mode === 'replace') return out;
  const n = new Set(out.map(c => c.no)); return [...old.filter(c => !n.has(c.no)), ...out];
}
let saveT;
function save(sync = true) { if (sync) S.at = Date.now(); local.write(S); if (sync && store?.userId) { clearTimeout(saveT); saveT = setTimeout(() => store.saveProfile({ profile: S.profile, base: S.base, pins: S.pins, tray: S.tray, pattern: S.pattern, asked: S.asked, home: S.home, book: S.book || [], at: S.at }).catch(() => toast('Could not sync your profile. It is still saved on this device.')), 900); } }
function update(fn, redraw = true) { fn(S); model(); save(); if (redraw) render(); }
let toastT; function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 3200); }

/* ---------- small pieces ---------- */
const pct = x => (x == null ? 'No data' : Math.round(x * 100));
const patternText = () => Object.entries(S.pattern).filter(x => x[1]).map(([t, n]) => `${n} ${t}`).join(' + ') || 'no electives';
const slotLine = s => { const by = {}; for (const x of s.slots) (by[x.d] ||= []).push(x.h); return Object.entries(by).map(([d, hs]) => `${DAY[d]} ${hs.join(', ')}`).join('; '); };
const mini = c => { const L = new Set(), T = new Set(); for (const s of c.sections) for (const x of s.slots) (s.kind === 'L' ? L : T).add(x.h + '-' + x.d); let o = ''; for (let r = 1; r <= 11; r++) for (let d = 0; d < 6; d++) o += `<i class="${L.has(r + '-' + d) ? 'on' : T.has(r + '-' + d) ? 'lo' : ''}"></i>`; return `<div class="mini ${M.type(c) || 'CORE'}" role="img" aria-label="Weekly slots">${o}</div>`; };
function week(picks, tall, quiet) {
  const at = {}; let max = 10;
  for (const k of picks) for (const x of k.section.slots) { (at[x.h + '-' + x.d] ||= []).push(k); max = Math.max(max, x.h); }
  let o = '<span></span>' + DAY.map(d => `<span class="d">${d}</span>`).join('');
  for (let r = 1; r <= max; r++) { o += `<span class="n">${r}</span>`; for (let d = 0; d < 6; d++) { const k = at[r + '-' + d]; if (!k) { o += '<span class="t"></span>'; continue; } const c = byNo(k[0].no); const t = M.type(c), cls = `t on ${t || 'CORE'} ${k.length > 1 ? 'bad' : ''}`, lab = quiet ? h(c.no.split(' ')[1]) : h(c.no).replace(' ', '<br>'); o += t ? `<button class="${cls}" data-a="open" data-v="${h(c.no)}" title="${h(c.title)}" aria-label="${h(c.title)}, ${DAY[d]} hour ${r}">${lab}</button>` : `<span class="${cls}" title="${h(c.title)} ${k[0].section.id}">${quiet ? '' : lab}</span>`; } }
  return `<div class="week ${tall ? 'tall' : ''}" role="group" aria-label="Weekly timetable">${o}</div>`;
}
const key = () => '<div class="key"><span class="CORE">Compulsory</span><span class="DEL">DEL</span><span class="HUEL">HUEL</span><span class="OPEL">OPEL</span></div>';
const whys = (s, n = 3) => `<ul class="why">${s.why.slice(0, n).map(w => `<li>${h(w.t)}</li>`).join('') || '<li class="w">No strong match with your profile yet</li>'}${s.watch.slice(0, 1).map(w => `<li class="w">${h(w)}</li>`).join('')}</ul>`;
const seg = (opts, cur, act) => `<div class="seg ${Object.keys(opts).length > 4 ? 'many' : ''}" role="group">${Object.entries(opts).map(([k, v]) => `<button data-a="${act}" data-v="${k}" aria-pressed="${k === cur}">${h(v)}</button>`).join('')}</div>`;
const senior = cs => { const a = cs.filter(c => / F4/.test(c.no)).map(c => c.no); return a.length ? ` ${a.join(" and ")} ${a.length > 1 ? "are" : "is"} 400-level, so check prerequisites first.` : ''; };
const UI = { gq: '', gmode: null, gpage: 0, gadd: false, asked: {}, courses: 6, sets: 3 };
const level = n => (n >= 70 ? 'Strong match' : n >= 50 ? 'Good match' : 'Weak match');
const ring = (n, t = '') => `<div class="ring ${t}" style="--p:${n}" role="img" aria-label="Fit ${n} out of 100"><b>${n}</b></div>`;
const miniSet = cs => { const at = {}; for (const c of [...M.base, ...cs]) { const one = {}; for (const s of c.sections) one[s.kind] ??= s; const t = M.type(c) || 'CORE'; if (t !== 'CORE') for (const s of Object.values(one)) for (const x of s.slots) at[x.h + '-' + x.d] = t; } let o = ''; for (let r = 1; r <= 11; r++) for (let d = 0; d < 6; d++) o += `<i class="${at[r + '-' + d] ? 'on ' + at[r + '-' + d] : ''}"></i>`; return `<div class="mini" aria-hidden="true">${o}</div>`; };
const pickTopics = () => { const p = S.profile; return `<div class="groups">${Object.entries(TOPIC_GROUPS).map(([g, ts]) => `<div class="stackv" style="gap:8px"><h3>${g}</h3><div class="chips">${ts.map(v => `<button type="button" data-a="chip" data-k="interests" data-v="${v}" aria-pressed="${p.interests.includes(v)}">${TOPICS[v]}</button>`).join('')}</div></div>`).join('')}</div>`; };
const pickSkills = () => { const p = S.profile; return `<div class="form skills">${Object.entries(SKILLS).map(([k, t]) => { const cur = p.strengths.includes(k) ? 1 : p.weaknesses.includes(k) ? -1 : 0; return `<div class="skill"><span>${t}</span><div class="seg" role="group" aria-label="${t}">${[[-1, 'Weak'], [0, 'Neutral'], [1, 'Strong']].map(([v, l]) => `<button type="button" data-a="skill" data-k="${k}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div></div>`; }).join('')}</div>`; };
const pickStyles = () => `<div class="chips">${Object.entries(STYLES).map(([v, t]) => `<button type="button" data-a="chip" data-k="styles" data-v="${v}" aria-pressed="${S.profile.styles.includes(v)}">${t}</button>`).join('')}</div>`;
const pickPriority = () => seg(Object.fromEntries(Object.entries(PRIORITIES).map(([k, v]) => [k, v.name])), S.profile.priority, 'priority');
const pickLoad = () => seg({ light: 'Light', moderate: 'Moderate', heavy: 'Heavy is fine' }, S.profile.workload, 'load');
const inTray = c => S.tray.includes(c.no);
const addBtn = c => `<button data-a="tray" data-v="${h(c.no)}" ${inTray(c) ? '' : 'class="pri"'}>${inTray(c) ? 'Remove from my set' : 'Add to my set'}</button>`;
const exampleNote = () => (S.asked ? '' : '<div class="note row between"><span>These scores are not personal yet. Add your CGPA and career path first.</span><button data-a="go" data-v="overview">Add them</button></div>');

/* ---------- views ---------- */
const V = {
  overview() {
    const p = S.profile;
    if (!S.asked) return `<section class="hero"><div class="intro"><h1>Find electives that fit you</h1></div><form id="home" class="ask"><div class="stackv"><h3>Your branch</h3>${seg(Object.fromEntries(Object.entries(db.branches).map(([k, b]) => [k, { ME: 'Mechanical', CS: 'CS', OTHER: 'Other' }[k] || b.name])), p.branch, 'branch')}<details class="edit" ${UI.ce ? 'open' : ''}><summary>${M.base.length} compulsory courses this semester <u>Edit</u></summary><div class="stackv"><div class="chips">${M.base.map(c => `<button type="button" data-a="unbase" data-v="${h(c.no)}" aria-label="Remove ${h(c.title)}">${h(c.no)} ×</button>`).join('')}</div>${addBase()}</div></details></div>
<label>CGPA<input id="h-cg" data-p="cgpa" inputmode="decimal" autocomplete="off" value="${h(p.cgpa)}" placeholder="Out of 10"></label>
<div class="stackv"><label>Career path<input id="h-car" data-p="career" autocomplete="off" value="${h(p.career)}" placeholder="Type yours, or pick one below"></label><div class="chips">${CAREERS.filter((c, i) => UI.careers || i < 5 || p.career === c.name).map(c => `<button type="button" data-a="career" data-v="${h(c.name)}" aria-pressed="${p.career === c.name}">${h(c.name)}</button>`).join('')}${UI.careers ? '' : '<button type="button" data-a="careers">More</button>'}</div></div>
<div id="hmsg"></div><button class="pri big">Find my electives</button></form></section>`;
    const picks = homePicks(), cs = picks.map(x => x.c).filter(Boolean), k = cs.length ? E.scoreCombo(cs, M.scored, p, M.base, S.pins) : null, ct = E.careerTopics(p.career);
    const card = ({ t, c, list }) => { if (!c) return `<article class="chosen none"><b>${t}</b><p>${p.branch === 'OTHER' && t === 'DEL' ? 'Your department’s electives are not loaded yet.' : 'None fits with your other courses.'}</p></article>`; const s = M.scored.get(c.no), at = list.indexOf(c) + 1; return `<article class="chosen ${t}"><div class="row between"><b>${t}</b><span aria-label="Fit ${s.score} out of 100">${s.score}</span></div><h2>${h(c.title)}</h2><p>${h(c.no)}. ${h(s.why[0]?.t || 'Fits your timetable')}.</p><div class="row"><button data-a="open" data-v="${h(c.no)}">Details</button>${list.length < 2 ? '' : UI.asked[t] ? `<span class="pg"><button data-a="turn" data-k="${t}" data-v="-1" aria-label="Previous ${t}" ${at < 2 ? 'disabled' : ''}>‹</button>${at} of ${list.length}<button data-a="turn" data-k="${t}" data-v="1" aria-label="Next ${t}" ${at >= list.length ? 'disabled' : ''}>›</button></span>` : `<button data-a="turn" data-k="${t}" data-v="1">Show another</button>`}</div></article>`; };
    return `<section class="hero"><div class="intro"><h1>Take these three</h1><p>${h([p.cgpa ? `CGPA ${p.cgpa}` : '', ct.names[0] || p.career].filter(Boolean).join(', '))}. <button class="inl" data-a="again">Change</button></p></div><div class="trio">${picks.map(card).join('')}</div>
${k ? `<div class="stackv center"><p>${k.issues.length ? h(k.issues[0]) + '.' : `No clashes, ${k.units} units in all, ${k.doubled ? `${k.doubled} day${k.doubled > 1 ? 's' : ''} with two exams` : 'no day with two exams'}.`}${h(senior(cs))}</p><div class="row"><button class="pri" data-a="use" data-v="${h(cs.map(c => c.no).join('+'))}">Save and see my timetable</button></div></div>` : ''}</section>`;
  },
  courses() {
    const f = S.filter, opt = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
    return `<div class="wrap"><div class="head"><h1>Courses</h1><p class="mute">Scored for your profile. Slots and faculty are from the official ${h(db.semester)} timetable.</p></div>${exampleNote()}
<div class="filters"><input id="q" type="search" data-f="q" placeholder="Search title, code, faculty or topic" aria-label="Search courses" value="${h(f.q)}"><select id="f-fit" data-f="fit" aria-label="Timetable">${opt({ fits: 'Fits timetable', all: 'Include clashes' }, f.fit)}</select><select id="f-sort" data-f="sort" aria-label="Sort">${opt({ score: 'Best fit first', load: 'Lightest first', code: 'By code' }, f.sort)}</select></div>${seg({ all: 'All types', DEL: 'DEL', HUEL: 'HUEL', OPEL: 'OPEL' }, f.type, 'ftype')}<div id="list" class="stackv">${courseList()}</div><details class="fold"><summary><h2>Compare fit and workload on a chart</h2></summary><p class="mute">Each dot is an elective that fits your timetable. Higher suits you better; further left is lighter. Tap one to open it.</p><svg class="plot" id="plot" aria-label="Fit score against estimated workload"></svg>${key().replace('<span class="CORE">Compulsory</span>', '')}</details></div>`;
  },
  combinations() {
    const g = M.gen, cmp = S.compare.map(k => comboOf(k)).filter(Boolean), tray = M.tray.length ? E.scoreCombo(M.tray, M.scored, S.profile, M.base, S.pins) : null;
    return `<div class="wrap"><div class="head"><h1>Elective sets</h1><p class="mute">Choose a mix and every clash-free set is ranked for you. Pick two or three to compare.</p></div>
<div class="row steps">${['DEL', 'HUEL', 'OPEL'].map(t => `<div class="step"><span class="ty ${t}">${t}</span><button data-a="less" data-v="${t}" aria-label="Fewer ${t}">−</button><output>${S.pattern[t]}</output><button data-a="more" data-v="${t}" aria-label="More ${t}">+</button></div>`).join('')}</div>
${tray ? `<section class="stackv"><div class="row between"><h2>My set</h2><div class="row">${cmpBtn(tray)}<button data-a="go" data-v="timetable">Check timetable</button></div></div>${tray.issues.map(i => `<p class="note no">${h(i)}</p>`).join('')}<div class="sets">${comboRow(tray, true)}</div></section>` : '<p class="note">Build your own set of any size from the Courses page, and it will be scored here beside the ranked ones.</p>'}
${cmp.length > 1 ? compare(cmp) : cmp.length ? '<p class="note">One set chosen. Pick another to compare.</p>' : ''}
<section class="stackv"><h2>Ranked for ${h(patternText())}</h2>${g.combos.length ? `<div class="sets">${g.combos.slice(0, UI.sets).map((c, i) => comboRow(c, false, i === 0)).join('')}</div>${g.combos.length > UI.sets ? '<div><button data-a="moreSets">Show more sets</button></div>' : ''}` : `<p class="note">${g.short ? `Only ${g.have} ${g.short} course${g.have === 1 ? ' fits' : 's fit'} your compulsory timetable, so this mix is not possible.` : g.overUnits ? `The lightest set comes to ${g.overUnits} units, over the limit of ${h(S.profile.maxUnits)} in your profile.` : 'No set of this mix is free of clashes.'}</p>`}</section></div>`;
  },
  grading() { const g = gradingCtx(); return g.page(g.list); },
  timetable() {
    const all = [...M.base, ...M.tray], sol = E.solve(all, S.pins), ex = E.examClashes(all), pairs = sol.ok ? [] : E.pairClashes(all, S.pins);
    const picks = sol.ok ? sol.picks : all.flatMap(c => [...new Set(c.sections.map(s => s.kind))].map(k => ({ no: c.no, kind: k, section: c.sections.find(s => s.kind === k && s.id === S.pins[c.no + ':' + k]) || c.sections.find(s => s.kind === k) })));
    const secRows = all.flatMap(c => [...new Set(c.sections.map(s => s.kind))].map(k => {
      const id = c.no + ':' + k, cur = picks.find(x => x.no === c.no && x.kind === k), others = c.sections.filter(s => s.kind === k);
      return `<tr><td data-l="Course"><span><b>${h(c.no)}</b> ${h(c.title)}</span></td><td data-l="Section">${others.length > 1 ? `<select id="pin-${h(id.replace(/\W/g, ''))}" data-pin="${h(id)}" aria-label="${h(c.no)} ${k} section"><option value="">Auto (${h(cur.section.id)})</option>${others.map(s => { const ok = E.solve(all, { ...S.pins, [id]: s.id }).ok; return `<option value="${h(s.id)}" ${S.pins[id] === s.id ? 'selected' : ''}>${h(s.id)}: ${h(slotLine(s))}${ok ? '' : ' (clash)'}</option>`; }).join('')}</select>` : `<span>${h(cur.section.id)} only</span>`}</td><td data-l="Hours"><span>${h(slotLine(cur.section))}</span></td><td data-l="Faculty"><span>${h(cur.section.instructor)}${cur.section.room ? ', room ' + h(cur.section.room) : ''}</span></td></tr>`;
    })).join('');
    const swap = (!sol.ok || ex.length) ? M.tray.filter(c => !M.fit(c).ok).map(c => { const t = M.type(c), alt = M.byType[t].filter(x => !x.demo && !inTray(x) && M.fit(x).ok).slice(0, 3); return `<p class="note no">${h(c.no)}: ${h(M.fit(c).reason)}</p><div class="row"><small>Fits instead:</small>${alt.map(a => `<button data-a="swap" data-v="${h(c.no + '>' + a.no)}">${h(a.title)}</button>`).join('')}</div>`; }).join('') : '';
    const days = {}; for (const c of all) for (const k of ['midsem', 'compre']) if (c[k]) (days[k] ||= []).push([c[k], c]);
    const sortEx = a => (a || []).sort((x, y) => { const v = s => { const [d, m] = s[0].split(' ')[0].split('/'); return m + d + s[0].split(' ')[1]; }; return v(x) < v(y) ? -1 : 1; });
    return `<div class="wrap"><div class="head"><h1>${sol.ok && !ex.length ? (M.tray.length ? 'Everything fits' : 'Your timetable so far') : 'This timetable has a clash'}</h1><p class="mute">Checked against lectures, tutorials, labs and both exam slots in the ${h(db.semester)} timetable. ${h(db.target)} is not published in this data yet, so treat it as a guide and import the new one when it is out.</p></div>
${pairs.map(p => `<p class="note no">Class hours: ${h(p.join(' and '))} cannot be taken together.</p>`).join('')}${ex.map(e => `<p class="note no">${e.kind === 'midsem' ? 'Midsem' : 'Compre'}: ${h(e.a)} and ${h(e.b)} are both on ${h(e.when)}.</p>`).join('')}${swap}
<div>${week(picks, true)}${key()}</div>${M.tray.length ? '<div class="row"><button data-a="copyset">Copy my set as text</button></div>' : '<p class="note">Only your compulsory courses are shown. Add electives from Courses or Sets to see them here.</p>'}
<section class="stackv"><h2>Compulsory courses</h2><p class="mute">Started from the ${h(db.branches[S.profile.branch].name)} pattern. Remove what you have finished, or add your own.</p><div class="chips">${M.base.map(c => `<button data-a="unbase" data-v="${h(c.no)}" aria-label="Remove ${h(c.no)}">${h(c.no)} ${h(c.title)} ×</button>`).join('')}</div><div class="row">${addBase()}${S.base ? '<button data-a="resetbase">Reset to branch pattern</button>' : ''}</div></section>
<details class="fold" ${UI.sec || Object.keys(S.pins).length ? 'open' : ''}><summary><h2>Choose sections and faculty</h2></summary><p class="mute">Left on Auto, the app picks whatever avoids a clash. Choose one to fix it.</p><table class="stack"><thead><tr><th>Course</th><th>Section</th><th>Hours</th><th>Faculty</th></tr></thead><tbody>${secRows}</tbody></table></details>
<section class="stackv"><h2>Exams</h2><div class="two">${['midsem', 'compre'].map(k => `<table><thead><tr><th>${k === 'midsem' ? 'Midsem' : 'Compre'}</th><th>Course</th></tr></thead><tbody>${sortEx(days[k]).map(([w, c]) => `<tr><td>${h(w)}</td><td>${h(c.title)}</td></tr>`).join('')}</tbody></table>`).join('')}</div><small>FN is forenoon and AN afternoon, as printed in the timetable.</small></section></div>`;
  },
  advisor() {
    const ai = !!store?.ask;
    return `<div class="wrap"><div class="head"><h1>Ask about your electives</h1><p class="mute">${ai ? 'Claude answers using only this app’s course data and your scores.' : 'Answers come straight from the scoring engine. Sign in to talk to Claude about them.'}</p></div><div class="chat" id="chat" aria-live="polite">${S.chat.map(msg).join('') || `<div class="chips">${['Which HUEL suits me best, and why?', 'Which electives help my research plan?', 'Suggest a light set that still fits my interests', 'Is ME F485 a good choice for me?'].map(q => `<button data-a="ask" data-v="${h(q)}">${h(q)}</button>`).join('')}</div>`}</div><form class="askbar" id="ask"><input id="askq" autocomplete="off" placeholder="Ask a question" aria-label="Your question"><button class="pri">Ask</button></form>${S.chat.length ? '<div><button data-a="clearchat">Clear conversation</button></div>' : ''}</div>`;
  },
  profile() {
    const p = S.profile, val = k => h(p[k] ?? '');
    return `<div class="wrap"><div class="head"><h1>Your profile</h1><p class="mute">Everything here changes your scores as you type. ${store?.kind === 'claude' ? 'It syncs privately to your account; other students cannot see it.' : store?.kind === 'supabase' ? (store.userId ? 'Signed in as ' + h(store.email) + '.' : 'Sign in to keep it across devices.') : 'It is saved on this device.'}</p></div>
${store?.signIn ? `<div>${store.userId ? '<button data-a="signout">Sign out</button>' : '<button class="pri" data-a="signin">Sign in with your BITS Google account</button>'}</div>` : ''}
<fieldset><legend>Academics</legend><div class="form"><label>Branch<select id="p-branch" data-p="branch">${Object.entries(db.branches).map(([k, b]) => `<option value="${k}" ${k === p.branch ? 'selected' : ''}>${h(b.name)}</option>`).join('')}</select></label><label>CGPA<input id="p-cgpa" data-p="cgpa" inputmode="decimal" value="${val('cgpa')}" placeholder="Out of 10"></label><label>Unit limit<input id="p-max" data-p="maxUnits" inputmode="numeric" value="${val('maxUnits')}" placeholder="Optional"><small>Your maximum from AUGSD, if you want it enforced</small></label></div>
<div class="stackv"><h3>Past grades</h3><small>Used to see which kinds of course go better or worse than your CGPA. These count as completed.</small>${(p.grades || []).map((g, i) => `<div class="grade"><input id="g-c${i}" data-gc="${i}" value="${h(g.code)}" placeholder="MATH F111" aria-label="Course code"><select id="g-g${i}" data-gg="${i}" aria-label="Grade">${Object.keys(GRADES).map(x => `<option ${x === g.grade ? 'selected' : ''}>${x}</option>`).join('')}</select><button type="button" class="x" data-a="delgrade" data-v="${i}" aria-label="Remove grade">×</button></div>`).join('')}<div><button type="button" data-a="addgrade">Add a grade</button></div></div>
<label>Electives already completed<input id="p-done" data-p="done" value="${val('done')}" placeholder="GS F243, GS F344"><small>These stop being recommended</small></label></fieldset>
<fieldset><legend>Strengths and weaknesses</legend>${pickSkills()}</fieldset>
<fieldset><legend>Interests</legend>${pickTopics()}</fieldset>
<fieldset><legend>How you like to be assessed</legend>${pickStyles()}</fieldset>
<fieldset><legend>This semester</legend><div class="stackv"><h3>Priority</h3>${pickPriority()}</div><div class="stackv"><h3>Elective workload you want</h3>${seg({ light: 'Light', moderate: 'Moderate', heavy: 'Heavy is fine' }, p.workload, 'load')}</div><div class="form"><label>Clubs, teams and other commitments<input id="p-com" type="number" min="0" max="60" data-p="commitments" value="${val('commitments')}"><small>Hours a week</small></label></div></fieldset>
<fieldset><legend>Goals</legend><label>SOP or research topic<textarea id="p-sop" data-p="sop" placeholder="What do you want to work on?">${val('sop')}</textarea><small id="r-sop">${readAs('sop')}</small></label><label>Internship or career goal<textarea id="p-career" data-p="career" placeholder="Roles or fields you are aiming for">${val('career')}</textarea><small id="r-career">${readAs('career')}</small></label></fieldset>
<div class="row"><button class="pri" data-a="go" data-v="overview">See my recommendations</button></div></div>`;
  },
  data() {
    const n = Object.values(reports).reduce((a, r) => a + r.length, 0);
    return `<div class="wrap"><div class="head"><h1>Where the data comes from</h1><p class="mute">Three kinds of information are kept apart everywhere in ElectiveIQ.</p></div>
<table class="stack"><thead><tr><th>Kind</th><th>What it covers</th><th>Source</th></tr></thead><tbody>
<tr><td data-l="Kind"><b>Official</b></td><td data-l="Covers"><span>Codes, titles, units, faculty, sections, rooms, class hours, exam slots. ${db.courses.length} courses and ${db.courses.reduce((a, c) => a + c.sections.length, 0)} sections.</span></td><td data-l="Source"><span><a href="${h(db.source.url)}" target="_blank" rel="noopener">${h(db.source.title)}</a>; core course lists from <a href="${h(db.structure.url)}" target="_blank" rel="noopener">${h(db.structure.title)}</a></span></td></tr>
<tr><td data-l="Kind"><b>Student reports</b></td><td data-l="Covers"><span>Grades, workload, assessment pattern and reviews. ${n} so far. Shown with their count, and used in scores only from ${E.MIN_REPORTS} reports up.</span></td><td data-l="Source"><span>Students, from each course page</span></td></tr>
<tr><td data-l="Kind"><b>ElectiveIQ estimates</b></td><td data-l="Covers"><span>Topics, skills and likely assessment style, judged from course titles. Workload, from units and class hours. DEL or OPEL label, from your branch.</span></td><td data-l="Source"><span>This app’s own rules</span></td></tr></tbody></table>
<div class="stackv"><h2>Not in the data yet</h2><ul style="margin:0;padding-left:20px"><li>The ${h(db.target)} timetable</li><li>Prerequisites and official assessment patterns from course handouts</li><li>Class averages and grade cutoffs. The Grading page is ready for them, and shows only invented samples until real records with a source are added</li><li>Economics, finance and mathematics open electives, and discipline electives outside Mechanical and Computer Science</li></ul></div>
<section class="stackv"><h2>Import a timetable</h2><p class="mute">Paste rows as <code>GS F232|Introductory Psychology|3 - 3|L1|Faculty|6155|M W F 8|10/03 FN1|05/05 FN</code>, one section per line, or JSON from a student timetable generator. Imports stay on this device.</p><textarea id="imp" rows="6" aria-label="Timetable rows">${h(S.draft || '')}</textarea><div class="row"><button class="pri" data-a="import" data-v="merge">Update these courses</button><button data-a="import" data-v="replace">Replace the whole timetable</button>${S.imported ? '<button data-a="unimport">Undo import</button>' : ''}</div><div id="impmsg">${S.imported ? `<p class="note">${S.imported.courses.length} imported courses in use.</p>` : ''}</div></section>
<section class="stackv"><h2>Sample courses</h2><p class="mute">Three invented courses with invented reports, to preview grading charts and reviews. They are labelled, and never recommended.</p><div><button data-a="demo" aria-pressed="${S.demo}">${S.demo ? 'Hide sample courses' : 'Show sample courses'}</button></div></section></div>`;
  }
};
const curveList = () => (M.curves.length ? M.curves : SAMPLES.map((r, i) => ({ ...r, id: 's' + i })));
const gradingCtx = () => gradingPage({ h, ui: UI, records: curveList(), courses: M.courses.filter(c => !c.demo), sampleOn: !M.curves.length, myCount: (S.book || []).length });
const openCurve = id => { const r = curveList().find(x => x.id === id); if (!r) return; UI.gs = [r, ...curveList().filter(x => x.no === r.no && x !== r)]; openNo = null; sheet.innerHTML = gradingSheet(UI.gs, h); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; };
const addBase = () => `<select id="addbase" data-addbase aria-label="Add a compulsory course"><option value="">Add a course</option>${M.courses.filter(c => !c.demo && !M.base.includes(c) && !c.humanities).map(c => `<option value="${h(c.no)}">${h(c.no)} ${h(c.title)}</option>`).join('')}</select>`;
/** One DEL, one HUEL and one OPEL that sit together, plus the ranked alternatives for each given the other two. */
function homePicks() {
  const T = ['DEL', 'HUEL', 'OPEL'], fit = t => M.byType[t].filter(c => !c.demo && M.fit(c).ok), sel = S.home || {};
  if (!T.every(t => !sel[t] || (byNo(sel[t]) && M.type(byNo(sel[t])) === t && M.fit(byNo(sel[t])).ok)) || !S.home) {
    const pat = Object.fromEntries(T.map(t => [t, fit(t).length ? 1 : 0])), top = E.generateCombos(pat, M.byType, M.scored, { ...S.profile, maxUnits: '' }, M.base, S.pins, 1).combos[0];
    S.home = {}; for (const c of top?.courses || []) S.home[M.type(c)] = c.no;
  }
  return T.map(t => { const rest = T.filter(x => x !== t).map(x => byNo(S.home[x])).filter(Boolean); return { t, c: byNo(S.home[t]) || null, list: fit(t).filter(c => E.fits([...M.base, ...rest], c, S.pins).ok) }; });
}
const readAs = k => { const t = k === 'career' ? E.careerTopics(S.profile[k]).main : E.topicsFromText(S.profile[k]); return S.profile[k] ? (t.length ? 'Read as: ' + t.map(x => TOPICS[x]).join(', ') : 'No known topic found. Try naming the field, such as fluids or marketing.') : ''; };

function courseList() {
  const f = S.filter, q = f.q.trim().toLowerCase();
  let a = M.electives.filter(c => (f.type === 'all' || M.type(c) === f.type) && (f.fit === 'all' || M.fit(c).ok) && (!q || [c.no, c.no.replace(' F', ''), c.title, ...c.sections.map(s => s.instructor), ...c.tags.topics.map(t => TOPICS[t])].join(' ').toLowerCase().includes(q)));
  a.sort((x, y) => f.sort === 'code' ? x.no.localeCompare(y.no) : f.sort === 'load' ? M.scored.get(x.no).load.value - M.scored.get(y.no).load.value : M.scored.get(y.no).score - M.scored.get(x.no).score);
  const hidden = f.fit === 'fits' ? M.electives.filter(c => !M.fit(c).ok).length : 0;
  return `<small>${a.length} course${a.length === 1 ? '' : 's'}${hidden ? `, ${hidden} hidden because they clash with your compulsory courses` : ''}</small><div class="cards">${a.slice(0, UI.courses).map(c => { const s = M.scored.get(c.no), t = M.type(c), fit = M.fit(c); return `<article class="card ${t}"><div class="top">${ring(s.score, t)}<div><span class="ty">${t}</span> <small>${h(c.no)}, ${c.U} units</small><div class="lvl">${level(s.score)}</div></div>${mini(c)}</div><h3><button data-a="open" data-v="${h(c.no)}">${h(c.title)}</button></h3>${whys(s, 2)}<div class="row">${c.demo ? '<span class="tag demo">Sample course</span>' : ''}${fit.ok ? '' : `<span class="tag no">${h(fit.reason)}</span>`}${addBtn(c)}</div></article>`; }).join('')}</div>${a.length > UI.courses ? `<div><button data-a="moreCourses">Show ${Math.min(6, a.length - UI.courses)} more</button></div>` : ''}${a.length ? '' : '<p class="note">Nothing matches. Clear the search or include clashing courses.</p>'}`;
}
const keyOf = c => c.courses.map(x => x.no).join('+');
const comboOf = k => { const cs = k.split('+').map(byNo).filter(c => c && M.type(c)); return cs.length ? E.scoreCombo(cs, M.scored, S.profile, M.base, S.pins) : null; };
const cmpBtn = c => { const on = S.compare.includes(keyOf(c)); return `<button data-a="cmp" data-v="${h(keyOf(c))}" aria-pressed="${on}">${on ? 'Comparing' : 'Compare'}</button>`; };
const comboRow = (c, own, best) => `<article class="set ${best ? 'best' : ''}"><div class="top">${ring(c.score)}<div><b class="lvl">${best ? 'Best for you' : level(c.score)}</b><small>${c.units} units in all</small></div>${miniSet(c.courses)}</div><ul>${c.courses.map(x => `<li><button data-a="open" data-v="${h(x.no)}"><span class="ty ${M.type(x)}">${M.type(x)}</span> ${h(x.title)}</button></li>`).join('')}</ul><small>${c.doubled ? `${c.doubled} day${c.doubled > 1 ? 's' : ''} with two exams.` : 'No day with two exams.'}${h(senior(c.courses))}</small><div class="row">${own ? '<button data-a="copyset">Copy as text</button><button data-a="cleartray">Clear</button>' : `<button ${best ? 'class="pri"' : ''} data-a="use" data-v="${h(keyOf(c))}">Use this set</button>${cmpBtn(c)}`}</div></article>`;
function compare(cs) {
  const col = ['var(--DEL)', 'var(--HUEL)', 'var(--OPEL)'], L = ['A', 'B', 'C'];
  const dims = { fit: 'Average course fit', interest: 'Interests', research: 'SOP and research', career: 'Career goals', workload: 'Lightness', spacing: 'Exam spacing', variety: 'Variety of topics', grading: 'Grading reports' };
  const best = [...cs].sort((a, b) => b.score - a.score)[0], r = cs.filter(c => c !== best), lead = Object.keys(dims).filter(k => best.parts[k] != null && r.every(o => (o.parts[k] ?? 0) + .04 < best.parts[k])).map(k => dims[k].toLowerCase());
  return `<section class="stackv"><div class="row between"><h2>Set ${L[cs.indexOf(best)]} suits you best</h2><button data-a="clearcmp">Clear comparison</button></div><p>${lead.length ? `It leads on ${lead.join(', ')}.` : 'The sets are close; the difference is spread across several factors.'}</p>
<div class="cmp">${Object.entries(dims).map(([k, t]) => `<div class="stackv" style="gap:8px"><h3>${t}</h3>${cs.every(c => c.parts[k] == null) ? `<small>${k === 'grading' ? `Not enough student reports to compare` : 'Add this to your profile to compare'}</small>` : `<div class="bars">${cs.map((c, i) => `<div class="bar" style="--c:${col[i]}"><b>${L[i]}</b><u><i style="width:${pct(c.parts[k] ?? 0)}%"></i></u><b>${c.parts[k] == null ? '' : pct(c.parts[k])}</b></div>`).join('')}</div>`}</div>`).join('')}</div>
<div class="scroll"><table class="stack"><thead><tr><th>Set</th><th>Courses</th><th>Overall</th><th>Units</th><th>Timetable</th><th>Two-exam days</th></tr></thead><tbody>${cs.map((c, i) => `<tr><td data-l="Set"><b>${L[i]}</b></td><td data-l="Courses"><span>${c.courses.map(x => `${h(x.no)} ${h(x.title)}`).join('<br>')}</span></td><td data-l="Overall"><b>${c.score}</b></td><td data-l="Units">${c.units}</td><td data-l="Timetable"><span>${c.issues.length ? h(c.issues[0]) : 'No clashes'}</span></td><td data-l="Two-exam days">${c.doubled}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function msg(m) {
  const inline = t => h(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\b([A-Z]{2,5} F\d{3})\b/g, (x, n) => (M.map.has(n) ? `<button data-a="open" data-v="${n}">${n}</button>` : n));
  let out = '', ul = false; for (const l of String(m.text).split('\n')) { const b = /^\s*[-•*]\s+(.*)/.exec(l); if (b) { out += (ul ? '' : '<ul>') + `<li>${inline(b[1])}</li>`; ul = true; } else { if (ul) out += '</ul>'; ul = false; if (l.trim()) out += `<p>${inline(l)}</p>`; } }
  return `<div class="msg ${m.role}">${out}${ul ? '</ul>' : ''}${m.warn ? `<p class="note no">Not in this app’s data, so check before relying on it: ${h(m.warn)}</p>` : ''}${m.via ? `<p><small>${h(m.via)}</small></p>` : ''}</div>`;
}

/* ---------- course sheet ---------- */
let openNo = null;
function openCourse(no) {
  const c = byNo(no); if (!c) return; openNo = no;
  const t = M.type(c), s = M.scored.get(no), rs = M.rep[no] || [], mine = rs.find(r => r.mine), fit = M.fit(c), ngr = {}; rs.forEach(r => r.grade && (ngr[r.grade] = (ngr[r.grade] || 0) + 1));
  const mx = Math.max(1, ...Object.values(ngr)), rw = rs.filter(r => r.review), as = rs.filter(r => r.assessment);
  sheet.innerHTML = `<div class="sheet"><header><button class="x" data-a="close" aria-label="Close">×</button><div>${t ? `<span class="ty ${t}">${t}</span>` : '<span class="ty CORE">Compulsory for you</span>'} <small>${h(c.no)}, ${c.U} units</small> ${c.demo ? '<span class="tag demo">Sample course, not real</span>' : ''}</div><h1 style="font-size:30px">${h(c.title)}</h1>${t ? `<div class="row"><div class="score" style="font-size:44px">${s.score}<small> out of 100 for you</small></div></div><p class="note ${fit.ok ? '' : 'no'}">${fit.ok ? 'Fits with your compulsory courses.' : h(fit.reason) + '.'}</p><div class="row">${addBtn(c)}</div>` : ''}</header>
${t ? `<section><h2>Why this score</h2>${whys(s, 6)}<div class="bars">${Object.entries(s.weights).filter(x => x[1]).map(([k, w]) => `<div class="bar ${t}"><span>${FACTORS[k]}</span>${s.factors[k] == null ? `<span class="mute">${k === 'grading' ? 'No grading on record' : 'Not in your profile'}</span>` : `<u><i style="width:${pct(s.factors[k])}%"></i></u><b>${pct(s.factors[k])}</b>`}</div>`).join('')}</div><small>Weighted for “${PRIORITIES[S.profile.priority].name}”. ${Math.round(s.coverage * 100)}% of the weighting had data behind it; the rest is left out, not guessed.</small></section>` : ''}
<section><h2>${c.demo ? "Sample details" : "Official details"}</h2><small class="src">${c.demo ? 'Invented for the preview' : S.imported?.courses.some(x => x.no === no) ? 'From the timetable you imported' : h(db.source.title)}</small><table class="stack"><thead><tr><th>Section</th><th>Faculty</th><th>Hours</th><th>Room</th></tr></thead><tbody>${c.sections.map(x => `<tr><td data-l="Section">${h(x.id)}</td><td data-l="Faculty"><span>${h(x.instructor)}</span></td><td data-l="Hours"><span>${h(slotLine(x))}</span></td><td data-l="Room">${h(x.room) || 'Not listed'}</td></tr>`).join('')}</tbody></table><p>Midsem ${h(c.midsem || 'not listed')}. Compre ${h(c.compre || 'not listed')}.</p><p class="mute">Prerequisites: ${h(c.prereq || 'not listed in the timetable. Check the ERP before you register.')}</p></section>
<section><h2>ElectiveIQ estimates</h2><small class="src">Judged from the title and class hours, not from a handout</small><div class="chips">${[...c.tags.topics.map(x => TOPICS[x]), ...c.tags.skills.map(x => SKILLS[x])].map(x => `<span class="tag">${x}</span>`).join('')}</div><p>Likely assessment: ${c.tags.styles.map(x => STYLES[x].toLowerCase()).join(', ')}.</p><div class="bars"><div class="bar"><span>Workload</span><u><i style="width:${pct(s.load.value)}%"></i></u><b>${pct(s.load.value)}</b><span class="mute">${s.load.basis === 'student' ? `From ${s.load.n} student reports` : `From ${s.load.hours} class hours a week and ${c.U} units`}</span></div></div></section>
${c.demo ? '' : `<section><h2>Grading</h2>${M.curveOf(no).length ? M.curveOf(no).map(r => `<div class="stackv"><b>${h(r.sem || 'Semester not given')}</b>${curve(r, h, null, true)}<small>Source: ${h(r.source)}</small></div>`).join('') + '<div><button data-a="gopen" data-v="' + h(M.curveOf(no)[0].id) + '">Open the calculator</button></div>' : `<p>No average or cutoffs on record for this course.</p><div><button data-a="gadd" data-v="${h(no)}">Add them</button></div>`}</section>`}
<section><h2>Student reports</h2><small class="src">${c.demo ? 'Invented for the preview' : `${rs.length} report${rs.length === 1 ? '' : 's'}, unverified`}</small>${Object.keys(ngr).length ? `<div class="bars">${Object.keys(GRADES).filter(g => ngr[g]).map(g => `<div class="bar" style="grid-template-columns:34px minmax(0,1fr) 46px"><b style="text-align:left">${g}</b><u><i style="width:${ngr[g] / mx * 100}%"></i></u><b>${ngr[g]}</b></div>`).join('')}</div>` : '<p>No grades reported yet. ElectiveIQ shows nothing here until students add theirs.</p>'}${as.map(r => `<p class="note"><b>Assessment</b>${r.semester ? ', ' + h(r.semester) : ''}: ${h(r.assessment)}</p>`).join('')}${rw.map(r => `<p class="note">${h(r.review)}</p>`).join('')}
${c.demo ? '' : `<details ${mine ? '' : ''}><summary style="cursor:pointer;font-weight:600;min-height:44px;align-content:center">${mine ? 'Edit your report' : 'Taken this course? Add a report'}</summary><form id="rep" class="stackv"><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))"><label>Semester<input id="r-sem" value="${h(mine?.semester || '')}" placeholder="2025-26 Sem 2" maxlength="30"></label><label>Your grade<select id="r-grade"><option value="">Skip</option>${Object.keys(GRADES).map(g => `<option ${mine?.grade === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label><label>Workload<select id="r-load"><option value="">Skip</option>${['Very light', 'Light', 'Moderate', 'Heavy', 'Very heavy'].map((x, i) => `<option value="${i + 1}" ${+mine?.workload === i + 1 ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div><label>Assessment pattern<input id="r-ass" value="${h(mine?.assessment || '')}" placeholder="Midsem 30, project 30, compre 40" maxlength="200"></label><label>Review<textarea id="r-rev" maxlength="600" placeholder="What should the next student know? Please keep it about the course.">${h(mine?.review || '')}</textarea></label><small>${store?.kind === 'claude' || store?.kind === 'supabase' ? 'Shown to everyone using ElectiveIQ, without your name.' : 'Saved on this device only until you are signed in.'}</small><div class="row"><button class="pri">${mine ? 'Update report' : 'Add report'}</button>${mine ? '<button type="button" data-a="delrep">Delete my report</button>' : ''}</div></form></details>`}</section></div>`;
  if (!sheet.open) sheet.showModal(); 
}

/* ---------- chart ---------- */
function plot() {
  const el = $('#plot'); if (!el) return; const W = el.clientWidth, H = 320, l = 34, b = 34, pts = M.electives.filter(c => !c.demo && M.fit(c).ok).map(c => ({ c, s: M.scored.get(c.no) }));
  if (!pts.length || !W) { el.innerHTML = ''; return; }
  const ys = pts.map(p => p.s.score), y0 = Math.max(0, Math.floor(Math.min(...ys) / 10) * 10), y1 = Math.min(100, Math.ceil(Math.max(...ys) / 10) * 10 + 5), xs = pts.map(p => p.s.load.value), x0 = Math.min(...xs) - .06, x1 = Math.max(...xs) + .06;
  const X = v => l + (v - x0) / (x1 - x0) * (W - l - 10), Y = v => H - b - (v - y0) / (y1 - y0) * (H - b - 12), used = {};
  let o = ''; for (let v = y0; v <= y1; v += 10) o += `<line x1="${l}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}"/><text x="0" y="${Y(v) + 4}">${v}</text>`;
  o += `<text x="${l}" y="${H - 6}">Lighter</text><text x="${W}" y="${H - 6}" text-anchor="end">Heavier</text>`;
  pts.sort((a, z) => z.s.score - a.s.score);
  for (const p of pts) { // spread courses with the same load sideways so every dot can be tapped
    let x = X(p.s.load.value), y = Y(p.s.score), k = 0; const step = W < 500 ? 15 : 17, clash = xx => Object.values(used).some(u => Math.hypot(u[0] - xx, u[1] - y) < step - 1);
    let nx = x; while (clash(nx) && k < 60) { k++; nx = x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step; if (nx < l + 8 || nx > W - 8) nx = x + Math.ceil(k / 2) * (x > W / 2 ? -step : step); } used[p.c.no] = [nx, y];
    o += `<circle class="${M.type(p.c)}" cx="${nx}" cy="${y}" r="7.5" tabindex="0" role="button" data-a="open" data-v="${h(p.c.no)}" aria-label="${h(p.c.title)}, fit ${p.s.score}"><title>${h(p.c.title)}: fit ${p.s.score}, load ${pct(p.s.load.value)}</title></circle>`;
  }
  const [tx, ty] = used[pts[0].c.no]; o += `<text class="lab" x="${tx + (tx > W / 2 ? 7 : -7)}" y="${ty - 13}" text-anchor="${tx > W / 2 ? 'end' : 'start'}">${h(pts[0].c.title.length > 34 ? pts[0].c.no : pts[0].c.title)}</text>`;
  el.innerHTML = o;
}
const ro = new ResizeObserver(() => plot());

/* ---------- render and events ---------- */
function render() {
  const r = route();
  const icon = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, cur = k => (k === r ? 'aria-current="page"' : ''), mains = ROUTES.filter(x => x[3]);
  $('#nav').innerHTML = mains.map(([k, t]) => `<a href="#${k}" ${cur(k)}>${t}</a>`).join('');
  $('#tabs').innerHTML = mains.map(([k, t, d]) => `<a href="#${k}" ${cur(k)}>${icon(d)}${t}</a>`).join('');
  $('#tools').innerHTML = (window.claude ? '' : `<button data-a="theme" aria-label="Switch between dark and light">${icon('M12 4a8 8 0 1 0 8 8 6 6 0 0 1-8-8z')}</button>`) + ROUTES.filter(x => !x[3]).map(([k, t, d]) => `<a href="#${k}" ${cur(k)} aria-label="${t}" title="${t}">${icon(d)}</a>`).join('');
  const f = document.activeElement?.id; view.innerHTML = V[r](); if (f && f !== 'main') document.getElementById(f)?.focus({ preventScroll: true });
  const bar = $('#setbar'), show = M.tray.length && r === 'courses'; bar.hidden = !show; document.body.classList.toggle('hasbar', !!show);
  if (show) { const c = E.scoreCombo(M.tray, M.scored, S.profile, M.base, S.pins); bar.innerHTML = `<div><b>My set: ${M.tray.length} elective${M.tray.length > 1 ? 's' : ''}</b><small class="${c.issues.length ? 'no' : ''}">${c.issues.length ? 'Has a clash or limit problem' : `${c.units} units, no clashes`}</small></div><button data-a="go" data-v="combinations">View</button>`; }
  ro.disconnect(); const pl = $('#plot'); if (pl) { ro.observe(pl); plot(); }
}
const toggle = (a, v) => (a.includes(v) ? a.filter(x => x !== v) : [...a, v]);
const A = {
  theme: () => { const e = document.documentElement, t = e.dataset.theme === 'light' ? 'dark' : 'light'; e.dataset.theme = t; try { localStorage.setItem('electiveiq.theme', t); } catch { /* not saved */ } },
  go: v => { location.hash = v; }, open: openCourse, close: () => sheet.close(),
  priority: v => update(s => { s.profile = { ...s.profile, priority: v }; }), load: v => update(s => { s.profile = { ...s.profile, workload: v }; }),
  tray: v => { update(s => { s.tray = toggle(s.tray, v); }); if ($('#setbar').hidden) toast(S.tray.includes(v) ? 'Added to your set' : 'Removed from your set'); if (sheet.open) openCourse(v); },
  use: v => { update(s => { s.tray = v.split('+'); }, false); toast('Set saved'); location.hash === '#timetable' ? render() : (location.hash = 'timetable'); },
  more: t => update(s => { if (Object.values(s.pattern).reduce((a, b) => a + b) < 4) s.pattern = { ...s.pattern, [t]: s.pattern[t] + 1 }; else toast('Up to four electives at once'); }),
  less: t => update(s => { s.pattern = { ...s.pattern, [t]: Math.max(0, s.pattern[t] - 1) }; if (!Object.values(s.pattern).some(Boolean)) s.pattern = { ...s.pattern, [t]: 1 }; }),
  cmp: v => update(s => { if (!s.compare.includes(v) && s.compare.length >= 3) { toast('Compare up to three sets'); return; } s.compare = toggle(s.compare, v); }),
  clearcmp: () => update(s => { s.compare = []; }), cleartray: () => update(s => { s.tray = []; }),
  swap: v => { const [a, b] = v.split('>'); update(s => { s.tray = s.tray.map(x => (x === a ? b : x)); }); },
  unbase: v => update(s => { s.base = M.base.map(c => c.no).filter(x => x !== v); s.home = null; }), resetbase: () => update(s => { s.base = null; s.pins = {}; }),
  chip: (v, el) => update(s => { const k = el.dataset.k; s.profile = { ...s.profile, [k]: toggle(s.profile[k] || [], v) }; }),
  skill: (v, el) => update(s => { const k = el.dataset.k, p = { ...s.profile }; p.strengths = p.strengths.filter(x => x !== k); p.weaknesses = p.weaknesses.filter(x => x !== k); if (v === '1') p.strengths.push(k); if (v === '-1') p.weaknesses.push(k); s.profile = p; }),
  addgrade: () => update(s => { s.profile = { ...s.profile, grades: [...(s.profile.grades || []), { code: '', grade: 'B' }] }; }), delgrade: v => update(s => { s.profile = { ...s.profile, grades: s.profile.grades.filter((_, i) => i !== +v) }; }),
  again: () => { S.asked = false; UI.asked = {}; save(); render(); scrollTo(0, 0); },
  branch: v => update(s => { s.profile = { ...s.profile, branch: v }; s.base = null; s.pins = {}; s.tray = []; s.compare = []; s.home = null; }),
  careers: () => { UI.careers = true; render(); },
  career: v => update(s => { s.profile = { ...s.profile, career: v }; }),
  turn: (v, el) => { const t = el.dataset.k, x = homePicks().find(q => q.t === t), i = x.list.indexOf(x.c) + +v; if (x.list[i]) { S.home = { ...S.home, [t]: x.list[i].no }; UI.asked[t] = true; save(); render(); } },
  ftype: v => { S.filter = { ...S.filter, type: v }; UI.courses = 6; save(false); render(); },
  moreCourses: () => { UI.courses += 6; $('#list').innerHTML = courseList(); }, moreSets: () => { UI.sets += 3; render(); },
  copyset: async () => { const t = `My electives (ElectiveIQ)\n${M.tray.map(c => { const L = c.sections.filter(s => s.kind === 'L'); return `${c.no} ${c.title} (${M.type(c)}): ${L.map(s => slotLine(s)).join(' or ')}`; }).join('\n')}\nSlots are from the ${db.semester} timetable.`; try { await navigator.clipboard.writeText(t); toast('Copied. Paste it anywhere.'); } catch { toast('Your browser blocked copying'); } },
  gmode: v => { UI.gmode = v; UI.gpage = 0; UI.gq = ''; render(); }, gpage: v => { UI.gpage = +v; $('#glist').innerHTML = gradingCtx().list; }, gopen: openCurve,
  gadd: v => { UI.gno = v; UI.gadd = true; if (route() === 'grading') render(); else location.hash = 'grading'; if (sheet.open) sheet.close(); setTimeout(() => { const e = $('#g-title'); if (e) { e.value = byNo(v)?.title || ''; $('#g-avg').focus(); } UI.gadd = false; }, 60); },
  gdel: v => { const i = +v.slice(1); sheet.close(); update(s => { s.book = (s.book || []).filter((_, j) => j !== i); }); toast('Entry deleted'); },
  gcopy: async () => { try { await navigator.clipboard.writeText(S.book.map(toRow).join('\n')); toast('Copied. Paste it to share.'); } catch { toast('Your browser blocked copying'); } },
  gpaste: () => { const r = parseGrading($('#gpaste').value); if (r.records.length) update(s => { s.book = [...(s.book || []), ...r.records]; }); toast(r.records.length ? `${r.records.length} added${r.errors.length ? `. ${r.errors.length} skipped: ${r.errors[0]}` : ''}` : r.errors[0] || 'Paste some rows first'); },
  demo: () => { update(s => { s.demo = !s.demo; if (!s.demo) s.tray = s.tray.filter(n => !n.startsWith('DEMO')); s.filter = { ...s.filter, q: s.demo ? 'sample' : '' }; }); if (S.demo) location.hash = 'courses'; },
  import: v => { const r = parseAny($('#imp').value); if (!r.courses.length) { $('#impmsg').innerHTML = `<p class="note no">Nothing was imported. ${h(r.errors[0] || 'Paste some rows first.')}</p>`; return; } update(s => { s.imported = { courses: r.courses, mode: v }; s.pins = {}; s.draft = ''; }); const known = r.courses.filter(c => M.map.has(c.no)).length; $('#impmsg').innerHTML = `<p class="note">${known} course${known === 1 ? '' : 's'} imported.${r.courses.length > known ? ` ${r.courses.length - known} skipped because they have no topic tags yet, so they cannot be scored.` : ''}${r.errors.length ? ` ${r.errors.length} line(s) skipped. First: ${h(r.errors[0])}.` : ''}</p>`; },
  unimport: () => update(s => { s.imported = null; s.pins = {}; }),
  ask: v => ask(v), clearchat: () => { S.chat = []; save(false); render(); },
  signin: () => store.signIn(), signout: () => store.signOut(),
  delrep: async () => { try { await store.saveReport(openNo, null); toast('Your report was deleted'); } catch { toast('That could not be deleted. Try again.'); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a]?.(b.dataset.v, b); else if (e.target === sheet) sheet.close(); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('circle[data-a]')) { e.preventDefault(); openCourse(e.target.dataset.v); } });
let t0; const later = () => { clearTimeout(t0); t0 = setTimeout(() => { model(); save(); }, 250); };
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset;
  if (d.g) { UI[d.g] = el.value; $('#glist').innerHTML = gradingCtx().list; return; }
  if (d.calc) { const r = UI.gs[+d.calc], v = el.value.trim(), ok = v !== '' && +v >= 0 && +v <= r.max; $('#gc' + d.calc).innerHTML = calc(r, h, v); $('#cv' + d.calc).innerHTML = curve(r, h, ok ? +v : null, true); return; }
  if (d.f) { S.filter = { ...S.filter, [d.f]: el.value }; UI.courses = 6; save(false); $('#list').innerHTML = courseList(); }
  else if (d.p === 'branch') update(s => { s.profile = { ...s.profile, branch: el.value }; s.base = null; s.pins = {}; s.tray = []; s.compare = []; });
  else if (d.p) { S.profile = { ...S.profile, [d.p]: el.value }; const r = $('#r-' + d.p); if (r) r.textContent = readAs(d.p); later(); }
  else if (d.gc || d.gg) { const i = +(d.gc ?? d.gg); S.profile.grades = S.profile.grades.map((g, j) => (j === i ? { ...g, [d.gc ? 'code' : 'grade']: d.gc ? el.value.toUpperCase() : el.value } : g)); later(); }
  else if (d.pin) update(s => { s.pins = { ...s.pins }; if (el.value) s.pins[d.pin] = el.value; else delete s.pins[d.pin]; });
  else if ('addbase' in d && el.value) update(s => { s.base = [...M.base.map(c => c.no), el.value]; s.home = null; s.tray = s.tray.filter(x => x !== el.value); });
  else if (el.id === 'imp') { S.draft = el.value; save(false); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'home') {
    const g = +S.profile.cgpa, m = !(g > 0 && g <= 10) ? 'Enter your CGPA, from 0 to 10.' : !E.careerTopics(S.profile.career).main.length ? 'Pick a career path below, or name a field such as finance or robotics.' : '';
    if (m) { $('#hmsg').innerHTML = `<p class="note no">${m}</p>`; return; }
    clearTimeout(t0); S.asked = true; S.home = null; UI.asked = {}; update(() => {}); scrollTo(0, 0); return;
  }
  if (e.target.id === 'ask') { const q = $('#askq').value.trim(); if (q) ask(q); }
  if (e.target.id === 'gform') {
    const n = id => { const v = $(id).value.trim(); return v === '' ? null : +v; }, no = $('#g-no').value.trim().toUpperCase().replace(/^([A-Z]+)\s*/, '$1 ');
    const rec = { no, title: $('#g-title').value.trim() || byNo(no)?.title || '', sem: $('#g-sem').value.trim(), avg: n('#g-avg') ?? NaN, max: n('#g-max'), cuts: Object.fromEntries(CUTS.map((g, i) => [g, n(`#g-c${i}x`)]).filter(x => x[1] != null)), source: $('#g-src').value.trim() };
    const bad = problem(rec); if (bad) { $('#gmsg').innerHTML = `<p class="note no">${h(bad)}.</p>`; return; }
    UI.gno = ''; UI.gq = rec.no; update(s => { s.book = [...(s.book || []), rec]; }); toast('Grading added'); scrollTo(0, 0);
  }
  if (e.target.id === 'rep') {
    const r = { semester: $('#r-sem').value.trim(), grade: $('#r-grade').value || null, workload: +$('#r-load').value || null, assessment: $('#r-ass').value.trim(), review: $('#r-rev').value.trim() };
    if (!r.grade && !r.workload && !r.assessment && !r.review) return toast('Fill in at least one field');
    const b = e.target.querySelector('.pri'); b.disabled = true;
    try { await store.saveReport(openNo, r); toast('Thanks, your report is in'); } catch { toast('That could not be saved. Check that you are signed in and try again.'); b.disabled = false; }
  }
});
let busy = false;
async function ask(q) {
  if (busy) return; busy = true;
  const past = S.chat; S.chat = [...past, { role: 'user', text: q }]; if (route() !== 'advisor') location.hash = 'advisor'; render();
  const x = { profile: S.profile, branch: db.branches[S.profile.branch].name, base: M.base, tray: M.tray, combos: M.gen.combos, patternText: patternText(), db: { ...db, courses: M.courses }, scored: M.scored, reports: M.rep, courses: M.electives.filter(c => !c.demo), fit: M.fit, type: M.type };
  let m = null;
  if (store?.ask) {
    const box = document.createElement('div'); box.className = 'msg assistant'; box.textContent = 'Looking at your scores…'; $('#chat').append(box); box.scrollIntoView({ block: 'nearest' });
    try { const r = await store.ask(buildPrompt(buildFacts(x), past, q), { onText: ({ text }) => { box.textContent = text; } }); m = { role: 'assistant', text: r.text, warn: unknownCodes(r.text, x.db).join(', ') }; }
    catch { m = { role: 'assistant', text: rulesAnswer(q, x), via: 'Claude was not available, so this is from the scoring engine.' }; }
  } else m = { role: 'assistant', text: rulesAnswer(q, x), via: 'From the scoring engine' };
  S.chat = [...S.chat, m].slice(-30); busy = false; save(false); if (route() === 'advisor') { render(); $('#chat').lastElementChild.scrollIntoView({ block: 'nearest' }); $('#askq').focus({ preventScroll: true }); }
}
document.addEventListener('toggle', e => { if (e.target.classList?.contains('fold') && route() === 'timetable') UI.sec = e.target.open; if (e.target.classList?.contains('edit')) UI.ce = e.target.open; }, true);
addEventListener('hashchange', () => { if (location.hash === '#main-start') return; if (sheet.open) sheet.close(); model(); render(); scrollTo(0, 0); });

async function start() {
  try { [db, demo, { records: book }] = await Promise.all([`data/${SEMESTER}.json`, 'data/sample-courses.json', 'data/grading.json'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }))); }
  catch { view.innerHTML = '<div class="wrap"><h1>The course data did not load</h1><p>Check your connection and reload the page.</p></div>'; return; }
  if (!db.branches[S.profile?.branch] || S.profile.example) { S.profile = BLANK; S.asked = false; } else if (S.profile.example === false) { S.asked = true; delete S.profile.example; } // saved before the short form existed
  model(); render();
  store = await openStore();
  try { const d = await store.database?.(); if (d?.courses?.length) db = d; } catch { /* the bundled file is already loaded */ }
  try { const r = await store.profile(); if (r && (r.at || 0) > (S.at || 0)) Object.assign(S, r); } catch { /* keep the local copy */ }
  // Do not redraw over someone who is already typing.
  const quiet = () => { model(); local.write(S); if (!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) render(); };
  quiet();
  store.watchReports(r => { reports = r; quiet(); if (sheet.open && !sheet.querySelector('details[open]:not(:has(.pri:disabled))')) openCourse(openNo); }, () => toast('Student reports could not be loaded'));
}
start();
