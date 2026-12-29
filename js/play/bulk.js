// Массовая правка источников: что изменится, что нет и почему, и как вернуть именно эту операцию. Чистые функции, без базы и страницы.
// Правило одно: операция трогает только свои поля. Поэтому и возврат меняет только их, а всё, что поменяли позже, остаётся.
import { badSource, sid, who } from './source.js'; import { secret } from './cache.js'; import { level, LEVEL } from './grid.js'; import { epName, voice } from './time.js';
export const DO = { voice: 'Озвучка', q: 'Качество', origin: 'Владелец', pub: 'Кому показывать', order: 'Порядок', shift: 'Номера серий', off: 'Отключить', on: 'Включить', drop: 'Удалить' };
export const KEY = { voice: ['voice'], q: ['q'], origin: ['origin'], pub: ['pub'], order: ['order'], off: ['st'], on: ['st'], shift: ['s', 'e'], drop: [], mark: ['st', 'ck'], add: [] }; // mark — итоги проверки (diag.js), add — загрузка фильмов (films.js): считает их не этот файл, а возвращает он
export const PACK = 8, MOVE = 5; // сколько источников за одну запись. Перенос на другой номер — это удалить и создать, проверок у базы больше
const flat = v => v && typeof v === 'object' ? JSON.stringify(Object.entries(v).sort((a, b) => a[0] < b[0] ? -1 : 1)) : v ?? '', nil = v => v === undefined ? null : v, eq = (a, b) => flat(a) === flat(b), // порядок полей у базы свой
   pick = (o, K) => Object.fromEntries(K.map(k => [k, nil(o[k])]));
// записать поля поверх источника. null — поля раньше не было, его и не оставляем
export const lay = (s, x) => { const o = { ...s }; for (const [k, v] of Object.entries(x)) if (v === null) delete o[k]; else o[k] = v; return o; };
// как значение звучит словами
export const tell = (k, v, owners) => k === 'ck' ? v?.text ? `«${v.text}»` : 'не проверялся' : k === 'pub' ? v ? 'всем' : 'только мне' : k === 'order' ? v ? `${v}-й` : 'не указан' : k === 'origin' ? who(owners, v) || 'нет в списке' : k === 'st' ? { on: 'включён', check: 'ждёт проверки', down: 'не играет', off: 'отключён' }[v] || 'не указан' : (v ?? '') === '' ? 'пусто' : `«${v}»`;
export const place = x => x.e ? epName(x) : '';
// чего не хватает в самой команде. Пустая строка — можно смотреть изменения
export function lacks(ch) {
  if (!ch?.k) return 'Выбери, что сделать'; if (ch.k === 'voice' && String(ch.v ?? '').trim().length > 60) return 'Озвучка длиннее 60 знаков'; if (ch.k === 'q' && String(ch.v ?? '').trim().length > 20) return 'Качество длиннее 20 знаков';
  if ((ch.k === 'voice' || ch.k === 'q') && !String(ch.v ?? '').trim()) return ch.k === 'voice' ? 'Впиши озвучку' : 'Впиши качество'; if (ch.k === 'origin' && !ch.v) return 'Выбери владельца'; if (ch.k === 'pub' && typeof ch.v !== 'boolean') return 'Выбери, кому показывать';
  if (ch.k === 'order' && !(Number.isInteger(ch.v) && ch.v > 0 && ch.v < 100)) return 'Впиши место от 1 до 99';
  if (ch.k === 'shift' && !ch.de && !ch.s) return 'Впиши, на сколько сдвинуть серии, или новый сезон'; return '';
}
export const say = (ch, owners) => ch.k === 'mark' ? 'Итоги проверки' : ch.k === 'add' ? 'Загрузка фильмов' : ch.k === 'shift' ? [ch.s ? `Перенести в ${ch.s} сезон` : '', ch.de ? `${ch.s ? 'сдвинуть' : 'Сдвинуть'} серии на ${ch.de > 0 ? '+' : '−'}${Math.abs(ch.de)}` : ''].filter(Boolean).join(', ') : KEY[ch.k].length && ch.k !== 'on' && ch.k !== 'off' ? `${DO[ch.k]}: ${tell(ch.k, typeof ch.v === 'string' ? ch.v.trim() : ch.v, owners)}` : DO[ch.k];

