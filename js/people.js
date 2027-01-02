// Поиск по людям: «Нолан», «фильмы с Ди Каприо», «мрачное у Финчера». Список собирает tools/people.py: имя, латиница, снял, придумал, играл.
import { words as split } from './name.js';
import { api } from './net.js';
const words = s => split((s || '').replace(/э/gi, 'е')); // «Бред» и «Брэд» — одно и то же
let P = null, T = null, first = null, job = null;
// окончания, с которыми фамилию пишут в запросе: Нолана, Гослингом, Эммы, Данелии
const END = new Set(['', 'а', 'у', 'ом', 'ем', 'е', 'ы', 'и', 'я', 'ю', 'ой', 'ей', 'ым', 'ого', 'ому', 'ая', 'ую', 'ию', 'ии', 'ией', 'ью', 'ого', 'его', 'ин', 'ых']);
const bend = (q, n) => { if (q === n) return 3; if (n.length < 3 || /[a-z]/.test(n)) return 0; const s = n.replace(/[аяйьеоуиы]$/, ''); return s.length > 2 && q !== s && q.startsWith(s) && END.has(q.slice(s.length)) ? 2 : 0; };
const slip = (a, b, min = 5) => { if (a.length < min || Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const A = a.slice(i), B = b.slice(i); return A.slice(1) === B.slice(1) || A.slice(1) === B || A === B.slice(1) || (A[0] === B[1] && A[1] === B[0] && A.slice(2) === B.slice(2)); };
const CUE = /^(режисс\S*|снял\S*|снят\S*|актер\S*|актрис\S*|игра[ел]\S*|рол[иь]\S*|автор\S*|работ\S*)$/, GLUE = /^(с|со|от|у|и|где|про|есть|фильм\S*|все|всё)$/;

export const ready = () => !!P;
export function load() {
  return job ||= api('/api/people').then(r => { T = r.t; first = new Map(); P = r.p.map((a, i) => {
    const w = words(a[0]), e = words(a[1]), p = { i, name: a[0], en: a[1], w: [w, e].filter(l => l.length).map(l => l.length > 2 ? [...l, l.slice(1).join('')] : l), dir: a[2], own: a[3], cast: a[4], n: new Set([...a[2], ...a[3], ...a[4]]).size };
    for (const k of new Set(p.w.flat().map(t => t[0]))) { if (!first.has(k)) first.set(k, []); first.get(k).push(p); } return p; }); return true; }).catch(() => { job = null; return false; });
}
export const works = (p, role) => [...new Set(role ? p[role] : [...p.dir, ...p.own, ...p.cast])].map(i => T[i]);
export const role = p => { const d = p.dir.length, o = p.own.length, c = p.cast.length; return d && d >= Math.max(o, c / 2) ? 'режиссёр' : o && o >= c / 2 ? 'автор' : c ? 'в ролях' : d ? 'режиссёр' : ''; };
// слова запроса → слова имени; все слова должны найти себе место
const fits = (q, p, h) => { let best = 0; for (const n of p.w) { const used = new Set(); let v = 9, typo = 0; for (const t of q) { const j = n.findIndex((m, k) => !used.has(k) && h(t, m)); if (j < 0) { v = 0; break; } used.add(j); const g = h(t, n[j]); if (g === 1 && typo++) { v = 0; break; } v = Math.min(v, g); } best = Math.max(best, v); } return best; };
// known(слово) — слово уже занято настроением или жанром, искать по нему человека не надо
export function find(text, known = () => false, titled = false) {
  if (!P) return null; const w = words(text), cue = w.some(t => CUE.test(t)); if (!w.length) return null;
  const cut = (i, n) => w.filter((t, k) => (k < i || k >= i + n) && !(k === i - 1 && /^(с|со|от|у)$/.test(t)) && !CUE.test(t) && !/^(младший|старший|jr|sr)$/.test(t)).filter((t, k, L) => !(GLUE.test(t) && L.every(q => GLUE.test(q)))).join(' '), top = L => L.sort((a, b) => a[1] - b[1]).map(a => a[0]).slice(0, 6);
  const pool = t => first.get(t[0]) || [];
  for (const h of [bend, (q, n) => bend(q, n) || (slip(q, n, 3) ? 1 : 0)]) for (let n = Math.min(3, w.length); n > 1; n--) for (let i = 0; i + n <= w.length; i++) { // имя целиком
    const q = w.slice(i, i + n); if (q.every(t => GLUE.test(t) || CUE.test(t)) || q.some(t => t.length < 2)) continue; const L = []; for (const p of pool(q[0])) { const v = fits(q, p, h); if (v) L.push([p, p.i * (4 - v)]); } if (L.length) return { all: top(L), rest: cut(i, n), full: true }; }
  for (let i = 0; i < w.length; i++) { // одна фамилия
    const t = w[i]; if (t.length < 3 || GLUE.test(t) || CUE.test(t) || (known(t) && !cue)) continue; const L = [], F = [], alien = w.some((q, k) => k !== i && !GLUE.test(q) && !CUE.test(q) && !known(q)); // рядом непонятные слова: верим только громкой фамилии
    for (const p of pool(t)) for (const n of p.w) { const v = Math.max(...n.slice(n.length > 1 ? 1 : 0).map(m => bend(t, m))); if (v && (cue || (alien ? p.i < 800 : p.n > 1 || p.i < 9000))) { L.push([p, p.i * (4 - v)]); break; } if (!alien && n.length > 1 && t.length > 3 && bend(t, n[0]) === 3 && p.i < 1500) { F.push([p, p.i]); break; } }
    if (L.length) return { all: top(L), rest: cut(i, 1), full: cue }; if (F.length && F.length < 4) return { all: top(F), rest: cut(i, 1) };
    if (titled || alien) continue; const Q = []; for (const p of pool(t)) if (p.i < 6000 && t.length > 3 && p.w.some(n => n.slice(1).some(m => m.startsWith(t) || slip(t, m)))) Q.push([p, p.i]); if (Q.length) return { all: top(Q), rest: cut(i, 1) };
  }
  return null;
}
export const byI = i => P?.[i];
// для фильтра: все по известности, ключ для хранения (номер меняется от сборки к сборке) и поиск по началу имени
export const all = () => P || [];
// самые известные именно в этой роли. Скорсезе снялся в эпизодах, но актёром от этого не стал; голос второго плана в мультфильмах звездой не делает. byId — база, считаем по восьми главным работам
const tops = {}; export function famous(r, byId) {
  if (tops[r]) return tops[r]; const w = i => { const x = byId.get(T[i]); return !x || (r === 'cast' && (x.toon || x.k === 'anime')) ? 0 : ((x.pop || 0) / 100) ** 8; };
  const v = p => r === 'cast' && p.cast.length < 2 * Math.max(p.dir.length, p.own.length) ? 0 : (r === 'dir' ? [...new Set([...p.dir, ...p.own])] : p.cast).map(w).sort((a, b) => b - a).slice(0, 8).reduce((a, b) => a + b, 0);
  return tops[r] = all().filter(p => (r === 'dir' ? p.dir.length + p.own.length : p.cast.length)).map(p => [p, v(p)]).sort((a, b) => (r === 'cast' ? !a[1] - !b[1] : b[1] - a[1]) || a[0].i - b[0].i).map(a => a[0]); // актёры стоят по известности самого человека: с полным кастом по громким сериалам наверх выходили эпизодники
}
export const key = p => p.en ? p.name + '|' + p.en : p.name;
let K = null; export const byKey = k => { if (!P) return null; if (!K) { K = new Map(); for (const p of P) { if (!K.has(key(p))) K.set(key(p), p); if (!K.has(p.name)) K.set(p.name, p); } } return K.get(k) || K.get(k.split('|')[0]) || null; };
export function like(text, r, top = 20, strict) {
  const w = words(text); if (!P || !w.length) return []; const has = p => !r || (r === 'dir' ? p.dir.length + p.own.length : p.cast.length), out = [], n = w.length - 1;
  for (const p of P) if (has(p) && p.w.some(l => { const u = new Set(); return w.every((q, i) => { const j = l.findIndex((m, k) => !u.has(k) && (m.startsWith(q) || (i < n && bend(q, m)))); return j >= 0 && u.add(j); }); })) { out.push(p); if (out.length >= top) return out; }
  return out.length || strict ? out : (find(text)?.all || []).filter(has); // опечатка или падеж
}
// человек из карточки: в подписи имя бывает другим, поэтому сверяемся ещё и с самим тайтлом
export function at(name, id) { if (!P) return null; const t = T.indexOf(id), w = words(name), last = w.at(-1); let near = null; for (const p of P) { if (p.name === name || p.en === name) return p; if (!near && t >= 0 && p.w[0]?.at(p.w[0].length > 2 ? -2 : -1) === last && [p.dir, p.own, p.cast].some(l => l.includes(t))) near = p; } return near; }
