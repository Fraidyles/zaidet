// Сравнение: какие серии вышли и какие у нас есть. Чистые функции, без сети и страницы: их проверяет tools/test-grid.mjs.
// Список серий отдаёт сервер (guide.py), источники — кабинет администратора или витрина. Итог нигде не хранится, считается каждый раз, поэтому не устаревает.
import { voice, voiceName } from './time.js';

// Что известно об источнике. Статус в базе (st) говорит, видят ли его зрители, а уровень — насколько ему можно верить. Уровень считается из st и итога проверки ck, новых полей в базе нет
export const LEVEL = { play: 'Играет', link: 'Не проверена', hand: 'Включена вручную', new: 'Новая', down: 'Не играет', off: 'Отключена' };
export const MARK = { link: 'Ссылка отвечает', hand: 'Включено вручную' }; // с этих слов начинается ck.text, если запуска не было или включили без него
export function level(s) {
  if (s.st === 'off' || s.st === 'down') return s.st; if (s.st !== 'on') return 'new'; const t = String(s.ck?.text || '');
  if (t.startsWith(MARK.hand)) return 'hand'; if (!s.ck || t.startsWith(MARK.link)) return 'link'; return s.ck.ok ? 'play' : 'hand'; // включён, а последняя проверка не прошла: гарантии нет, так и пишем
}
const RANK = ['play', 'link', 'hand', 'new', 'down', 'off'], OLD = 30 * 864e5, FRESH = 14 * 864e5, best = L => RANK.find(k => L.some(s => level(s) === k)) || 'none';
export const seen = s => s.st === 'on' && s.pub !== false, old = (s, now = Date.now()) => s.st === 'on' && !!s.ck && now - s.ck.at > OLD;

const id = (s, e) => `${s}:${e}`, num = v => Number.isInteger(v) && v > 0;
export const facts = (guide, now = Date.now()) => auto(guide, now); // что говорит площадка, без правок
const auto = (guide, now) => (guide?.eps || []).filter(a => num(a[0]) && num(a[1])).map(([s, e, at, min, name]) => ({ s, e, at, min: min || 0, name: name || '', out: at !== null && at <= now }));
// Список серий вместе с правками. Вписанное руками всегда главнее. out — уже вышла, skip — источник не нужен, own — добавлена руками
export function wanted(guide, fix, now = Date.now()) {
  const M = new Map(auto(guide, now).map(x => [id(x.s, x.e), x])), size = Object.entries(fix?.size || {}).map(([s, n]) => [+s, n]);
  if (fix?.seasons) { const ok = new Set([...new Set([...[...M.values()].map(x => x.s), ...size.map(q => q[0])])].filter(s => fix.size?.[s] !== 0).sort((a, b) => a - b).slice(0, fix.seasons)); for (const [k, x] of M) if (!ok.has(x.s)) M.delete(k); }
  for (const [s, n] of size) { for (const [k, x] of M) if (x.s === s && x.e > n) M.delete(k); for (let e = 1; e <= n; e++) { const x = M.get(id(s, e)); if (!x) M.set(id(s, e), { s, e, at: 0, min: 0, name: '', out: true, own: true }); else if (x.at === null) x.out = true; } } // «в сезоне 12 серий» — значит, вышли все, кроме тех, у кого известна дата впереди
  for (const [s, e, min] of fix?.add || []) { const x = M.get(id(s, e)); M.set(id(s, e), { ...(x || { s, e, at: 0, name: '', own: true }), min: min || x?.min || 0, out: true }); }
  for (const k of fix?.drop || []) M.delete(k); const L = [...M.values()].sort((a, b) => a.s - b.s || a.e - b.e), skip = new Set(fix?.skip);
  for (const [s, n] of Object.entries(fix?.aired || {})) L.filter(x => x.s === +s).forEach((x, i) => { x.out = i < n; x.at = x.out ? x.at === null || x.at > now ? 0 : x.at : x.at > now ? x.at : null; }); // «вышло 5» — первые пять
  return L.map(x => skip.has(id(x.s, x.e)) ? { ...x, skip: true } : x);
}
// сколько в сезоне серий и сколько вышло: [[сезон, [всего, вышло]]]
export const sizes = L => [...group(L, x => x.s)].map(([s, E]) => [s, [E.length, E.filter(x => x.out).length]]).sort((a, b) => a[0] - b[0]);
const said = (guide, now) => new Map(sizes(auto(guide, now))), pair = (a, b) => a[0] === b[0] && a[1] === b[1], none = o => !Object.keys(o).some(k => !['at', 't', 'base'].includes(k)), tidy = f => { for (const k of Object.keys(f)) if (f[k] === undefined || (typeof f[k] === 'object' && f[k] && !Object.keys(f[k]).length)) delete f[k]; return none(f) ? null : f; };

