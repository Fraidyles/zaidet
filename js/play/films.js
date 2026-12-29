// Загрузка фильмов пачкой: скопированная страница площадки или список ссылок → ролики → фильмы → какой это фильм в каталоге.
// Чистые функции: ни сети, ни базы. Страницу площадки открывает и копирует человек, сами мы её не обходим: условия VK это запрещают (п. 6.3.9).
// Показывает и записывает panel-films.js. Список наших фильмов, которых нет в каталоге, отдаёт films.py.
import { closed, web } from './source.js';
const low = t => String(t || '').toLowerCase().replaceAll('ё', 'е'), flat = t => String(t || '').replace(/[\s\u00a0]+/g, ' ').trim();
export const key = t => low(t).normalize('NFC').replace(/[^a-zа-я0-9]+/g, ' ').trim();
const TIME = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/, NUM = new Date().getFullYear() + 1, YEAR = /(?<!\d)(?:19|20)\d\d(?!\d)/g, okY = y => y > 1900 && y <= NUM;

// ——— скопированная страница: у каждого ролика несколько ссылок с одним номером, у картинки длина, у подписи название ———
// match(ссылка) → номер ролика или null. said — сколько видео на странице, если она это пишет
const DULL = /^(?:[\d.,\s]*(?:k|m|тыс\.?|млн\.?)?\s*(?:просмотр[а-я]*|видео|views?)|(?:\d+\s+)?(?:секунд|минут|час|день|дн|недел|месяц|год|лет)[а-я]*\s+назад|(?:вчера|сегодня)(?:\s+в\s+[\d:]+)?|hd|full ?hd|4[kк]|2k|new|live|\d+%|смотреть(?: позже)?|открыть)$/i; // подписи площадки целиком: «Сегодня отдыхаю» — это уже фильм
export function cards(html, match) {
  const d = new DOMParser().parseFromString(html, 'text/html'), M = new Map(), words = e => { const W = d.createTreeWalker(e, NodeFilter.SHOW_TEXT), out = []; while (W.nextNode()) { const t = flat(W.currentNode.data); if (t && !/^(?:STYLE|SCRIPT)$/.test(W.currentNode.parentElement?.tagName)) out.push(t); } return out; };
  const clock = L => { const m = L.map(t => TIME.exec(t)).find(Boolean); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : 0; }, link = a => { const h = a.getAttribute('href') || ''; return /^https?:/i.test(h) ? h : /^\/(?!\/)/.test(h) ? 'https://vkvideo.ru' + h : ''; };
  const A = [...d.querySelectorAll('a[href]')].map(a => [a, match(link(a))]).filter(a => a[1]); for (const [a, k] of A) {
    const r = M.get(k) || M.set(k, { k, link: link(a).split(/[?#]/)[0], name: '', len: 0, at: [] }).get(k), W = words(a); r.at.push(a); r.len ||= clock(W);
    for (const t of [...W, ...[a, ...a.querySelectorAll('[title],[aria-label],[alt]')].flatMap(e => ['title', 'aria-label', 'alt'].map(n => flat(e.getAttribute(n))))]) if (t.length > r.name.length && t.length < 300 && !TIME.test(t) && !DULL.test(t) && /[a-zа-яё]/i.test(t)) r.name = t;
  }
  for (const r of M.values()) { for (let e = r.at[0].parentElement, n = 0; !r.len && e && n < 6 && [...e.querySelectorAll('a[href]')].every(a => { const k = match(link(a)); return !k || k === r.k; }); e = e.parentElement, n++) r.len = clock(words(e)); delete r.at; } // длина бывает рядом со ссылкой, а не внутри: ищем в той же карточке
  return { list: [...M.values()], said: +(/(?:^|[^\d\s])\s*(\d[\d\s\u00a0]{0,8})[\s\u00a0]видео(?![а-яё])/i.exec(words(d.body).join(' · '))?.[1] || '').replace(/\D/g, '') || 0 };
}
// просто ссылки, по одной в строке: название — то, что рядом
export const lines = (text, match) => String(text || '').split(/\r?\n/).flatMap(t => (t.match(/https?:\/\/[^\s"<>]+/gi) || []).map(u => ({ k: match(u), link: u, name: flat(t.replace(/https?:\/\/[^\s"<>]+/gi, ' ')).replace(/^[-–—•.\s]+|[-–—\s]+$/g, ''), len: 0 })));

// ——— название ролика → фильм ———
const WORD = '(?:художественный фильм|полнометражный мультфильм|мультфильм|кинофильм|киносказка|фильм|х/ф|м/ф|комедия|драма|мелодрама|детектив|сказка|кино)', JUNK = /(?<![а-яa-z])(?:трейлер|тизер|teaser|trailer|анонс|интервью|отрыв[а-я]+|фрагмент[а-я]*|нарезк[а-я]*|клип|за кадром|съемк[а-я]*|репортаж|новости|пресс-конференци[а-я]*|премьер[а-я]* в|поздравля[а-я]*|экскурси[а-я]*|мастер-класс|фильм о фильме|обзор|прямая трансляция|прямой эфир|дайджест|лучшие моменты|промо[а-я]*|афиша|скоро в кино|смотрите в кино|в кино с)(?![а-яa-z])/;
const PARTS = '(?:серия|серии|сер\\.?|часть|части)', TAIL = new RegExp(`[\\s,.:–—-]*(?:(?<a>\\d{1,2})\\s*(?:-?\\s*(?:я|ая|й))?\\s*${PARTS}|${PARTS}\\s*(?<b>\\d{1,2}))\\s*$`, 'i'), WHOLE = new RegExp(`[\\s,.:–—-]*(?:все\\s+(?:серии|части)|\\d{1,2}\\s*(?:-|–|—|и|,|&)\\s*\\d{1,2}\\s*(?:-?\\s*(?:я|ая))?\\s*${PARTS})\\s*$`, 'i');
const GEN = [['мелодрам', 'Мелодрама'], ['комеди', 'Комедия'], ['детектив', 'Детектив'], ['приключ', 'Приключения'], ['фантаст', 'Фантастика'], ['сказ', 'Фэнтези'], ['фэнтези', 'Фэнтези'], ['воен', 'Военное'], ['истори', 'История'], ['музык', 'Музыка'], ['мюзикл', 'Музыка'], ['кримин', 'Криминал'], ['триллер', 'Триллер'], ['ужас', 'Ужасы'], ['спорт', 'Спорт'], ['детск', 'Семейное'], ['семейн', 'Семейное'], ['боевик', 'Боевик']];
const surname = p => { const W = flat(p.replace(/[.«»"]/g, ' ')).split(' ').filter(w => w.length > 1); return W.at(-1) || ''; };
export function title(raw) {
  const s = flat(raw).replace(/&quot;/g, '"'), cut = s.search(/\s*[(|[]/), at = cut > 0 ? cut : s.length; let head = s.slice(0, at).trim(), tail = s.slice(at); const whole = WHOLE.test(head); head = head.replace(WHOLE, ''); let part = 0;
  const grab = t => { const m = TAIL.exec(t); if (m) part = +(m.groups.a || m.groups.b); return m ? t.slice(0, m.index) : t; }; head = grab(head); if (!part && !whole) for (const t of tail.split(/[()|[\],]/)) if (new RegExp(`^\\s*(?:\\d{1,2}[^а-яё]{0,3}(?:я|ая)?\\s*${PARTS}|${PARTS}\\s*\\d{1,2})\\s*$`, 'i').test(t)) grab(t);
  const Y = [...tail.matchAll(YEAR)].map(m => +m[0]).filter(okY); let y = Y.at(-1) || 0; if (!y) { const m = /^(.*\S)[\s,.]+((?:19|20)\d\d)\s*(?:г\.?|год[а]?)?$/i.exec(head); if (m && okY(+m[2]) && /[a-zа-яё]/i.test(m[1])) { head = m[1]; y = +m[2]; } }
  const dir = (/реж(?:исс[её]р(?:ы|а)?)?\s*[.:]*\s*([^()|[\]]+)/i.exec(s)?.[1] || '').replace(YEAR, '').split(/,|\sи\s/).map(surname).filter(w => /^[А-ЯЁA-Z]/.test(w) && w.length > 2).slice(0, 4), junk = JUNK.test(low(s));
  head = head.replace(/[\s,.:–—-]+$/, '').replace(new RegExp(`^${WORD}\\s*[:.-]?\\s*(?=["«“])`, 'i'), ''); const q = /^["«“]([^"»”]+)["»”]$/.exec(head); if (q) head = q[1]; const g = []; for (const t of tail.split(/[()|,[\]]/).filter(t => !/реж/i.test(t))) for (const [k, v] of GEN) if (low(t).includes(k) && !g.includes(v)) { g.push(v); break; } if (/(?<![а-яa-z])драма/.test(low(tail)) && !g.includes('Драма')) g.push('Драма');
  const more = /^\s*\(([^()]*(?:выпуск|истори[яи]|фильм\s+\S|том|глава)[^()]*)\)/i.exec(tail)?.[1] || ''; // «Ну, погоди! (выпуск 2)»: скобки — часть названия
  return { t: flat(head) + (more && !/реж|(?:19|20)\d\d|драма|фильм\s+о\s/i.test(more) ? ` (${flat(more)})` : ''), y, dir, part, whole, junk, g: g.slice(0, 4), toon: /мульт|м\/ф|анимац/.test(low(s)) };
}

// ——— ролики → фильмы ———
// page(ролик) — чья страница: по ней и по названию собираем части одного фильма
export const LONG = 40 * 60, TINY = 10 * 60, MOST = 6; // фильм; трейлер или ролик; частей в одном источнике
export const span = n => { const h = Math.floor(n / 3600), m = Math.round(n / 60) % 60; return n < 60 ? 'меньше минуты' : [h ? h + ' ч' : '', m || !h ? m + ' мин' : ''].filter(Boolean).join(' '); };
export function films(list, page = () => '') {
  const G = new Map(), out = [], one = (c, x) => ({ id: c.k, list: [c], len: c.len || 0, own: page(c), ...title(c.name), raw: c.name, ...x });
  for (const c of list) { const f = one(c); if (!f.part || !f.t || f.junk) { out.push(f); continue; } const k = f.own + '|' + key(f.t), L = G.get(k) || G.set(k, []).get(k); let g = L.find(g => g.y === f.y) || L.find(g => Math.abs(g.y - f.y) < 4 && !g.parts.some(p => p.part === f.part)); if (!g) { g = { y: f.y, parts: [] }; L.push(g); out.push(g); } g.parts.push(f); } // у «Войны и мира» год у каждой серии свой
  return out.flatMap(g => { if (!g.parts) return [g]; const P = new Map(), more = []; for (const f of g.parts) P.has(f.part) ? more.push(f) : P.set(f.part, f); const L = [...P.values()].sort((a, b) => a.part - b.part), a = L[0], n = L.length, gap = [...Array(L.at(-1).part)].map((_, i) => i + 1).filter(i => !P.has(i));
    const f = { ...a, id: a.id, list: L.map(x => x.list[0]), len: L.every(x => x.len) ? L.reduce((s, x) => s + x.len, 0) : 0, n, gap, twin: more.length, blind: n > 1 && !L.every(x => x.len) }; return [f, ...(more.length ? more.map(x => ({ ...x, copy: true })) : [])]; });
}

// ——— указатель: по названию находим фильм ———
// Полное имя главнее. У «Кавказская пленница, или Новые приключения Шурика» подходит и первая половина, но только вместе с годом
const halves = t => { const m = /^(.{4,}?)(?:,\s*или|\s+или|[.:]\s)\s*\S/i.exec(flat(t)); return m ? key(m[1]) : ''; };
export function index(rows) { // rows — [{ id, t, y, min, names, dirs, x | far }]
  const M = new Map(), Y = new Map(), put = (k, r, half) => { if (k) { const L = M.get(k) || M.set(k, []).get(k); if (!L.some(a => a[0] === r)) L.push([r, half]); } }; for (const r of rows) { for (const t of r.names) put(key(t), r, false); for (const t of r.names) put(halves(t), r, true); if (r.y) (Y.get(r.y) || Y.set(r.y, []).get(r.y)).push(r); } return { M, Y, rows, id: new Map(rows.map(r => [r.id, r])) };
}
export const mine = x => ({ id: x.id, t: x.t, y: x.y || 0, min: x.min || 0, names: [x.t, x.o, ...(x.a || [])].filter(Boolean), dirs: [], film: !!x.film, x });
export const wiki = r => ({ id: 'f' + r[0], t: r[1], y: r[2] || 0, min: r[3] || 0, tt: r[4], dirs: r[5], names: [r[1], ...r[6]], w: r[7], toon: r[8], g: r[9], film: true, far: true });

const near = (a, b) => { a = low(a); b = low(b); let i = 0; while (i < a.length && a[i] === b[i]) i++; return a === b || (i >= 4 && Math.abs(a.length - b.length) < 3 && i >= Math.min(a.length, b.length) - 2); };
// насколько это тот фильм: { sure, why, v }. why — что не сошлось, простыми словами
export function weigh(f, r, half) {
  const dy = f.y && r.y ? Math.abs(f.y - r.y) : null, dir = f.dir.length && r.dirs.length ? f.dir.some(a => r.dirs.some(b => near(a, b))) : null, k = f.len && r.min > 9 ? f.len / 60 / r.min : null, bad = [];
  if (dir === false) bad.push('другой режиссёр'); if (dy !== null && dy > (dir ? 3 : 1)) bad.push(`год другой: ${r.y}`); if (k !== null && (k < .6 || k > 1.7) && !f.whole) bad.push(`фильм идёт ${span(r.min * 60)}, а ролик ${span(f.len)}`);
  if (dy === null && !dir && !(k !== null && k > .88 && k < 1.12 && !half)) bad.push('в названии нет года'); return { sure: !bad.length, why: bad.join(', '), v: (half ? 0 : 4) + (dir ? 4 : 0) + (dy === null ? 0 : dy < 1 ? 4 : dy < 2 ? 3 : dy < 4 ? 1 : -2) + (k === null ? 0 : k > .85 && k < 1.15 ? 2 : k < .6 || k > 1.7 ? -1 : 0) - (dir === false ? 4 : 0) };
}
// cat, far — указатели каталога и Wikidata, by — номер → фильм каталога, tt — IMDb → фильм каталога. guess(f) — похожие названия, когда точного нет
export function find(f, { cat, far, by = new Map(), tt = new Map(), guess = () => [] }) {
  const K = [key(f.t), halves(f.t)].filter(Boolean), look = I => { const S = new Map(); if (I) for (const [i, k] of K.entries()) for (const [r, half] of I.M.get(k) || []) if (!S.has(r)) S.set(r, { r, ...weigh(f, r, half || i > 0) }); return [...S.values()].sort((a, b) => b.v - a.v); }, home = r => r.far ? by.get(r.id) || (r.tt && tt.get(+r.tt.slice(2))) || null : r.x;
  const A = look(cat).map(a => { const w = far?.id?.get(a.r.id); return w && !a.r.dirs.length ? { r: a.r, ...weigh(f, { ...a.r, dirs: w.dirs, min: a.r.min || w.min }, false) } : a; }), F = look(far), own = A.filter(a => a.r.film), ser = A.find(a => !a.r.film), pick = L => { const S = L.filter(a => a.sure); return S.length === 1 || (S.length > 1 && S[0].v > S[1].v) ? S[0] : null; };
  const one = new Map(); for (const a of [...own, ...F]) { const x = home(a.r), id = x?.id || a.r.id, b = one.get(id); if (!b || a.v > b.v || (a.sure && !b.sure)) one.set(id, { ...a, x, id, v: Math.max(a.v, b?.v || 0) }); } // один и тот же фильм бывает и в каталоге, и в списке; каталог не главнее: у однофамильцев решают режиссёр и год
  const c = pick([...one.values()].sort((a, b) => b.v - a.v)); if (c && !(ser?.sure && ser.v >= c.v)) return { hit: c.x ? { id: c.id, x: c.x } : { id: c.id, far: c.r }, how: c.x ? 'cat' : 'far', opts: [] }; if (ser && !own.length && !F.length) return { ser: ser.r.x, how: '', opts: [] };
  const seen = new Set(), opts = []; for (const a of [...own, ...F].sort((a, b) => b.v - a.v)) { const x = home(a.r), id = x?.id || a.r.id, same = !x && own.some(o => o.r.y === a.r.y && key(o.r.t) === key(a.r.t)); if (seen.has(id) || same) continue; seen.add(id); opts.push({ id, t: x?.t || a.r.t, y: x?.y || a.r.y, why: a.sure ? 'есть ещё один такой же' : a.why, ...(x ? { x } : { far: a.r }) }); }
  if (!opts.length) for (const r of guess(f)) { const x = home(r), id = x?.id || r.id; if (seen.has(id)) continue; seen.add(id); opts.push({ id, t: x?.t || r.t, y: x?.y || r.y, why: 'похожее название', ...(x ? { x } : { far: r }) }); } return { how: '', opts: opts.slice(0, 4) };
}
// похожие: те же слова с одной-двумя ошибками, год рядом
export function alike(f, I, top = 3) {
  const a = key(f.t); if (a.length < 4 || !f.y) return []; const R = []; for (const y of [f.y - 1, f.y, f.y + 1]) for (const r of I?.Y.get(y) || []) { let b = 9; for (const t of r.names) { const k = key(t); if (Math.abs(k.length - a.length) < 4) b = Math.min(b, gap(a, k, 3)); } if (b <= (a.length > 9 ? 3 : 1)) R.push([r, b]); } return R.sort((x, y) => x[1] - y[1]).slice(0, top).map(x => x[0]);
}
function gap(a, b, most) { let P = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const N = [i]; let m = i; for (let j = 1; j <= b.length; j++) { N[j] = Math.min(P[j] + 1, N[j - 1] + 1, P[j - 1] + (a[i - 1] !== b[j - 1])); m = Math.min(m, N[j]); } if (m > most) return 9; P = N; } return P[b.length]; }

// ——— новое произведение ———
const hash = s => { let a = 5381, b = 52711; for (const c of s) { a = (a * 33 ^ c.charCodeAt(0)) >>> 0; b = (b * 31 + c.charCodeAt(0)) >>> 0; } return a.toString(36) + b.toString(36); };
// нигде нет — заводим по тому, что написано на странице. Номер считается из названия и года: второй раз тот же фильм не заведётся
export const made = f => 'm' + hash(key(f.t) + '|' + f.y).slice(0, 14);
export function fresh(f, r, more = {}, traits = () => []) {
  const g = r?.g?.length ? r.g : f.g, ok = u => web(u) && !closed(u) ? u : ''; return { id: r?.id || made(f), k: 'film', film: true, toon: r ? r.toon || 0 : f.toon ? 1 : 0, t: (r?.t || f.t).slice(0, 200), o: '', y: r?.y || f.y || null, ep: 1, all: 1, seasons: 0, min: r?.min > 9 ? r.min : f.len ? Math.round(f.len / 60) : 100, sc: 0, g, img: ok(more.img) || (r?.tt ? `https://images.metahub.space/poster/medium/${r.tt}/img` : ''), d: (more.d || '').slice(0, 300), url: ok(more.url), on: false, dub: 'native', dubs: [], lo: 2, p: '', r: '', sim: [], f: traits(g) };
}

// ——— что с каждым фильмом ———
// to(id) — выбранное руками: { id, x | far } или 'new'. boss(own) — владелец страницы: { id } | { pre } | null. have — источники в базе, ban(f) — почему студия против
// can: true — пишем, 'ask' — решает человек, false — нельзя
export function judge(F, { res, fix = new Map(), boss = () => null, have = new Map(), taken = () => [], ban = () => '', where = () => '' }) {
  const seen = new Map(); return F.map((f, i) => {
    const w = fix.get(f.id) || {}, R = res.get(f.id) || { opts: [] }, hit = w.to || R.hit || null, out = (can, say, what) => ({ ...f, i, hit: w.to === 'new' ? null : hit, neu: w.to === 'new', opts: R.opts || [], ser: R.ser, hand: !!w.to, can: can === true, ask: can === 'ask', say, what, on: can === true ? w.on !== false : can === 'ask' ? w.on === true : false });
    const old = f.list.map(c => have.get(c.k)).filter(Boolean); if (old.length) return out(false, `уже есть: ${old[0]}`, 'had'); const o = boss(f.own); if (!o) return out(false, `страница не из списка владельцев${where(f.own) ? ': ' + where(f.own) : ''}`, 'alien'); if (!w.to && !w.on) { if (f.junk && !(hit && f.len >= LONG)) return out(false, 'не фильм: трейлер, интервью или отрывок', 'junk'); if (f.len && f.len < TINY) return out(false, `короткий ролик, ${span(f.len)}`, 'junk'); }
    if (!f.t) return out(false, 'названия не видно', 'junk'); const no = ban(f); if (no) return out(false, no, 'ban'); if (f.list.length > MOST) return out(false, `это сериал, ${f.list.length} серий: загрузи их на его странице`, 'ser'); if (R.ser && !w.to) return out(false, `на сайте это сериал: загрузи серии на его странице`, 'ser');
    const id = w.to === 'new' ? made(f) : hit?.id; if (!id) return out('ask', R.opts?.length ? `не уверен: ${R.opts[0].why}` : f.y ? 'нигде не нашёл. Поставишь галочку — заведу по названию и году со страницы' : 'нигде не нашёл, и года в названии нет', R.opts?.length ? 'which' : 'none');
    const dup = seen.get(id); if (dup) return out('ask', 'второй ролик того же фильма, первый уже в списке', 'dup'); if (f.gap?.length) return out('ask', `нет ${f.gap.length > 1 ? 'серий' : 'серии'} ${f.gap.join(', ')}`, 'gap'); if (f.n === 1 && f.part) return out('ask', `вставлена только ${f.part}-я серия`, 'gap'); if (f.blind) return out('ask', 'не видно длину серий, без неё фильм из частей не собрать', 'gap');
    if (f.len && f.len < LONG && !w.to) return out('ask', `короткий, ${span(f.len)}: короткометражка или отрывок?`, 'short'); const T = taken(id, f.own); if (T.length) return out('ask', `у фильма уже есть ${T[0]}`, 'has'); seen.set(id, true); return out(true, w.to ? 'выбран тобой' : R.how === 'cat' ? 'есть на сайте' : 'заведу на сайте', R.how === 'cat' || hit?.x ? 'cat' : 'far');
  });
}
