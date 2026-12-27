// Movement only: the opening scene on the start page and the short stop between tabs. The site works the same without it.
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Mechanical 2-2 as the start page shows it, hours 1 to 8: course, credits, day (0 = Monday), first hour, hours in a row. Checked against the timetable by tests/motion.test.mjs. */
export const WEEK = [['ME F221', 3, 1, 1], ['ECON F211', 3, 2, 1], ['ME F219', 4, 4, 1], ['ME F220', 4, 1, 2], ['ME F220', 4, 3, 2], ['ME F220', 4, 4, 2], ['ECON F211', 3, 0, 3], ['ME F218', 2, 1, 3], ['ECON F211', 3, 2, 3], ['ME F218', 2, 3, 3], ['ME F218', 2, 4, 3], ['ME F221', 3, 0, 4], ['ME F221', 3, 2, 4], ['ME F219', 4, 0, 5], ['ME F219', 4, 2, 5], ['ME F220', 4, 1, 7, 2]];
/** Shown in turn: a goal and two electives that suit it and fit that week. Each: type, course, short name, credits, days, hour. */
export const SCENES = [
  { goal: 'finance', career: 'Finance', picks: [['HUEL', 'GS F233', 'Public Policy', 3, [0, 2, 4], 8], ['OPEL', 'ECON F212', 'Finance and Accounting', 3, [0, 2, 4], 7]] },
  { goal: 'robotics', career: 'Robotics and automation', picks: [['HUEL', 'HSS F323', 'Organizational Psychology', 3, [1, 3, 4], 4], ['DEL', 'BITS F441', 'Robotics', 3, [0, 2, 4], 7]] },
  { goal: 'AI', career: 'AI and data science', picks: [['HUEL', 'GS F331', 'Social Research', 3, [1, 3, 4], 5], ['OPEL', 'BITS F463', 'Cryptography', 3, [0, 2, 4], 7]] },
  { goal: 'energy', career: 'Energy and climate', picks: [['HUEL', 'GS F212', 'Climate Change', 3, [1, 3, 4], 4], ['DEL', 'AN F312', 'Aircraft Propulsion', 3, [0, 2, 4], 7]] },
  { goal: 'product', career: 'Product management', picks: [['HUEL', 'GS F334', 'Global Business', 3, [0, 2, 4], 8], ['OPEL', 'BITS F364', 'Human Computer Interaction', 3, [0, 2, 4], 7]] },
  { goal: 'civil services', career: 'Civil services', picks: [['HUEL', 'GS F231', 'Social Change', 3, [1, 3, 4], 5], ['OPEL', 'CE F323', 'Environmental Engineering', 3, [0, 2, 4], 8]] }
];
const letters = t => `<span class="roll">${[...`${t}?`].map((c, i) => `<i style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</i>`).join('')}</span>`;
const notes = s => s.picks.map(([t, , name], k) => `<span class="${t}" style="--i:${k}"><b>${t}</b> ${name}</span>`).join('');

/* ---------- the 3D week: a few boxes on a sheet, drawn on a canvas ---------- */
const CW = 1.34, RD = .86, HEAD = .82, SIDE = .5, TALL = .25; // a cell, and height for each credit
let DAYS, HOURS, W, D; const sheet = (d, h) => { DAYS = d; HOURS = h; W = SIDE + d * CW; D = HEAD + h * RD; }; sheet(5, 8);
const PAINT = { CORE: ['#fffdf7', '#e2d8c5', '#cfc3ac'], HUEL: ['#e88270', '#c9604f', '#ad4c3d'], OPEL: ['#d6ad61', '#b58c40', '#997431'], DEL: ['#88a9c4', '#6687a4', '#506f8b'] };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const soft = t => 1 - (1 - clamp(t)) ** 3, both = t => (t = clamp(t), t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), spring = t => (t = clamp(t), t === 0 || t === 1 ? t : 1 + 2 ** (-9 * t) * Math.sin((t * 8 - .75) * 2.094));
const box = (type, no, credits, day, hour, len, born, drop) => ({ type, no, h: credits * TALL, x: SIDE + day * CW + .07, z: HEAD + (hour - 1) * RD + .06, w: CW - .14, d: len * RD - .12, day, born, drop, dies: Infinity });
const own = (s, t0, gap) => { let i = 0; return s.picks.flatMap(p => p.runs.map(r => box(p.t, p.c.no, p.c.U, r.d, r.h, r.n, t0 + i++ * gap, true))); }; // the student's own suggestions
const picks = (s, t0, gap) => s.picks[0].runs ? own(s, t0, gap) : s.picks.flatMap(([type, no, , cr, days, hr], k) => days.map((d, i) => box(type, no, cr, d, hr, 1, t0 + (k * 3 + i) * gap, true)));

