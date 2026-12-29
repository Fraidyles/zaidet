// Оценки серий: стоит ли начинать, где раскачивается, где можно остановиться. Числа — IMDb (tools/epscore.py), вывод словами считаем здесь
import { slow } from './catalog.js';
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, ok = l => l.filter(v => v > 0);
const num = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
// d.s — сезоны: [номер, [оценка × 10 каждой серии, 0 — нет данных]]
export function read(d) {
  const S = (d?.s || []).map(([n, l]) => ({ n, l: l.map(v => v / 10), m: ok(l).length ? mean(ok(l)) / 10 : 0, k: ok(l).length })).filter(s => s.k); const all = S.flatMap(s => s.l.map((v, i) => ({ s: s.n, e: i + 1, v }))).filter(q => q.v);
  return all.length < 6 ? null : { S, all, m: mean(all.map(q => q.v)) };
}
const ORD = n => `${n}-й`, OF = n => `${n}-го`;
// Разбор словами: [вид, фраза]. Осторожно: лучше промолчать, чем соврать, поэтому пороги выше обычного разброса между сериями
export function say(d, { film = false } = {}) {
  const r = read(d); if (!r) return []; const { S, all, m } = r, out = [], v = all.map(q => q.v), one = S[0], lim = Math.min(12, Math.floor(one.l.length * .5) || 4, all.length - 4);
  // раскачка: первые n серий заметно слабее следующих пяти
  let best = null; for (let n = 2; n <= lim; n++) { const a = mean(v.slice(0, n)), b = mean(v.slice(n, n + 6)), g = b - a - .012 * n; if (g > .4 && a < m - .28 && Math.max(...v.slice(0, n)) < b + .25 && (!best || g > best.g)) best = { n, a, b, g }; }
  if (best) out.push(['slow', `Раскачивается с ${best.n + 1}-й серии: до неё ${num(best.a)}, дальше ${num(best.b)}`]); else if (mean(v.slice(0, 3)) >= m - .12 && v[0] >= m - .35) out.push(['hook', 'Держит с первой серии']);
  if (S.length > 1) {
    const L = S.filter(s => s.k >= 3), cut = L.slice(1).map((s, i) => { const a = L.slice(0, i + 1), b = L.slice(i + 1), w = l => l.reduce((q, z) => q + z.m * z.k, 0) / l.reduce((q, z) => q + z.k, 0); return { s, prev: L[i], a: w(a), b: w(b), top: Math.max(...b.map(z => z.m)) }; }).map(q => ({ ...q, g: q.a - q.b })).filter(q => q.g > .45 && q.top < q.a - .25).sort((p, q) => q.g - p.g)[0];
    if (cut) out.push(['drop', cut.s === L.at(-1) ? `${ORD(cut.s.n)} сезон слабее остальных: ${num(cut.b)} против ${num(cut.a)}` : `После ${OF(cut.prev.n)} сезона слабее: ${num(cut.b)} против ${num(cut.a)}`, cut.prev.n]);
    else if (L.length > 1 && L.at(-1).m - L[0].m > .3 && L.at(-1).m >= Math.max(...L.map(s => s.m)) - .15) out.push(['rise', 'Чем дальше, тем лучше']);
    const top = [...L].sort((a, b) => b.m - a.m); if (!cut && top.length > 2 && top[0].m - top[1].m > .15) out.push(['best', `Лучший сезон ${ORD(top[0].n)}: ${num(top[0].m)}`]);
  }
  if (!out.length || (out.length === 1 && out[0][0] === 'hook')) { const sd = Math.sqrt(mean(v.map(q => (q - m) ** 2))); if (sd < .42) out.push(['even', 'Ровный, без провалов']); }
  return out;
}
const pl = (n, a, b, c) => { const m = n % 10, d = n % 100; return n + ' ' + (m === 1 && d !== 11 ? a : m > 1 && m < 5 && (d < 12 || d > 14) ? b : c); };
// сколько дней — человеческими словами
export const span = d => d < 21 ? pl(d, 'день', 'дня', 'дней') : d < 45 ? pl(Math.round(d / 7), 'неделя', 'недели', 'недель') : d < 540 ? pl(Math.round(d / 30.4), 'месяц', 'месяца', 'месяцев') : (y => Number.isInteger(y) ? pl(y, 'год', 'года', 'лет') : num(y) + ' года')(Math.round(d / 36.5) / 10);
export const pace = (n, min) => { const h = Math.max(1, Math.round(n * min / 60)); return `${pl(n, 'серия', 'серии', 'серий')}, около ${pl(h, 'часа', 'часов', 'часов')}. По одной в день: ${span(n)}${n > 20 ? `, по две: ${span(Math.ceil(n / 2))}` : ''}.`; };
// Линия оценок. Названий серий нет нарочно: в них бывают спойлеры. Длинные сериалы сглаживаем, чтобы линия читалась
export function chart(r) {
  const { S, all } = r, k = Math.ceil(all.length / 150), P = S.map(s => { const o = []; for (let i = 0; i < s.l.length; i += k) { const v = ok(s.l.slice(i, i + k)); if (v.length) o.push({ s: s.n, a: i + 1, b: Math.min(i + k, s.l.length), v: mean(v) }); } return o; }), n = P.flat().length, gap = S.length > 1 ? Math.max(1, n * .018) : 0;
  let x = 0; P.forEach((l, i) => { if (i) x += gap - 1; l.forEach(q => { q.x = x++; }); }); const W = Math.max(1, x - 1), lo = Math.min(7, Math.floor(Math.min(...P.flat().map(q => q.v)) - .2)), X = q => q.x / W * 100, Y = v => (10 - v) / (10 - lo) * 100, ticks = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].filter(t => t > lo && (10 - lo <= 3 || t % 2 === 0));
  const pts = P.flat().map(q => [+X(q).toFixed(2), +Y(q.v).toFixed(1), (S.length > 1 ? `${q.s} сезон, ` : '') + (q.a === q.b ? `${q.a} серия` : `${q.a}–${q.b} серии`), num(q.v)]);
  return `<div class="eps" tabindex="0" role="img" aria-label="Оценки серий. ${S.map(s => `${s.n} сезон: ${num(s.m)}`).join(', ')}" data-p='${JSON.stringify(pts)}'><p class="epr"><b>${num(r.m)}</b> средняя за серию</p>
    <div class="epp">${ticks.map(t => `<i style="top:${Y(t)}%"><em>${t}</em></i>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${P.map(l => `<path vector-effect="non-scaling-stroke" d="M${l.map(q => `${X(q).toFixed(2)} ${Y(q.v).toFixed(1)}`).join('L')}${l.length < 2 ? 'h.01' : ''}"/>`).join('')}</svg><u hidden></u><s hidden></s></div>
    <div class="epx">${S.length > 1 ? P.map((l, i) => l.length && (S.length < 13 || i % 5 === 0 || i === S.length - 1) ? `<span style="left:${(X(l[0]) + X(l.at(-1))) / 2}%">${S[i].n}${S.length < 5 ? ' сезон' : ''}</span>` : '').join('') : `<span class="a">1 серия</span><span class="z">${S[0].l.length} серия</span>`}</div>${S.length > 4 ? '<p class="epn">сезоны</p>' : ''}</div>`;
}
// палец, мышь или стрелки: показать ближайшую серию
export function wire(e) {
  const box = e?.querySelector('.eps'); if (!box) return; const p = JSON.parse(box.dataset.p), out = box.querySelector('.epr'), was = out.innerHTML, area = box.querySelector('.epp'), [u, s] = [box.querySelector('u'), box.querySelector('s')]; let at = -1;
  const to = i => { at = i; const q = p[i]; u.hidden = s.hidden = !q; if (!q) { out.innerHTML = was; return; } u.style.left = s.style.left = q[0] + '%'; s.style.top = q[1] + '%'; out.innerHTML = `<b>${q[3]}</b> ${q[2]}`; };
  const near = ev => { const b = area.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * 100; let i = 0; p.forEach((q, n) => { if (Math.abs(q[0] - x) < Math.abs(p[i][0] - x)) i = n; }); to(i); };
  area.addEventListener('pointermove', near); area.addEventListener('pointerdown', near); area.addEventListener('pointerleave', () => to(-1)); box.addEventListener('blur', () => to(-1));
  box.addEventListener('keydown', ev => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (d) { ev.preventDefault(); to(Math.max(0, Math.min(p.length - 1, at + d))); } });
}
// весь раздел карточки: вывод словами, линия, честный срок
export function block(x, d, seen) {
  const r = read(d); if (!r) return ''; const t = say(d).filter(a => a[0] !== 'hook' || !(slow(x) || x.go > 1)).map(a => a[1]).join('. '); // с какой серии цепляет, сказано ниже в карточке: не спорим сами с собой
  return `<section class="blk"><h3>${seen ? 'Оценки по сериям' : 'Стоит ли начинать'}</h3>${t ? `<p class="eph">${t}.</p>` : ''}${chart(r)}${seen ? '' : `<p>${pace(d.s.reduce((n, s) => n + s[1].length, 0), x.min || 24)}</p>`}</section>`;
}
export { num };
