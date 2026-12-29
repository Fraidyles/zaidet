// Загрузка сериала целиком: ссылки, таблица, шаблон адреса или список с площадки → черновик, где видно, какая ссылка к какой серии.
// Чистые функции: ни сети, ни страницы, ни базы. Показывает черновик panel-load.js, записывает по кнопке panel.js.
import { closed } from './source.js';
const URL_ = /https?:\/\/[^\s"<>]+/gi, low = t => String(t || '').toLowerCase().replaceAll('ё', 'е'), int = t => /^\d{1,4}$/.test(String(t ?? '').trim()) ? +t : 0;
const tidy = u => u.replace(/[),.;\]]+$/, m => /\(/.test(u) && m[0] === ')' ? m : ''); // запятая или скобка после ссылки в неё не входят

// ——— номер серии из текста ———
const QUAL = /(?<!\d)(2160|1440|1080|720|576|480|360)\s*[pр](?![a-zа-я\d])|(?<![a-zа-я\d])(4k|4к|uhd|fullhd|full hd)(?![a-zа-я\d])/i, SIZE = /\d{3,4}\s*[xх×]\s*\d{3,4}|(?<!\d)16\s*[xх×:]\s*9(?!\d)/g, NOISE = /(?<!\d)(?:19|20)\d\d(?!\d)|\b[xh]\.?26[45]\b|\b(?:5\.1|7\.1|2\.0|10bit|8bit)\b|\d+\s*(?:кбит|мбит|kbps|fps|кадр|мин|min|мб|гб|mb|gb)(?![а-яa-z])/gi;
// «720» без буквы p — это серия, а не качество: у длинных аниме такие номера есть
const SEA = 'сезон[а-я]*|season|sezon|series(?=\\s*\\d)', EPI = 'сери[яийюе]+|сер|эпизод[а-я]*|выпуск[а-я]*|episodes?|epizod|seri[yj]a|seriia|ep|эп', KEY = new RegExp(`(?<![а-яa-z])(${SEA}|${EPI})(?![а-яa-z])`, 'i');
export const quality = (t, cell) => { const m = QUAL.exec(cell && /^\s*\d{3,4}\s*$/.test(t) ? t.trim() + 'p' : low(t)); return !m ? '' : m[1] ? (m[1] === '2160' ? '4К' : m[1] + 'p') : /4|uhd/.test(m[2]) ? '4К' : '1080p'; };
// → { s, e, e2, sure }: s и e — 0, если не нашли; e2 — вторая серия в том же ролике; sure — номер назван словом или видом «1x03», а не просто число
export function number(text) {
  const raw = low(text); let m;
  if ((m = /(?<![a-zа-я\d])s(\d{1,3})[\s._-]*e(?:p)?[\s._-]*(\d{1,4})(?:\s*[-–—+&]?\s*e?(\d{1,4})(?![\da-z]))?/.exec(raw))) return { s: +m[1], e: +m[2], e2: +m[3] === +m[2] + 1 ? +m[3] : 0, sure: true };
  if ((m = /(?<!\d)(\d{1,2})\s*[xх×]\s*(\d{1,4})(?:\s*[-–—]\s*(\d{1,4}))?(?!\d)/.exec(raw.replace(SIZE, ' ')))) return { s: +m[1], e: +m[2], e2: +m[3] === +m[2] + 1 ? +m[3] : 0, sure: true };
  const t = raw.replace(SIZE, ' ').replace(NOISE, ' ').replace(QUAL, ' '); if ((m = /(?<![a-zа-я\d])[eэ][\s._-]?(\d{1,4})(?!\d)/.exec(t)) && !KEY.test(t)) return { s: 0, e: +m[1], e2: 0, sure: true };
  const first = KEY.exec(t); if (first) { // «1 сезон 3 серия» или «сезон 1, серия 3»: где число у первого слова, там и у второго
    const N = '(\\d{1,4})(?:\\s*(?:[-–—,и&+]|и)\\s*(\\d{1,4}))?', end = '\\s*-?\\s*(?:я|й|ая|ой|ый|ю)?\\s*', before = new RegExp(`\\d${end}$`).test(t.slice(0, first.index)) && !(/^[a-z]/.test(first[0]) && /^[\s.:#_-]*\d/.test(t.slice(first.index + first[0].length))), pick = K => { const A = new RegExp(`(?<!\\d)${N}${end}(?:${K})(?![а-яa-z])`).exec(t), B = new RegExp(`(?<![а-яa-z])(?:${K})[\\s.:№#_-]*${N}`).exec(t); return (before ? A || B : B || A) || null; };
    const S = pick(SEA), E = pick(EPI); if (S || E) { const e = E ? +E[1] : 0, two = E && +E[2] === e + 1 ? +E[2] : 0; if (E || !/\d/.test(t.replace(S[0], ''))) return { s: S ? +S[1] : 0, e, e2: two, sure: true }; const rest = number(t.replace(S[0], ' ')); return { ...rest, s: +S[1] }; } }
  if ((m = /^[\s#№(\[]*(\d{1,4})(?:\s*[-–—]\s*(\d{1,4}))?\s*(?:[.):\]\s_–—-]|$)/.exec(t))) return { s: 0, e: +m[1], e2: +m[2] === +m[1] + 1 ? +m[2] : 0, sure: false };
  if ((m = /[#№]\s*(\d{1,4})(?!\d)/.exec(t))) return { s: 0, e: +m[1], e2: 0, sure: true }; if ((m = /(?:^|[\s_.–—-])(\d{1,4})\s*[)\].]*\s*$/.exec(t)) && !/^(?:360|480|576|720|1080|1440|2160)$/.test(m[1])) return { s: 0, e: +m[1], e2: 0, sure: false }; return { s: 0, e: 0, e2: 0, sure: false };
}
// номер из адреса файла: имя файла, а у общего имени вроде index.m3u8 — папка над ним
export function fromPath(link) {
  let p; try { p = decodeURIComponent(new URL(link).pathname); } catch { return { s: 0, e: 0, e2: 0, sure: false }; } const P = p.split('/').filter(Boolean); let f = (P.pop() || '').replace(/\.(?:m3u8|mp4|m4v|webm|mkv)$/i, ''); if (/^(?:index|master|playlist|manifest|video|stream|hls|main|\d{3,4}p)$/i.test(f)) f = P.pop() || '';
  if (/^[a-z]+-?\d+_\d+$/i.test(f)) return { s: 0, e: 0, e2: 0, sure: false }; // «video-123_456» — номер ролика на площадке, а не серии
  const a = number(f.replace(/[_+]/g, ' ').replace(/([a-z])[-.](?=\d)/gi, '$1 ').replace(/(\d)[-.](?=[a-z])/gi, '$1 ')); if (a.e && !a.s) { const up = P.reverse().map(x => /(?:^|[^a-z])(?:s|season|sezon|сезон)[\s._-]*(\d{1,2})(?!\d)/i.exec(x)?.[1] || /^(\d{1,2})[\s._-]*(?:season|sezon|сезон)/i.exec(x)?.[1]).find(Boolean); if (up) a.s = +up; } return a;
}

// ——— что вставили ———
const HEAD = { s: /^(?:сезон|season|s)$/, e: /^(?:серия|эпизод|№|номер|n|episode|ep|e|серии)$/, voice: /^(?:озвучка|перевод|студия|дубляж|voice|audio)$/, q: /^(?:качество|quality|q)$/, link: /^(?:ссылка|ссылки|url|link|адрес|видео)$/, name: /^(?:название|имя|title|name)$/ };
const row = (n, link, x) => ({ n, link, s: 0, e: 0, e2: 0, voice: '', q: '', name: '', how: '', ...x });
function table(lines) {
  const sep = lines.some(l => l.t.includes('\t')) ? '\t' : ';', C = lines.map(l => ({ n: l.n, c: l.t.split(sep).map(c => c.trim().replace(/^"([\s\S]*)"$/, '$1').replaceAll('""', '"').trim()) })), first = C[0].c.map(c => Object.keys(HEAD).find(k => HEAD[k].test(low(c))) || ''), head = first.filter(Boolean).length > 1 && !C[0].c.some(c => /^https?:/i.test(c)); let map = head ? first : null; const body = head ? C.slice(1) : C;
  if (!map) { const W = Math.max(...body.map(r => r.c.length)), col = i => body.map(r => r.c[i] || '').filter(Boolean), most = (i, f) => { const L = col(i); return L.length && L.filter(f).length > L.length * .6; }; map = Array(W).fill(''); const nums = [];
    for (let i = 0; i < W; i++) if (most(i, c => /^https?:/i.test(c)) && !map.includes('link')) map[i] = 'link'; else if (most(i, c => /^\d{1,4}$/.test(c)) && !(nums.length && col(i).every(c => /^(?:360|480|576|720|1080|1440|2160)$/.test(c)))) nums.push(i); else if (most(i, c => quality(c, true) && c.length < 12) && !map.includes('q')) map[i] = 'q'; else if (col(i).length && !map.includes('voice') && !most(i, c => number(c).sure)) map[i] = 'voice'; else if (most(i, c => number(c).sure)) map[i] = 'name';
    if (nums.length > 1) { map[nums[0]] = 's'; map[nums[1]] = 'e'; } else if (nums.length) map[nums[0]] = 'e'; }
  const at = k => map.indexOf(k); return { kind: 'table', cols: map, rows: body.filter(r => r.c.some(Boolean)).map(({ n, c }) => { const g = k => at(k) < 0 ? '' : c[at(k)] || '', a = number(g('name')), e = int(g('e')) || number(g('e')).e || a.e; return row(n, tidy(g('link') || c.find(x => /^https?:/i.test(x)) || ''), { s: int(g('s')) || number(g('s')).s || number(g('s')).e || a.s, e, voice: g('voice').slice(0, 60), q: quality(g('q'), true) || g('q').slice(0, 20), name: g('name').slice(0, 200), how: e ? 'text' : '' }); }) };
}
function links(lines) {
  const rows = []; let season = 0, wait = ''; for (const { n, t } of lines) {
    const L = (t.match(URL_) || []).map(tidy), text = t.replace(/<\/?[a-z][^>]*>/gi, ' ').replace(URL_, ' ').replace(/\s+/g, ' ').trim(); if (!L.length) { if (/^[\w-]{11}$/.test(t.trim()) && /[A-Z_\d-]/.test(t)) { rows.push(row(n, '', { bad: 'это не ссылка' })); continue; } const a = number(t); if (a.s && !a.e) season = a.s; wait = t.trim(); continue; } // строка без ссылки: заголовок «2 сезон» или название перед ссылкой
    L.forEach((link, i) => { const own = text || wait, a = own ? number(own) : { s: 0, e: 0 }, b = a.e ? { s: 0, e: 0 } : fromPath(link), hit = a.e ? a : b; rows.push(row(n, link, { s: a.s || b.s || season, e: L.length > 1 && !text ? 0 : hit.e, e2: hit.e2 || 0, q: quality(own), name: own.slice(0, 200), how: hit.e ? a.e ? 'text' : 'path' : '', sure: !!hit.sure })); }); wait = '';
  }
  return { kind: 'links', rows };
}
export const MASK = /\{\s*(s{1,2}|e{1,4}|сезон|серия)\s*\}/i, masked = t => /^https?:\/\/\S+$/i.test(t.trim()) && MASK.test(t);
export function fill(mask, s, list) { const pad = (k, v) => String(v).padStart(k.length > 4 ? 1 : k.length, '0'); return { kind: 'mask', rows: list.map((e, i) => row(i + 1, mask.trim().replace(new RegExp(MASK.source, 'gi'), (_, k) => { k = low(k); return pad(k, k[0] === 's' || k === 'сезон' ? s : e); }), { s, e, how: 'mask', sure: true })) }; }
// kind: '' — пусто, links, table, mask — шаблон (заполнит fill), list — страница со списком: откроет её площадка
export function read(text, lists = () => null) {
  const lines = String(text || '').split(/\r?\n/).map((t, i) => ({ n: i + 1, t })).filter(l => l.t.trim()); if (!lines.length) return { kind: '', rows: [] }; if (lines.length === 1) { const t = lines[0].t.trim(); if (masked(t)) return { kind: 'mask', mask: t, rows: [] }; const l = !/\s/.test(t) && lists(t); if (l) return { kind: 'list', ...l, url: t, rows: [] }; }
  const cells = c => lines.filter(l => l.t.split(c).length > 2 || (c === '\t' && l.t.includes('\t'))).length; if (cells('\t') > lines.length * .6 || (lines.length > 1 && cells(';') > lines.length * .8)) { const T = table(lines); if (T.rows.some(r => r.link)) return T; } return links(lines);
}
// список роликов с площадки: [{ ref, link, name, by, url }]. Номера берём из названий, только если им можно верить: у большинства есть и почти не повторяются
const head = L => { if (L.length < 2) return 0; let n = 0; while (n < L[0].length && L.every(t => t[n] === L[0][n])) n++; return L[0].slice(0, n).replace(/\d+$/, '').length; }; // одинаковое начало у всех названий: «Stingray - »
export function titles(list) {
  const cut = head(list.map(x => x.name || '').filter(Boolean)), A = list.map((x, i) => { const a = number(x.name || ''); return { x, i, a: a.e || !cut ? a : { ...number((x.name || '').slice(cut)), s: a.s } }; }), good = A.filter(r => r.a.e), sure = good.filter(r => r.a.sure).length > good.length * .6, uniq = new Set(good.map(r => r.a.s + ':' + r.a.e)).size, trust = good.length > list.length * .5 && uniq > good.length * .8 && (sure || good.every((r, i) => !i || r.a.e > good[i - 1].a.e) || good.every((r, i) => !i || r.a.e < good[i - 1].a.e));
  return { kind: 'list', trust, rows: A.map(({ x, i, a }) => row(i + 1, x.link, { ...(trust ? { s: a.s, e: a.e, e2: a.e2 || 0 } : { s: a.sure ? a.s : 0 }), name: x.name || '', q: quality(x.name), how: trust && a.e ? 'name' : '', by: x.by || '', url: x.url || '', bad: x.bad || '', len: x.len || 0 })) };
}

// ——— номера: что не названо, считаем по порядку или спрашиваем ———
// Ни у одной строки номера нет — по порядку с e0. У части есть — остальные ждут руки: угадывать опаснее, чем спросить
export function settle(rows, { s0 = 1, e0 = 1 } = {}) {
  const none = !rows.some(r => r.e && !r.bad), next = new Map(); return rows.map(r => { const s = r.s || s0; let e = r.e || 0, how = r.how; if (!e && none && !r.bad) { e = next.has(s) ? next.get(s) : e0; next.set(s, e + 1); how = 'order'; } return { ...r, s: r.fs || s, e: r.fe || e, how: r.fe ? 'hand' : how }; }); // вписанное руками остальных строк не сдвигает
}
// список вида «1–8, 10» → номера
export function spans(t) { const out = new Set(); for (const p of String(t || '').split(/[,;\s]+(?![-–—])/).filter(Boolean)) { const m = /^(\d{1,4})(?:\s*[-–—]\s*(\d{1,4}))?$/.exec(p.trim()); if (!m) return null; const a = +m[1], b = m[2] ? +m[2] : a; if (!a || b < a || b - a > 2000) return null; for (let i = a; i <= b; i++) out.add(i); } return [...out].sort((a, b) => a - b); }

// ——— что с каждой строкой ———
// kinds: [[номер, адаптер]]; have — источники этого сериала в базе; guide(s, e) → '' | 'none' — такой нет в списке | 'soon' — не вышла | undefined — списка нет;
// owner — выбранный владелец: чужой ролик к нему не записываем, если это видно по ссылке
// set: { voice, q, origin, pub }; seen: ref → { bad, warn } — что сказала площадка. can: true — пишем, false — нельзя, ask — решает человек
const same = (a, b) => low(a).trim() === low(b).trim(), WHO = { text: 'номер из строки', path: 'номер из имени файла', name: 'номер из названия', order: 'номер по порядку', hand: 'номер вписан', mask: 'по шаблону' };
export function judge(rows, { kinds, have = [], guide = () => undefined, set = {}, seen = new Map(), owner, alive = () => true }) {
  const refs = new Map(), taken = new Map(), epName = (s, e) => `${s} сезон, ${e} серия`; return rows.map((r, i) => {
    const hit = r.link ? kinds.map(([id, p]) => [id, p.match(r.link)]).find(a => a[1]) : null, provider = hit?.[0] || '', ref = hit?.[1] || '', voice = r.voice || set.voice || '', q = r.q || set.q || '', out = (can, say, what) => ({ ...r, i, provider, ref, voice, q, can: can === true, ask: can === 'ask', say, what, on: can === true ? r.on !== false : can === 'ask' ? r.on === true : false });
    if (r.bad) return out(false, r.bad, 'bad'); if (!r.link) return out(false, 'в строке нет ссылки', 'bad'); if (!hit) return out(false, kinds.map(([, p]) => p.why?.(r.link)).find(Boolean) || 'такую ссылку плеер не знает', 'bad'); const alien = owner?.url ? kinds.find(([id]) => id === provider)[1].theirs?.(ref, owner) : ''; if (alien) return out(false, alien, 'bad'); const shut = closed(ref); if (shut && set.pub !== false) return out(false, `${shut}, всем такую показывать нельзя`, 'bad');
    const k = provider + '|' + ref; if (refs.has(k)) return out(false, `такая же ссылка в строке ${refs.get(k)}`, 'twice'); refs.set(k, r.n); if (!r.e) return out(false, 'номер серии не нашёл, впиши', 'num');
    const old = have.find(s => s.provider === provider && s.parts.some(p => p.ref === ref)); if (old) return (old.s || 1) === r.s && old.e === r.e && old.parts.length === 1 ? out(false, 'уже есть', 'had') : out(false, `эта ссылка уже стоит: ${epName(old.s || 1, old.e || 0)}`, 'had');
    const v = seen.get(k); if (v?.bad) return out(false, v.bad, 'bad'); const cell = [r.s, r.e, low(voice), provider].join('|'), dup = taken.get(cell); taken.set(cell, dup || r.n); if (dup) return out('ask', `вторая ссылка на эту серию, первая в строке ${dup}`, 'dup');
    const here = have.filter(s => (s.s || 1) === r.s && s.e === r.e && s.provider === provider && same(s.voice, voice)); if (here.some(alive)) return out('ask', 'у серии уже есть источник в этой озвучке', 'dup'); const g = guide(r.s, r.e), how = WHO[r.how] || '';
    if (g === 'none') return out('ask', 'в списке серий такой нет', 'odd'); if (r.e2) return out(true, `две серии в одном ролике, запишу как ${r.e}-ю`, 'two'); if (g === 'soon') return out(true, 'по списку ещё не вышла', 'soon'); return out(true, [how, here.length ? 'прежняя ссылка не играет' : '', v?.warn || ''].filter(Boolean).join(', '), r.how === 'order' ? 'order' : v?.warn ? 'warn' : 'ok'); });
}
// готовые записи для базы. order — какой по счёту источник у серии
export const ready = (rows, { tid, title, set, have = [] }) => rows.filter(r => r.on).map(r => ({ tid, title, provider: r.provider, parts: [{ ref: r.ref, len: r.len || 0 }], lang: 'ru', voice: r.voice.trim(), q: r.q.trim(), origin: set.origin, pub: !!set.pub, note: (set.note || '').trim(), s: r.s, e: r.e, order: have.filter(s => (s.s || 1) === r.s && s.e === r.e).length + 1, st: 'check' }));