// Площадка передумала после правки: сама правка остаётся, а здесь — что показать. extra — появился сезон сверх вписанного числа. Сошлось с нашим — молчим
export function drift(guide, fix, now = Date.now()) {
  if (!fix) return []; const A = said(guide, now), B = fix.base || {}, W = new Map(sizes(wanted(guide, fix, now))), R = [];
  for (const s of new Set([...Object.keys(fix.size || {}), ...Object.keys(fix.aired || {})].map(Number))) { const a = A.get(s) || [0, 0], b = B[s] || [0, 0], m = W.get(s) || [0, 0], size = fix.size?.[s] !== undefined, out = fix.aired?.[s] !== undefined; if (a[0] && !pair(a, m) && ((size && a[0] !== b[0]) || (out && a[1] !== b[1]))) R.push({ s, mine: m, auto: a }); }
  if (fix.seasons && A.size && A.size !== (B.n || 0)) for (const [s, a] of A) if (!W.has(s) && !fix.size?.[s] && fix.size?.[s] !== 0) R.push({ s, extra: true, mine: [0, 0], auto: a });
  return R.sort((a, b) => a.s - b.s);
}
// Правки. Каждая берёт прошлую и отдаёт новую, null — править больше нечего. Чистые: записывает их сервер
const copy = f => structuredClone({ ...f }), snap = (f, guide, S, now) => { const A = said(guide, now); f.base = { ...f.base }; for (const s of S) f.base[s] = A.get(+s) || [0, 0]; if (f.seasons) f.base.n = A.size; return f; }, less = (L, s) => (L || []).filter(k => (Array.isArray(k) ? k[0] : +k.split(':')[0]) !== +s);
// rows — [[сезон, всего, вышло]], как их видно в форме. Руками становится только то, что человек и правда поменял
export function resize(guide, fix, rows, now = Date.now()) {
  const f = copy(fix), W = new Map(sizes(wanted(guide, fix, now))), A = said(guide, now), had = [...W.keys()], S = rows.map(r => r[0]), touched = []; f.size = { ...f.size }; f.aired = { ...f.aired };
  for (const s of had) if (!S.includes(s)) { f.size[s] = 0; delete f.aired[s]; f.add = less(f.add, s); f.drop = less(f.drop, s); f.skip = less(f.skip, s); touched.push(s); }
  for (const [s, all, out] of rows) { const w = W.get(s) || [0, 0]; if (pair(w, [all, out])) continue; touched.push(s); if (all !== w[0]) { f.size[s] = all; f.add = less(f.add, s); f.drop = less(f.drop, s); f.skip = (f.skip || []).filter(k => +k.split(':')[0] !== s || +k.split(':')[1] <= all); } delete f.aired[s]; const now2 = new Map(sizes(wanted(guide, { ...f, seasons: undefined }, now))).get(s) || [0, 0]; if (now2[1] !== out) f.aired[s] = out; }
  if (S.length !== had.length || !A.size) f.seasons = S.length || undefined; if (f.seasons) for (const s of Object.keys(f.size)) if (f.size[s] === 0 && !A.has(+s)) delete f.size[s];
  return tidy(snap(f, guide, touched, now));
}
export const stay = (guide, fix, now = Date.now()) => tidy(snap(copy(fix), guide, [...Object.keys(fix.size || {}), ...Object.keys(fix.aired || {})], now)); // «Оставить моё»: видел, согласен, больше не показывать
export function take(guide, fix, s, now = Date.now()) { // «Взять с площадки»: снимаем с сезона всё вписанное, кроме «не нужна». Новый сезон сверх нашего числа — показываем его и те, что перед ним
  const f = copy(fix), sea = x => sizes(wanted(guide, x, now)).map(q => q[0]), was = sea(fix); for (const k of ['size', 'aired', 'base']) if (f[k]) { f[k] = { ...f[k] }; delete f[k][s]; } f.add = less(f.add, s); f.drop = less(f.drop, s);
  if (f.seasons) { const V = sea({ ...f, seasons: undefined }), A = [...said(guide, now).keys()]; f.seasons = 1 + Math.max(-1, ...[...was, +s].map(q => V.indexOf(q))) || undefined; if (f.seasons === V.length && V.join() === A.join()) delete f.seasons; if (!f.seasons && f.base) delete f.base.n; } return tidy(f);
}
export function mark(guide, fix, keys, how) { // how: skip — источник не нужен, need — нужен, drop — такой серии нет, back — вернуть убранную
  const f = copy(fix), K = new Set(keys), off = k => (f[k] || []).filter(q => !K.has(q)), key = a => id(a[0], a[1]); if (how === 'skip') f.skip = [...off('skip'), ...K]; if (how === 'need') f.skip = off('skip'); if (how === 'back') f.drop = off('drop');
  if (how === 'drop') { const own = new Set((f.add || []).map(key)); f.add = (f.add || []).filter(a => !K.has(key(a))); f.drop = [...off('drop'), ...[...K].filter(k => !own.has(k))]; f.skip = off('skip'); } return tidy(f);
}

