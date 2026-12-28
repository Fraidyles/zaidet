// Насколько совпадают вкусы двоих и о чём они поспорят.
import { TRAITS, kind, watched } from './engine.js';
const NEED = 5; // меньше оценок — сравнивать нечего
let pool = null, from = null;
const famous = cat => { if (from !== cat) { from = cat; const by = {}; for (const x of [...cat].sort((a, b) => (b.pop || 0) - (a.pop || 0))) if (!x.pre && !x.rec) (by[kind(x)] ??= []).length < 110 && by[kind(x)].push(x); pool = Object.values(by).flat(); } return pool; };
const corr = (a, b) => { const m = v => v.reduce((x, y) => x + y, 0) / v.length, p = m(a), q = m(b); let s = 0, u = 0, w = 0; a.forEach((x, i) => { s += (x - p) * (b[i] - q); u += (x - p) ** 2; w += (b[i] - q) ** 2; }); return u && w ? s / Math.sqrt(u * w) : 0; };
// Два источника: общие оценки (сколько баллов разницы) и сами вкусы — прогнозы на известные тайтлы без поправки «хорошее нравится всем»
export function match(pa, pb, A, B, cat, byId) {
  if (A.n < NEED || B.n < NEED) return null;
  const L = famous(cat), c = corr(L.map(x => A.predict(x).m - A.base(x)), L.map(x => B.predict(x).m - B.base(x)));
  const both = Object.keys(pa.ratings).filter(k => pa.ratings[k].s && pb.ratings[k]?.s && byId.has(k)).map(k => ({ x: byId.get(k), a: pa.ratings[k].s, b: pb.ratings[k].s })), n = both.length;
  const near = n ? both.reduce((q, r) => q + Math.max(0, 1 - Math.abs(r.a - r.b) / 4), 0) / n : 0, w = n / (n + 10), p = (1 - w) * (.5 + .5 * c) + w * near;
  const t = TRAITS.map((name, i) => ({ name, a: A.weights[i].w, b: B.weights[i].w }));
  return { p: Math.max(.03, Math.min(.99, p)), n, both,
    love: both.filter(r => r.a > 7 && r.b > 7).sort((q, r) => r.a + r.b - q.a - q.b), fight: both.filter(r => Math.abs(r.a - r.b) > 2).sort((q, r) => Math.abs(r.a - r.b) - Math.abs(q.a - q.b)),
    same: t.filter(q => q.a > .2 && q.b > .2).sort((q, r) => Math.min(r.a, r.b) - Math.min(q.a, q.b)).slice(0, 3).map(q => q.name), diff: t.filter(q => Math.abs(q.a - q.b) > .5 && q.a * q.b < 0 && Math.min(Math.abs(q.a), Math.abs(q.b)) > .08).sort((q, r) => Math.abs(r.a - r.b) - Math.abs(q.a - q.b)).slice(0, 2) };
}
// Топ человека: высокие оценки, при равных баллах выше то, что ближе к его вкусу. Из одной истории берём одно
export function best(p, m, byId, sec = '', from = 7) {
  const fam = new Set(); return Object.entries(p.ratings).map(([id, r]) => ({ x: byId.get(id), s: r.s })).filter(q => q.x && q.s >= from && (!sec || kind(q.x) === sec)).map(q => ({ ...q, v: q.s + m.predict(q.x).m / 50 })).sort((a, b) => b.v - a.v).filter(q => !q.x.fam || !fam.has(q.x.fam) && fam.add(q.x.fam));
}
// Что из любимого одним стоит показать другому: он этого не видел, а прогноз для него хороший
export const gifts = (p, to, m, byId, told, from = 8) => best(p, m, byId, '', from).filter(q => !watched(to, q.x.id) && !(q.x.fam && told.has(q.x.fam))).map(q => ({ ...q, p: m.predict(q.x).p })).sort((a, b) => b.p - a.p);