// Что будет с каждым источником. g: yes — изменю, same — уже так, no — не смогу, why — почему. set — новые значения, was — прежние
// all — все источники, что есть: переносить поверх существующего нельзя. known(сезон, серия) — есть ли такая серия в списке
export function plan(list, ch, { owners, all, known }) {
  const ids = new Set(all.map(s => s.id)), move = new Set(list.map(s => s.id)), spot = s => [s.tid, s.s || 1, s.e, s.voice || '', s.provider, s.origin].join('|'), stay = ch.k === 'shift' ? new Set(all.filter(s => s.e && !move.has(s.id)).map(spot)) : null, seen = new Set(), name = ch.k === 'voice' || ch.k === 'q' ? String(ch.v).trim() : ch.v;
  return list.map(s => {
    const r = { id: s.id, tid: s.tid, s: s.s, e: s.e, at: s.at, cur: s, g: 'yes', why: '', warn: '' }, no = why => ({ ...r, g: 'no', why }), same = why => ({ ...r, g: 'same', why });
    if (s.veil) return no('в адресе ключ, а из базы источник ещё не прочитан'); if (ch.k === 'drop') return secret(s) ? no('в адресе ключ: в резервную копию такой не кладу, удали его отдельно') : { ...r, drop: true };
    const set = ch.k === 'off' ? { st: 'off' } : ch.k === 'on' ? { st: 'check' } : ch.k === 'shift' ? { s: ch.s || s.s || 1, e: s.e + (ch.de || 0) } : { [ch.k]: name };
    if (ch.k === 'on' && s.st !== 'off') return same('не отключён'); if (ch.k === 'shift' && !s.e) return no('это не серия, номера у него нет'); if (Object.entries(set).every(([k, v]) => eq(s[k], v))) return same('уже так');
    if (ch.k === 'origin' && !owners.has(set.origin)) return no('такого владельца нет в списке'); if (ch.k === 'shift' && (set.e < 1 || set.e > 9999)) return no(`номер серии станет ${set.e}`);
    const v = lay(s, set), e = badSource(v); if (e) return no(wordy(e)); Object.assign(r, { set, was: pick(s, Object.keys(set)) });
    if (ch.k === 'shift') { r.nid = sid(v); if (ids.has(r.nid) || seen.has(r.nid)) return no('эта же ссылка уже стоит на той серии'); seen.add(r.nid); r.warn = [known?.(set.s, set.e) === 'none' ? 'в списке серий такой нет' : '', stay.has(spot(v)) ? 'там уже есть источник в этой озвучке' : ''].filter(Boolean).join(', '); }
    return r;
  });
}
const wordy = t => t ? t[0].toLowerCase() + t.slice(1) : '';

// Вернуть как было. op — операция из истории, done — номера, которые она изменила и которые ещё не вернули, cur — что лежит в базе сейчас.
// Значение с тех пор поменяли ещё раз — не трогаем и говорим, что там теперь
export function undo(op, done, cur, { owners }) {
  const ok = new Set(done); return op.items.filter(x => ok.has(x.id)).map(x => {
    const now = x.nid || x.id, s = cur.get(now), r = { id: now, tid: x.tid, s: x.s, e: x.e, at: s?.at, cur: s, g: 'yes', why: '', warn: '' }, no = why => ({ ...r, g: 'no', why });
    if (op.kind === 'drop') return s ? no('такой источник уже добавили заново') : !owners.has(x.doc.origin) ? no('его владельца больше нет в списке') : { ...r, id: x.id, doc: { ...x.doc } };
    if (op.kind === 'add') return !s ? { ...r, g: 'same', why: 'уже удалён' } : s.veil || secret(s) ? no('в адресе ключ, удали его отдельно') : { ...r, drop: true, warn: s.st === 'on' && s.pub ? 'зрители его уже видят' : '' }; // добавленное возвращаем удалением, что бы с ним ни сделали потом
    if (!s) return no('с тех пор удалён или переставлен'); if (s.veil) return no('в адресе ключ, а из базы источник ещё не прочитан');
    const K = Object.keys(x.to), moved = K.filter(k => !eq(s[k], x.to[k])); if (moved.length) return moved.every(k => eq(s[k], x.was[k])) && moved.length === K.length ? { ...r, g: 'same', why: 'уже как было' } : no(`с тех пор изменили ещё раз: сейчас ${moved.map(k => tell(k, s[k], owners)).join(', ')}`);
    if (x.was.origin && !owners.has(x.was.origin)) return no('прежнего владельца больше нет в списке'); const v = lay(s, x.was), e = badSource(v); if (e) return no(wordy(e)); Object.assign(r, { set: { ...x.was }, was: pick(s, K) }); if (x.nid) { r.nid = x.id; if (cur.has(x.id)) return no('на прежнем месте уже стоит такая же ссылка'); } return r;
  });
}