// Набор — серии сезона с одной озвучкой, площадкой и владельцем: столбец таблицы. Качество может быть разным, пишем самое частое
export const setKey = s => [voice(s), s.provider, s.origin || s.by || ''].join('|');
const often = L => { const m = new Map(); for (const v of L) if (v) m.set(v, (m.get(v) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
const group = (L, f) => { const m = new Map(); for (const x of L) { const k = f(x); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); } return m; };

export function grid(guide, fix, list, now = Date.now()) {
  const W = wanted(guide, fix, now), A = list.filter(s => num(s.e)), loose = list.filter(s => !num(s.e)), at = group(A, s => id(s.s || 1, s.e)), known = new Set(W.map(x => id(x.s, x.e))), plan = group(W, x => x.s), S = group(A, s => s.s || 1);
  const seasons = [...new Set([...plan.keys(), ...S.keys()])].sort((a, b) => a - b).map(s => {
    const E = plan.get(s) || [], need = E.filter(x => x.out && !x.skip).map(x => x.e), mine = S.get(s) || [], has = e => at.get(id(s, e)) || [];
    const sets = [...group(mine, setKey)].map(([k, L]) => { const cell = group(L, q => q.e); return { k, voice: voiceName(L[0]), provider: L[0].provider, by: L[0].origin || L[0].by || '', q: often(L.map(q => q.q)), order: Math.min(...L.map(q => q.order || 0)), cell, have: [...cell.keys()].sort((a, b) => a - b), gaps: need.filter(e => !cell.has(e)) }; }).sort((a, b) => a.order - b.order || b.have.length - a.have.length || (a.k < b.k ? -1 : 1));
    return { s, eps: E, sets, out: E.filter(x => x.out).length, soon: E.filter(x => !x.out), need, none: need.filter(e => !has(e).length), dark: need.filter(e => has(e).length && !has(e).some(seen) && !has(e).some(q => q.st === 'down')), odd: E.length ? [...new Set(mine.map(q => q.e))].filter(e => !known.has(id(s, e))).sort((a, b) => a - b) : [], fresh: E.filter(x => x.out && !x.skip && x.at > now - FRESH && !has(x.e).length).map(x => x.e) };
  });
  const twice = [...group(A.flatMap(s => s.parts.map(p => ({ s, r: s.provider + ' ' + p.ref }))), x => x.r).values()].map(L => [...new Set(L.map(x => x.s))]).filter(L => new Set(L.map(s => id(s.s || 1, s.e))).size > 1); // одна ссылка у разных серий: либо ошибка, либо серия двойная
  const levels = Object.fromEntries(RANK.map(k => [k, list.filter(s => level(s) === k)]));
  return { known: W.length > 0, drift: drift(guide, fix, now), seasons, loose, twice, levels, old: list.filter(s => old(s, now)), need: seasons.reduce((n, q) => n + q.need.length, 0), none: seasons.reduce((n, q) => n + q.none.length, 0) };
}
export const cell = (set, e) => { const L = set.cell.get(e) || []; return { st: best(L), list: L }; }; // клетка таблицы: лучшее, что в ней есть

// 1, 2, 4–6. Очень длинный перечень обрывается: «и ещё 40»
export const runs = (E, top = 14) => { const R = []; for (const e of [...new Set(E)].sort((a, b) => a - b)) R.at(-1)?.[1] === e - 1 ? R.at(-1)[1] = e : R.push([e, e]); const rest = R.slice(top).reduce((n, [a, b]) => n + b - a + 1, 0); return R.slice(0, top).map(([a, b]) => a === b ? a : b - a > 1 ? `${a}–${b}` : `${a}, ${b}`).join(', ') + (rest ? ` и ещё ${rest}` : ''); };
export const many = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c}`; const serii = n => many(n, 'серия', 'серии', 'серий');

// Состояния: по ним сводка считает, фильтрует и сортирует. Нет источника, не работает и ещё не вышла — три разные вещи
export const STATE = { miss: 'Нет источника', thin: 'Неполная озвучка', fail: 'Не работают', soon: 'Ещё не вышли', dark: 'Не видны зрителям', clash: 'Расхождения', new: 'Новые', link: 'Не проверены', hand: 'Включены вручную', old: 'Давно не проверяли', off: 'Отключены', play: 'Играют', blind: 'Нет списка серий' };
const PROBLEM = ['miss', 'thin', 'fail', 'dark', 'clash', 'blind'], thin = q => q.sets.map(t => ({ t, E: t.gaps.filter(e => !q.none.includes(e)) })).filter(x => x.E.length);
export function states(g) {
  const sum = f => g.seasons.reduce((n, q) => n + f(q), 0), n = { miss: g.none, thin: sum(q => thin(q).length), fail: g.levels.down.length, soon: sum(q => q.soon.length), dark: sum(q => q.dark.length), clash: g.drift.length + sum(q => q.odd.length) + g.twice.length + g.loose.length, blind: g.known ? 0 : 1, old: g.old.length };
  for (const k of ['new', 'link', 'hand', 'off', 'play']) n[k] = g.levels[k].length; return { n, bad: PROBLEM.reduce((a, k) => a + n[k], 0) }; // bad — сколько всего исправлять: каждая серия без источника, каждая неполная озвучка, каждый сломанный источник
}
// то же про одну строку таблицы: какими словами её можно найти
export function marks(q, x) {
  const M = new Set(), L = q.sets.flatMap(t => t.cell.get(x.e) || []); if (!x.out) M.add('soon'); if (x.skip) M.add('skip'); if (q.none.includes(x.e)) M.add('miss'); else if (q.sets.some(t => t.gaps.includes(x.e))) M.add('thin'); if (q.dark.includes(x.e)) M.add('dark'); if (q.odd.includes(x.e)) M.add('clash'); for (const s of L) M.add({ down: 'fail' }[level(s)] || level(s)); return M;
}

// «Что исправить» по разделам. lead — что, text — где, n — сколько, go — куда перейти в таблице: сезон и состояние. solo — сезон один и писать его незачем (аниме)
export const PART = { miss: 'Нет источника', fail: 'Не работают', soon: 'Ещё не вышли', look: 'Стоит посмотреть' };
export function todo(g, { name = p => p, solo = false } = {}) {
  const R = [], at = (s, E) => solo ? serii1(E) : `${s} сезон, ${serii1(E)}`, serii1 = E => (E.length > 1 ? 'серии ' : 'серия ') + runs(E), put = (part, what, n, lead, text, more) => R.push({ part, what, n, lead, text, ...more }), whole = g.seasons.filter(q => q.none.length && q.none.length === q.need.length && !q.sets.length);
  const places = L => [...group(L, s => s.s || 1)].sort((a, b) => a[0] - b[0]).map(([s, Q]) => Q.every(q => num(q.e)) ? at(s, Q.map(q => q.e)) : `${s} сезон`), some = L => { const P = places(L); return P.slice(0, 4).join('; ') + (P.length > 4 ? ` и ещё ${many(P.length - 4, 'сезон', 'сезона', 'сезонов')}` : ''); }, first = L => ({ s: Math.min(...L.map(q => q.s || 1)) });
  if (!g.known) put('look', 'blind', 1, 'Списка серий нет', 'впиши, сколько сезонов и серий');
  for (const d of g.drift) put('look', 'drift', 1, 'Список изменился', d.extra ? `${d.s} сезон: там ${serii(d.auto[0])}, у тебя его нет` : `${d.s} сезон: там ${serii(d.auto[0])}, вышло ${d.auto[1]}; у тебя ${d.mine[0]}, вышло ${d.mine[1]}`, { go: { s: d.s } });
  if (whole.length) { const n = whole.reduce((a, q) => a + q.need.length, 0); put('miss', 'none', n, 'Ни одного источника', solo ? `все ${serii(n)}` : `${runs(whole.map(q => q.s))} ${whole.length > 1 ? 'сезоны' : 'сезон'} целиком, ${serii(n)}`, { go: { s: whole[0].s, f: 'miss' } }); }
  for (const q of g.seasons) if (q.none.length && !whole.includes(q)) put('miss', 'none', q.none.length, 'Ни одного источника', at(q.s, q.none), { go: { s: q.s, f: 'miss' } });
  for (const q of g.seasons) for (const { t, E } of thin(q)) put('miss', 'thin', E.length, `Неполная озвучка «${t.voice}», ${name(t.provider)}`, `${solo ? '' : q.s + ' сезон, '}нет ${E.length > 1 ? 'серий' : 'серии'} ${runs(E)}`, { set: t.k, go: { s: q.s, f: 'thin' } });
  for (const [s, L] of group(g.levels.down, s => s.s || 1)) put('fail', 'fail', L.length, 'Не играет', places(L)[0], { list: L, go: { s, f: 'fail' } });
  for (const q of g.seasons) if (q.soon.length) put('soon', 'soon', q.soon.length, 'Ждём', at(q.s, q.soon.map(x => x.e)), { at: Math.min(...q.soon.map(x => x.at || Infinity)), go: { s: q.s, f: 'soon' } });
  for (const q of g.seasons) if (q.dark.length) put('look', 'dark', q.dark.length, 'Есть, но зрители не видят', at(q.s, q.dark), { go: { s: q.s, f: 'dark' } });
  for (const q of g.seasons) if (q.odd.length) put('look', 'odd', q.odd.length, 'Источник к серии, которой нет в списке', at(q.s, q.odd), { go: { s: q.s, f: 'clash' } });
  if (g.twice.length) put('look', 'twice', g.twice.length, 'Одна ссылка у разных серий', (g.twice.length > 1 ? many(g.twice.length, 'повтор', 'повтора', 'повторов') + ': ' : '') + some(g.twice.flat()), { list: g.twice.flat(), go: first(g.twice.flat()) });
  if (g.loose.length) put('look', 'loose', g.loose.length, 'Без номера серии', many(g.loose.length, 'источник', 'источника', 'источников'), { list: g.loose });
  for (const [k, t] of [['new', 'Новые, проверки не было'], ['link', 'Не проверены запуском'], ['hand', 'Включены вручную']]) if (g.levels[k].length) put('look', k, g.levels[k].length, t, some(g.levels[k]), { list: g.levels[k], go: { ...first(g.levels[k]), f: k } });
  if (g.old.length) put('look', 'old', g.old.length, 'Проверяли больше месяца назад', some(g.old), { list: g.old, go: first(g.old) });
  const order = Object.keys(PART), urgent = r => ['blind', 'drift', 'none'].includes(r.what) ? 0 : 1; return R.map((r, i) => ({ r, i })).sort((a, b) => order.indexOf(a.r.part) - order.indexOf(b.r.part) || urgent(a.r) - urgent(b.r) || b.r.n - a.r.n || a.i - b.i).map(q => q.r); // в разделе сверху то, где больше всего
}

// Правка словами: для экрана, выгрузки и загрузки. auto — что говорит площадка, если известно
export function tell(fix, auto) {
  if (!fix) return []; const L = [], A = new Map(auto ? sizes(auto) : []), by = K => [...group(K.map(k => k.split(':').map(Number)), a => a[0])].sort((a, b) => a[0] - b[0]).map(([s, E]) => `${s} сезон, ${E.length > 1 ? 'серии' : 'серия'} ${runs(E.map(a => a[1]))}`).join('; ');
  if (fix.seasons) L.push({ what: 'seasons', text: many(fix.seasons, 'сезон', 'сезона', 'сезонов') });
  for (const s of [...new Set([...Object.keys(fix.size || {}), ...Object.keys(fix.aired || {})])].map(Number).sort((a, b) => a - b)) { const n = fix.size?.[s], k = fix.aired?.[s], a = A.get(s); L.push({ what: 'size', s, text: n === 0 ? `${s} сезона нет` : `${s} сезон: ${[n !== undefined && serii(n), k !== undefined && `вышло ${k}`].filter(Boolean).join(', ')}`, was: a ? `${serii(a[0])}, вышло ${a[1]}` : '' }); }
  if (fix.add?.length) L.push({ what: 'add', text: `Добавлены: ${by(fix.add.map(a => a[0] + ':' + a[1]))}` }); if (fix.drop?.length) L.push({ what: 'drop', keys: fix.drop, text: `Таких серий нет: ${by(fix.drop)}` }); if (fix.skip?.length) L.push({ what: 'skip', keys: fix.skip, text: `Не нужны: ${by(fix.skip)}` }); return L;
}
