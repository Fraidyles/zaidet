// Поиск по названию, один на весь сайт: падежи («агента кима»), любой порядок слов, опечатки. Просмотренное не прячет
export const words = s => (s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim().split(' ').filter(Boolean);
// совпадение слов с учётом падежей: «агента кима» = «Агент Ким»
export const eq = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; const n = Math.min(a.length, b.length); return Math.abs(a.length - b.length) < 4 && i >= Math.max(n < 4 ? n : 3, n - 2); };
const slip = (a, b) => { // одна опечатка: лишняя, пропущенная, чужая буква или две соседние местами
  if (a.length < 4 || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const A = a.slice(i), B = b.slice(i); return A.slice(1) === B.slice(1) || A.slice(1) === B || A === B.slice(1) || (A[0] === B[1] && A[1] === B[0] && A.slice(2) === B.slice(2)); };
const seen = new WeakMap(), names = x => { if (!seen.has(x)) seen.set(x, [x.t, x.o, ...(x.a || [])].map(words).filter(n => n.length)); return seen.get(x); };
// lvl: 0 — слово целиком или его начало, 1 — ещё и падежи, 2 — ещё и опечатки
const hit = (q, n, lvl) => q === n ? 4 : n.startsWith(q) && (q.length > 1 || n.length < 3) ? 3 : q.length > 3 && n.includes(q) ? 1 : lvl && eq(q, n) ? 2.6 : lvl > 1 && slip(q, n) ? 1.6 : 0;
function score(w, n, lvl) { // каждое слово запроса занимает своё слово в названии
  const used = new Set(); let sum = 0, found = 0, order = 0, last = -1;
  for (const q of w) { let b = 0, at = -1; n.forEach((t, i) => { if (used.has(i)) return; const h = hit(q, t, lvl) + (i === last + 1 ? .3 : 0); if (h >= 1 && h > b) { b = h; at = i; } }); if (at < 0) continue; used.add(at); found++; sum += b; if (at === last + 1) order++; last = at; }
  return { found, v: sum / w.length * 10 + order * 2 - (n.length - found) * .8 + (found === n.length && found === w.length ? 14 : 0) };
}
export function byName(cat, text, { soft = true, top = Infinity, full = false } = {}) { // full — нужны все слова запроса, опечатки можно
  const w = words(text); if (!w.length || w.join('').length < 2) return [];
  const run = (need, lvl) => { const out = []; for (const x of cat) { let b = null; for (const n of names(x)) { const r = score(w, n, lvl); if (r.found >= need && (!b || r.v > b)) b = r.v; } if (b !== null) out.push([x, b + (x.pop ?? 50) / 18]); } return out.sort((a, b) => b[1] - a[1]).slice(0, top).map(r => r[0]); };
  let L = run(w.length, 0); if (!L.length) L = run(w.length, 1); if (!L.length && soft) L = run(w.length, 2);
  if (!L.length && soft && !full && w.length > 1) L = run(Math.ceil(w.length * .6), 2).slice(0, 12); // одно слово лишнее или другое
  return L;
}