// что отправить в базу (desk.js). at — версия, которую видел человек: в базе другая — источник не тронем
export const change = r => r.add ? { id: r.id, tid: r.tid, v: r.add, fresh: true } : r.doc ? { id: r.id, tid: r.tid, v: r.doc, fresh: true } : r.drop ? { id: r.id, tid: r.tid, v: null, was: r.at, strict: true } : r.nid ? { id: r.nid, tid: r.tid, v: lay(r.cur, r.set), fresh: true, from: { id: r.id, was: r.at } } : { id: r.id, tid: r.tid, v: lay(r.cur, r.set), was: r.at };
const bare = ({ id, by, veil, ...d }) => d;
// строка резервной копии: только то, что операция меняет. Удаляем — источник целиком. Добавляем — прежнего нет, помним название и завели ли само произведение (neu)
export const item = r => ({ id: r.id, tid: r.tid, ...(r.e ? { s: r.s, e: r.e } : {}), ...(r.at ? { at: r.at } : {}), ...(r.nid ? { nid: r.nid } : {}), ...(r.add ? { t: r.add.title, ...(r.neu ? { neu: 1 } : {}) } : r.drop ? { doc: JSON.parse(JSON.stringify(bare(r.cur))) } : r.doc ? {} : { was: r.was, to: r.set }) });
// во что операция обойдётся базе, не больше: каждый источник прочитать (и ещё одно чтение за проверку прав) и записать, на каждую пачку — витрина, владелец и права
export function cost(R) { const Y = R.filter(r => r.g === 'yes'), n = Y.length, two = Y.some(r => r.nid), T = new Map(); for (const r of Y) T.set(r.tid, (T.get(r.tid) || 0) + 1); const packs = [...T.values()].reduce((a, k) => a + Math.ceil(k / (two ? MOVE : PACK)), 0); return { packs, w: n * (two ? 2 : 1) + packs * 2, r: n * (two ? 4 : 2) + packs * 5 }; }
// по чему узнать, что посмотрели одно, а в базе уже другое
export const seal = R => R.filter(r => r.g === 'yes').map(r => `${r.id}@${r.at}>${r.nid || JSON.stringify(r.set || '')}`).join('|');

// Чем кончилось для каждого источника: по журналу, а где запись оборвалась — по базе. cur(номер) — что в ней сейчас, без него о неясном так и скажем.
// fixed — про эти ответа не было, а в базе они есть; open — не было ответа, и в базе их нет
// Свою запись узнаём точно: у каждой пачки своя отметка времени, она записана в журнал до отправки
export function outcome(op, cur) {
  const F = new Map(), at = new Map(); for (const e of op.ev || []) if (e.t === 'next') for (const id of e.ids) at.set(id, e.at); else if (e.t === 'res') { for (const id of e.done || []) F.set(id, ['done']); for (const k of ['skip', 'fail']) for (const [id, why] of e[k] || []) F.set(id, [k, why]); }
  const R = { done: [], skip: [], fail: [], lost: [], fixed: [], open: [] }, name = x => x.nid || x.id;
  for (const x of op.items) { let f = F.get(name(x)); const T = at.get(name(x)); if (T && (!f || f[0] === 'fail') && !(op.ev || []).some(e => e.t === 'end')) { // запись была отправлена, а ответа нет или он плохой
      if (!cur) f = f && !UNSURE.has(f[1]) ? f : ['lost']; else { const s = cur(name(x)), hit = x.doc ? !s : s?.at === T; if (hit) { f = ['done']; R.fixed.push(name(x)); } else if (!f) { f = ['fail', 'связь оборвалась, не записан']; R.open.push([name(x), f[1]]); } } }
    f ||= ['skip', LATER]; f[0] === 'done' || f[0] === 'lost' ? R[f[0]].push(x.id) : R[f[0]].push([x.id, f[1]]); }
  return R;
}
export const LATER = 'очередь не дошла, не менял', UNSURE = new Set(['нет связи с базой', 'база не ответила вовремя', 'запись не прошла']);
// что из операции ещё можно вернуть: изменённое минус уже возвращённое
export const left = op => { const back = new Set((op.undo || []).flatMap(u => { const D = new Set((u.ev || []).flatMap(e => e.t === 'res' ? e.done || [] : [])); return op.items.filter(x => D.has(x.id)).map(x => x.id); })); return outcome(op).done.filter(id => !back.has(id)); };

// ——— выбор: какие источники ———
export const FACET = { sea: s => String(s.s || 1), voice, prov: s => s.provider, own: s => s.origin, st: s => level(s), pub: s => s.pub ? '1' : '' };
export const STATE = LEVEL;
// f — { грань: Set выбранного }, eps — номера серий или null, only — номера источников или null
export const choose = (list, f, { eps, only, skip, title } = {}) => list.filter(s => Object.entries(FACET).every(([k, get]) => k === skip || !f[k]?.size || f[k].has(get(s))) && (!eps?.length || eps.includes(s.e)) && (!only || only.has(s.id)) && (!title || title(s)));
// сколько источников даст каждое значение грани при остальных условиях
export function facet(list, f, k, more) { const n = new Map(), all = new Set(list.map(FACET[k])); for (const v of all) n.set(v, 0); for (const s of choose(list, f, { ...more, skip: k })) n.set(FACET[k](s), n.get(FACET[k](s)) + 1); return [...n]; }
// одинаковые изменения вместе: «Дубляж» → «LostFilm»: 20
export function sums(R, owners) { const M = new Map(); for (const r of R) if (r.g === 'yes' && r.set) { const k = Object.keys(r.set).filter(k => !eq(r.was[k], r.set[k])).map(k => k === 's' || k === 'e' ? '' : k === 'ck' ? r.was.st === r.set.st ? 'новая отметка о проверке' : '' : `${tell(k, r.was[k], owners)} → ${tell(k, r.set[k], owners)}`).filter(Boolean).join(', '); if (k) M.set(k, (M.get(k) || 0) + 1); } return [...M].sort((a, b) => b[1] - a[1]); }