/** Set by the app once its data is there: `name(no)` gives a course's title and `open(no)` opens its page. */
export const course = { name: null, open: null };
const inside = (p, x, y) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };

function hull(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = l => { const o = []; for (const q of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; };
  return [...half(p), ...half([...p].reverse())];
}
/** Draws one frame. `cam`: yaw, pitch, scale and the screen point that the middle of the sheet sits on. */
function draw(g, boxes, now, cam, dpr, lift, few) {
  const { width, height } = g.canvas, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), far = 21;
  const P = (x, y, z) => { x -= W / 2; z = D / 2 - z; const a = x * cy - z * sy, b = x * sy + z * cy, f = cam.k * far / (far + b * cp - y * sp); return [cam.x + a * f, cam.y - (y * cp + b * sp) * f]; };
  const poly = (pts, fill, line) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.stroke(); } };
  const flat = (x, z, w, d, y) => [P(x, y, z), P(x + w, y, z), P(x + w, y, z + d), P(x, y, z + d)];
  const turned = p => (p[1][0] - p[0][0]) * (p[2][1] - p[1][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[1][0]) < 0;
  /** Text lying on a flat face at height y. */
  const lay = (lines, x, z, w, d, y, size, color, weight = 600) => { const a = P(x, y, z), b = P(x + w, y, z), c = P(x, y, z + d), u = 100; g.save(); g.transform((b[0] - a[0]) / (w * u), (b[1] - a[1]) / (w * u), (c[0] - a[0]) / (d * u), (c[1] - a[1]) / (d * u), a[0], a[1]); g.font = `${weight} ${size}px Hind, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; lines.forEach((t, i) => g.fillText(t, w * u / 2, d * u / 2 + (i - (lines.length - 1) / 2) * size * 1.02 + size * .08)); g.restore(); };
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, width, height); g.lineJoin = 'round'; g.lineWidth = dpr;

  // What lies on the desk beside the sheet: a kulhad of chai behind it, and a pencil on its right where there is room.
  const FLOOR = -1.1, ring = (x, y, z, r, n = 22) => Array.from({ length: n }, (_, i) => P(x + r * Math.cos(i / n * 6.2832), y, z + r * Math.sin(i / n * 6.2832)));
  const kulhad = t => { if (t <= 0) return; const x = W - 1.15, z = -1.25, h = 1.35 * t; g.globalAlpha = clamp(t * 2); for (let m = .5; m > 0; m -= .1) poly(ring(x + .25, FLOOR, z + .2, .4 + m), 'rgba(5,12,9,.09)');
    const body = hull([...ring(x, FLOOR, z, .38), ...ring(x, FLOOR + h, z, .6)]), a = P(x - .6, 0, z), b = P(x + .6, 0, z), tone = g.createLinearGradient(Math.min(a[0], b[0]), 0, Math.max(a[0], b[0]), 0); tone.addColorStop(0, '#c98a62'); tone.addColorStop(.45, '#b87350'); tone.addColorStop(1, '#85492f'); poly(body, tone, '#6b3a26');
    for (const k of [.3, .42]) { g.beginPath(); ring(x, FLOOR + h * k, z, .38 + .22 * k).forEach((p, i, l) => { const q = l[(i + 1) % l.length]; if (q[0] - p[0] < 0 === (cp > 0)) return; g.moveTo(...p); g.lineTo(...q); }); g.strokeStyle = 'rgba(255,226,196,.32)'; g.stroke(); }
    poly(ring(x, FLOOR + h, z, .6), '#d79a73', '#6b3a26'); poly(ring(x, FLOOR + h - .03, z, .5), '#6b3a26'); poly(ring(x, FLOOR + h - .1, z, .47), '#c79058'); g.globalAlpha = 1; };
  const pencil = t => { if (t <= 0 || few) return; g.globalAlpha = clamp(t * 2); const r = .115, y = FLOOR + r, x0 = W + .62, z0 = D * .3, dx = .1, L = 3.3, at = (s, a, k = 1) => P(x0 + dx * s + r * k * Math.cos(a), y + r * k * Math.sin(a), z0 + (1 - t) * 1.2 + s), end = (s, k) => Array.from({ length: 6 }, (_, i) => at(s, i * 1.0472, k)), part = (a, b, c, k = 1) => poly(hull([...end(a), ...end(b, k)]), c);
    poly([at(0, 0), at(L + .4, 0), at(L + .4, 3.1416), at(0, 3.1416)].map(([a, b]) => [a + 4 * dpr, b + 6 * dpr]), 'rgba(5,12,9,.4)');
    part(0, .24, '#e88270'); part(.24, .42, '#b9bdb4'); part(.42, L, '#d6ad61'); poly([at(.42, 1.0472), at(L, 1.0472), at(L, 2.0944), at(.42, 2.0944)], '#ecca86'); part(L, L + .45, '#f0dfc0', .12); part(L + .32, L + .45, '#132620', .1); g.globalAlpha = 1; };
  const came = soft((now - 1.5) / .8), cupFar = cy > 0, penFar = sy > 0, last = () => { if (!cupFar) kulhad(came); if (!penFar) pencil(came); const p = P(W - 1.15, FLOOR + 1.35, -1.25); return { cup: came < 1 ? null : p }; };
  const open = both(now / .75), lines = t => soft((now - .35 - t * .05) / .7); if (open <= 0) return {};
  if (cupFar) kulhad(came); if (penFar) pencil(came);
  const sx = W / 2 * (1 - open), sz = 0, th = .16, corner = (y, m = 0) => flat(sx - m, sz - m, W - 2 * sx + 2 * m, D + 2 * m, y);
  for (let m = .9; m > 0; m -= .1) { g.globalAlpha = .05 * open; poly(corner(-1.1, m), '#050c09'); } g.globalAlpha = 1;
  const lo = corner(-th), hi = corner(0); for (let i = 0; i < 4; i++) { const q = [hi[i], hi[(i + 1) % 4], lo[(i + 1) % 4], lo[i]]; if (!turned(q)) continue; poly(q, i % 2 ? '#cbbfa8' : '#d9cdb7'); }
  poly(hi, '#f8f3eb');
  if (open < 1) return {};
  // The grid, one line after another, then the names of the days and the hours.
  g.strokeStyle = '#cdbfa5'; g.beginPath();
  for (let r = 0; r <= HOURS; r++) { const t = lines(r); if (t) { g.moveTo(...P(0, 0, HEAD + r * RD)); g.lineTo(...P(W * t, 0, HEAD + r * RD)); } }
  for (let c = 0; c < DAYS; c++) { const t = lines(c + 3); if (t) { g.moveTo(...P(SIDE + c * CW, 0, 0)); g.lineTo(...P(SIDE + c * CW, 0, D * t)); } } g.stroke();
  g.globalAlpha = clamp((now - .9) / .5); ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].slice(0, DAYS).forEach((t, i) => lay([t], SIDE + i * CW, 0, CW, HEAD, 0, 31, '#4b564e', 500)); for (let r = 0; r < HOURS; r++) lay([r + 1], 0, HEAD + r * RD, SIDE, RD, 0, 29, '#5a6259', 500); g.globalAlpha = 1;

  // Where each box is now: rising, dropping in or sinking away.
  const live = []; for (const b of boxes) {
    const t = now - b.born, gone = clamp((now - b.dies) / .42); if (t < 0 || gone >= 1) continue;
    let y = 0, h = b.h, a = 1; if (b.drop) { const f = clamp(t / .46); y = 5.2 * (1 - f * f); a = clamp(t / .14); const s = t - .46; if (s > 0 && s < .42) h *= 1 - .3 * Math.sin(s / .42 * Math.PI * 2) * (1 - s / .42); } else h *= spring(t / .95);
    y += (lift.get(b.no) || 0) * .55; if (gone) h *= 1 - both(gone); live.push({ ...b, y, h: Math.max(.012, h), a });
  }
  g.fillStyle = 'rgba(19,38,32,.13)'; for (const b of live) { const k = .3 * (b.h + b.y * .4), f = [[b.x, b.z], [b.x + b.w, b.z], [b.x + b.w, b.z + b.d], [b.x, b.z + b.d]]; g.globalAlpha = b.y ? clamp(1 - b.y / 5) * .8 : 1; poly(hull(f.flatMap(([x, z]) => [P(x, 0, z), P(Math.min(W, x + k), 0, Math.min(D, z + k * .55))])), 'rgba(19,38,32,.13)'); } g.globalAlpha = 1;
  // Back to front: columns by the side we look from, then rows. Boxes never share a cell, so this order is always right.
  const col = sy > 0 ? -1 : 1, row = cy > 0 ? 1 : -1; live.sort((a, b) => (a.day - b.day) * col || (a.z - b.z) * row);
  const hits = [];
  for (const b of live) {
    const top = flat(b.x, b.z, b.w, b.d, b.y + b.h), low = flat(b.x, b.z, b.w, b.d, b.y), [c0, c1, c2] = PAINT[b.type], edge = b.type === 'CORE' ? '#7d877f' : 'rgba(19,38,32,.38)'; g.globalAlpha = b.a;
    for (let i = 0; i < 4; i++) { const q = [top[i], top[(i + 1) % 4], low[(i + 1) % 4], low[i]]; if (turned(q)) poly(q, i % 2 ? c2 : c1, edge); }
    hits.push([b.no, hull([...top, ...low])]); poly(top, c0, edge); if (b.h > .1) lay(b.no.split(' '), b.x, b.z, b.w, b.d, b.y + b.h, 29, '#132620', b.type === 'CORE' ? 500 : 600);
  }
  g.globalAlpha = 1; return { ...last(), hits };
}

/** The box that the sheet and what stands on it fill on screen at scale 1, in every position that the pointer can tilt it to: left, top, right, bottom from its middle. */
function reach(yaw0, pitch0, few) {
  const o = [0, 0, 0, 0], far = 21, all = [-W / 2, W / 2].flatMap(x => [-D / 2, D / 2].flatMap(z => [-.16, 1].map(y => [x, y, z]))); // the corners, then the cup and the pencil
  for (const x of [W / 2 - 1.75, W / 2 - .55]) all.push([x, .3, D / 2 + 1.8]); if (!few) all.push([W / 2 + 1, -1, D * .2], [W / 2 + 1.2, -1.1, D * .2 - 3.8]);
  for (const yaw of [yaw0 - .1, yaw0, yaw0 + .1]) for (const pitch of [pitch0 - .06, pitch0 + .06]) for (const [x, y, z] of all) {
    const a = x * Math.cos(yaw) - z * Math.sin(yaw), b = x * Math.sin(yaw) + z * Math.cos(yaw), f = far / (far + b * Math.cos(pitch) - y * Math.sin(pitch)), u = a * f, v = -(y * Math.cos(pitch) + b * Math.sin(pitch)) * f;
    o[0] = Math.min(o[0], u); o[1] = Math.min(o[1], v); o[2] = Math.max(o[2], u); o[3] = Math.max(o[3], v);
  }
  return o;
}
let stop = () => {};
/** Runs the start page. The week builds itself, moves aside for the headline, and then shows electives for one goal after another.
 *  `mine` is the student's own week once we know it: { days, hours, week, shows, goal, notes }, in the shapes of WEEK and SCENES. */
export function scene(root, mine) {
  stop(); const home = root.querySelector('.start'), goal = root.querySelector('.goal'), pens = root.querySelector('.pens'), stage = root.querySelector('.stage'), cv = root.querySelector('.sky'), g = cv?.getContext('2d'); if (!g || !goal) return;
  const shows = mine?.shows || SCENES, first = mine?.week || WEEK; sheet(mine?.days || 5, mine?.hours || 8);
  const html = document.documentElement, full = 'intro' in html.dataset, END = 4.2, YAW = -.4, PITCH = .9;
  let few = false, hot = '', spots = [], tip = root.querySelector('.tip'); const lift = new Map(), jot = root.querySelector('.jot'), steam = root.querySelector('.steam');
  let live = true, raf = 0, dpr = 1, at = 0, timer, began = 0, shift = 0, box0, size, drag = null, back = 0, yaw = 0, pitch = 0, ty = 0, tp = 0, last = 0;
  const speed = full ? 1 : 2.1; // seen already in this visit: the same opening, but quick
  let boxes = [...first.map(([no, cr, d, hr, len = 1]) => box('CORE', no, cr, d, hr, len, .75 + (d * .55 + (HOURS - hr) * .1) * .42, false)), ...picks(shows[0], 2.75, .1)];
  const fit = () => { const a = cv.getBoundingClientRect(), b = stage.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); size = [a.width, a.height]; if (cv.width !== Math.round(a.width * dpr) || cv.height !== Math.round(a.height * dpr)) { cv.width = Math.round(a.width * dpr); cv.height = Math.round(a.height * dpr); } few = b.width < 440; const above = jot && getComputedStyle(jot).position === 'static' ? jot.offsetHeight + 8 : 0, room = b.height - above - pens.offsetHeight - 52, [l, t, rt, bt] = reach(YAW, PITCH, few), wide = Math.min(size[0], b.width + 24), k = Math.min(wide / (rt - l), room / (bt - t)); box0 = [b.left - a.left + b.width / 2 - (l + rt) / 2 * k, b.top - a.top + above + room / 2 - (t + bt) / 2 * k, k]; };
  const clock = () => (began ? (performance.now() - began) / 1000 * speed + shift : 0);
  const frame = () => {
    raf = 0; if (!live) return; if (!began) began = performance.now(); const now = calm.matches ? 99 : clock();
    const e = both((now - .1) / (full ? 2.7 : 2.5)), m = full ? both((now - 1.9) / 1.15) : 1, big = Math.min(size[0] / 9.6, size[1] / 8.4);
    yaw += (ty - yaw) * .1; pitch += (tp - pitch) * .1; if (back && !drag && performance.now() > back) { ty *= .94; tp *= .94; if (Math.abs(ty) + Math.abs(tp) < .004) { ty = tp = back = 0; stage.classList.remove('held'); } }
    let rise = false; for (const no of new Set([...lift.keys(), hot])) { if (!no) continue; const to = no === hot ? 1 : 0, v = mix(lift.get(no) || 0, to, .22); if (Math.abs(v - to) < .01) { to ? lift.set(no, 1) : lift.delete(no); } else { lift.set(no, v); rise = true; } }
    const out = draw(g, boxes, now, { yaw: mix(full ? -3.5 : -1.5, YAW, e) + yaw, pitch: clamp(mix(full ? .2 : .5, PITCH, e) + pitch, .1, 1.5), k: mix(full ? big : box0[2], box0[2], m) * dpr, x: mix(size[0] / 2, box0[0], m) * dpr, y: mix(size[1] * .5, box0[1], m) * dpr }, dpr, lift, few); spots = out.hits || [];
    if (steam) { steam.classList.toggle('up', !!out.cup && now > 2.4); if (out.cup) { const a = cv.getBoundingClientRect(), b = stage.getBoundingClientRect(), s = box0[2] / 62; steam.style.transform = `translate(${out.cup[0] / dpr + a.left - b.left}px,${out.cup[1] / dpr + a.top - b.top}px) scale(${s.toFixed(2)})`; } }
    if (rise || now < Math.max(END, last) || drag || back || Math.abs(ty - yaw) + Math.abs(tp - pitch) > .001) ask();
  };
  const ask = () => { raf ||= requestAnimationFrame(frame); };
  const next = () => {
    if (shows.length < 2) return; at = (at + 1) % shows.length; const s = shows[at], old = goal.lastElementChild, now = clock(); home.classList.add('on');
    if (!mine) { old.classList.add('off'); goal.insertAdjacentHTML('beforeend', letters('for ' + s.goal)); setTimeout(() => old.remove(), 620); } pens.innerHTML = (mine?.notes || notes)(s);
    boxes = boxes.filter(b => b.dies === Infinity); for (const b of boxes) if (b.type !== 'CORE') b.dies = now; boxes.push(...picks(s, now + .3, .09)); last = now + 1.9; ask();
  };
  const run = wait => { clearTimeout(timer); if (live && !calm.matches) timer = setTimeout(() => { if (!document.hidden && !drag && !hot) next(); run(3900); }, wait); };

  /** A click, key or scroll ends the opening at once. */
  const skip = () => { if ('intro' in html.dataset) { delete html.dataset.intro; if (began && clock() < END) shift += END - clock(); ask(); } };
  /** The course under the pointer. Every class of it lifts, and a paper tag says what it is. */
  const under = e => { const a = cv.getBoundingClientRect(), x = (e.clientX - a.left) * dpr, y = (e.clientY - a.top) * dpr; for (let i = spots.length - 1; i >= 0; i--) if (inside(spots[i][1], x, y)) return spots[i][0]; return ''; };
  const point = (no, e) => { if (hot !== no) { hot = no; ask(); } stage.classList.toggle('over', !!no); if (!tip) return; const n = no && course.name?.(no); tip.classList.toggle('up', !!n); if (!n) return; if (tip.dataset.no !== no) { tip.dataset.no = no; tip.textContent = n; } const b = stage.getBoundingClientRect(), w = tip.offsetWidth; tip.style.left = clamp(e.clientX - b.left - w / 2, 0, b.width - w) + 'px'; tip.style.top = e.clientY - b.top - tip.offsetHeight - 22 + 'px'; };
  const move = e => {
    if (e.pointerType === 'mouse') point(!drag && began && (calm.matches || clock() > END) && stage.contains(e.target) && !e.target.closest('button') ? under(e) : '', e);
    if (drag) { if (Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 6 && !stage.classList.contains('held')) return; stage.classList.add('held'); ty = clamp(drag.y + (e.clientX - drag.cx) * -.0085, -7, 7); tp = clamp(drag.p + (e.clientY - drag.cy) * .005, -.7, .6); return ask(); }
    if (e.pointerType === 'mouse' && !calm.matches && !back && began && clock() > END) { ty = (.5 - e.clientX / innerWidth) * .2; tp = (e.clientY / innerHeight - .5) * .12; ask(); }
  };
  const up = e => { if (!drag) return; const tap = e?.type === 'pointerup' && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 6, no = tap && under(e); if (tap) { drag = null; stage.classList.remove('held'); if (no && course.open) { point('', e); course.open(no); } return ask(); } stage.classList.add('held'); drag = null; back = performance.now() + 1600; ty %= Math.PI * 2; yaw = ty + (yaw - ty) % (Math.PI * 2); ask(); };
  stage.onpointerdown = e => { if (e.button || e.target.closest('button')) return; drag = { cx: e.clientX, cy: e.clientY, y: ty, p: tp }; back = 0; };
  stage.onpointerleave = e => point('', e);
  const seen = new ResizeObserver(() => { fit(); ask(); }); seen.observe(home); fit(); ask(); document.fonts?.ready.then(ask);
  const L = [['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerdown', skip], ['keydown', skip], ['wheel', skip]]; L.forEach(([n, f]) => addEventListener(n, f, { passive: true }));
  run(full ? 7000 : 4600); const done = setTimeout(() => { delete html.dataset.intro; try { sessionStorage.setItem('electiveiq.seen', 1); } catch { /* storage may be blocked */ } }, full ? 4300 : 0);
  stop = () => { live = false; clearTimeout(timer); clearTimeout(done); delete html.dataset.intro; cancelAnimationFrame(raf); seen.disconnect(); L.forEach(([n, f]) => removeEventListener(n, f)); stop = () => {}; };
}
export const leave = () => stop();
/** The third line of the headline. */
export const line = t => letters(t);

let busy = 0;
/** The short stop between two tabs: three strips cross the page, and `swap` changes it while it is covered. */
export function between(swap) {
  const s = document.getElementById('strips'); clearTimeout(busy);
  if (!s || calm.matches) return swap();
  s.className = ''; void s.offsetWidth; s.className = 'go';
  busy = setTimeout(() => { swap(); document.body.classList.add('fresh'); busy = setTimeout(() => { s.className = ''; busy = setTimeout(() => document.body.classList.remove('fresh'), 700); }, 420); }, 360);
}
/** Slides the gold line under the tab that is open. */
export function mark(nav) {
  const a = nav.querySelector('[aria-current]'); nav.style.setProperty('--w', a ? a.offsetWidth : 0); if (a) nav.style.setProperty('--x', a.offsetLeft + 'px');
}
