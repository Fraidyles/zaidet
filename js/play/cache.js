// Копия источников на этом устройстве, чтобы панель не читала всю базу при каждом открытии.
// Главная всегда база: копия только ускоряет показ и выручает без связи, её можно стереть в любой момент. Всё, что ещё не записано в базу, лежит отдельно, в work.js.
//
// Как понимаем, что копия свежая. База отвечает, сколько в разделе документов и какая у них сумма отметок времени at: это одно чтение за тысячу документов.
//   сошлось      — ничего не качаем
//   не сошлось   — берём всё новее самого свежего; если и после этого не сошлось, делим отрезок времени пополам и ищем, где разница.
// Так находятся и удалённые, и правки с устройства, у которого отстают часы. Любая запись меняет at, поэтому тихо измениться источник не может.
//
// Что в копии: разделы sources и origins этого кабинета. Чего нет: кабинетов, друзей, оценок, входа, номеров кабинетов.
// Источник, в адресе или заметке которого есть ключ или пароль, хранится без адреса и заметки: они дочитываются из базы и живут только в памяти вкладки.
import { closed } from './source.js';
export const SCHEMA = 1; // поменялось устройство копии — прибавить единицу: старая копия сотрётся и скачается заново
export const COLS = ['sources', 'origins'], NAME = 'zaidet-src', FLAG = 'z:copy';
const LEAF = 12, WAIT = 20000, SURE = 4500; // LEAF — такой отрезок проще прочитать, чем делить; SURE — до стольких документов сумма at считается без округления

// ——— сверка: чистый расчёт, без хранилища. rows: Map номер → документ; db — tally, since, all ———
const mark = L => { let n = 0, s = 0n; for (const d of L) { n++; s += BigInt(Math.round(d.at || 0)); } return { n, at: Number(s) }; }, same = (a, b) => a.n === b.n && a.at === b.at;
export async function compare(db, col, rows) { // → { put: [документы], drop: [номера], full: скачали целиком, cost: сколько чтений }
  const R = new Map([...rows].map(([id, d]) => [id, { ...d, id }])), put = new Map(), // в копии номер лежит ключом, а не внутри записи
    gone = new Set(); let cost = 0; const pay = (n, x) => { cost += Math.max(1, n) + 1; return x; };
  const tally = async (a, b) => { const t = await db.tally(col, a, b); return pay(Math.ceil(t.n / 1000), t); }, since = async (a, b) => { const L = await db.since(col, a, b); return pay(L.length, L); };
  const all = async () => { const L = await db.all(col), ids = new Set(L.map(d => d.id)); cost += L.length + 1 + Math.ceil((L.length + 1) / 2000); return { put: L, drop: [...rows.keys()].filter(id => !ids.has(id)), full: true, cost }; };
  const take = L => { for (const d of L) { R.set(d.id, d); put.set(d.id, d); gone.delete(d.id); } }, lose = id => { R.delete(id); put.delete(id); gone.add(id); };
  if (!R.size) return all(); let T = await tally(), limit = T.n * .6; const done = () => ({ put: [...put.values()], drop: [...gone].filter(id => rows.has(id)), full: false, cost }); if (same(T, mark(R.values()))) return done();
  if (T.n && T.n <= LEAF) return all(); if (!T.n) { [...R.keys()].forEach(lose); return done(); }
  take(await since(Math.max(...[...R.values()].map(d => d.at || 0)) + 1)); if (same(T, mark(R.values()))) return done();
  T = await tally(); if (same(T, mark(R.values()))) return done(); // пока спрашивали, базу могли ещё раз изменить
  const inside = (a, b) => [...R.values()].filter(d => d.at >= a && d.at < b);
  async function dig(a, b, S) {
    const L = inside(a, b); if (same(S, mark(L))) return; if (!S.n) return L.forEach(d => lose(d.id)); const at = [...new Set(L.map(d => d.at))].sort((x, y) => x - y);
    if (S.n <= LEAF || at.length < 2) { if (cost + S.n > limit && S.n > LEAF) throw all; const D = await since(a, b), ids = new Set(D.map(d => d.id)); L.forEach(d => ids.has(d.id) || lose(d.id)); take(D); return; } // те, что переехали на другой отрезок, найдутся там
    if (cost > limit) throw all; // копия разошлась сильно: дешевле скачать целиком
    const mid = at[at.length >> 1], left = await tally(a, mid), right = S.n < SURE ? { n: S.n - left.n, at: S.at - left.at } : await tally(mid, b); await dig(a, mid, left); await dig(mid, b, right);
  }
  try { await dig(0, Number.MAX_SAFE_INTEGER, T); } catch (e) { if (e === all) return all(); throw e; } return done();
}

// ——— что можно положить на диск ———
const LINK = /https?:\/\/[^\s"<>]+/gi, dirty = t => (String(t || '').match(LINK) || []).some(u => closed(u));
export const secret = d => (d.parts || []).some(p => closed(p.ref)) || ['note', 'why', 'proof', 'rules', 'url', 'terms'].some(k => dirty(d[k]));
const pack = ({ by, ...d }) => { if (!secret(d)) return { d }; const { note, why, proof, rules, url, terms, ...x } = d; return { d: { ...x, ...(d.parts ? { parts: d.parts.map(p => ({ ...p, ref: '' })), note: '' } : {}), veil: 1 }, veil: 1 }; }; // by — номер кабинета, который записал: панели не нужен, в копии ему не место

// ——— хранилище ———
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), end = t => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error || new Error('хранилище не записало')); });
export function store(name, make) { // одна открытая база IndexedDB на вкладку; make(db) — создать разделы
  let was; const open = () => was ??= new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => make(r.result); r.onsuccess = () => { const b = r.result; b.onversionchange = () => { b.close(); was = null; }; b.onclose = () => { was = null; }; ok(b); }; r.onerror = () => no(r.error); r.onblocked = () => no(new Error('занято другой вкладкой')); }).catch(e => { was = null; throw e; });
  return async (names, mode, f) => { const b = await open(), t = b.transaction(names, mode), done = end(t); done.catch(() => {}); let r; try { r = await f(...[names].flat().map(n => t.objectStore(n))); } catch (e) { try { t.abort(); } catch {} throw e; } await done; return r; };
}
const disk = store(NAME, b => { b.createObjectStore('rows', { keyPath: 'k' }); b.createObjectStore('meta', { keyPath: 'uid' }); });
const span = (uid, col) => IDBKeyRange.bound(`${uid}|${col ? col + '|' : ''}`, `${uid}|${col ? col + '|' : ''}\uffff`), key = (uid, col, id) => `${uid}|${col}|${id}`;
const line = globalThis.BroadcastChannel ? new BroadcastChannel(NAME) : null; line?.unref?.(); // вкладки сообщают друг другу, что копия изменилась
const flag = on => { try { on ? localStorage.setItem(FLAG, '1') : localStorage.removeItem(FLAG); } catch {} };
// стереть копию: вышли из кабинета, отобрали права или вошёл другой человек. keep — чью копию оставить
export async function wipe(keep) {
  try { await disk(['rows', 'meta'], 'readwrite', async (R, M) => { for (const m of await ask(M.getAll())) if (m.uid !== keep) { M.delete(m.uid); R.delete(span(m.uid)); } }); } catch {} if (!keep) flag(false); line?.postMessage({ t: 'wipe', keep }); return true;
}
// есть ли у этого кабинета копия, не открывая её
export const has = uid => disk('meta', 'readonly', M => ask(M.get(uid))).then(m => m?.schema === SCHEMA, () => false);

const limited = (f, ms = WAIT) => (...a) => { let t; return Promise.race([f(...a), new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('база не ответила вовремя'), { code: 'deadline-exceeded' })), ms); })]).finally(() => clearTimeout(t)); };
const LOCK = f => globalThis.navigator?.locks ? navigator.locks.request(NAME, f) : f(); // сверяет одна вкладка, остальные ждут и берут готовое

// base — обёртка из fire.js. told(причина) — копию изменила другая вкладка: rows — документы, time — только время сверки, wipe — копию стёрли
export function cache(base, told = () => {}) {
  const db = Object.fromEntries(['tally', 'since', 'some', 'all'].map(k => [k, limited((...a) => base[k](...a), k === 'all' ? WAIT * 3 : WAIT)])), st = { uid: '', synced: 0, rev: 0, copy: false, old: false, disk: true, cost: 0, full: false }; // old — копию сделал более новый сайт: её не трогаем, работаем без неё
  const mem = { sources: new Map(), origins: new Map() }, hot = new Set(); let busy = null; // hot — что записали сами, пока шла сверка: она этого ещё не видела
  const list = col => [...mem[col]].map(([id, d]) => ({ ...d, id })), lost = e => { st.disk = false; console.warn('копия:', e?.message || e); }, clear = () => { for (const c of COLS) mem[c] = new Map(); };
  // с диска в память. Возвращает true, если копия есть
  async function load() {
    try {
      const { m, L } = await disk(['rows', 'meta'], 'readonly', async (R, M) => { const m = await ask(M.get(st.uid)); return { m, L: m?.schema === SCHEMA ? await ask(R.getAll(span(st.uid))) : [] }; }); st.disk = true; st.old = m?.schema > SCHEMA; if (m?.schema !== SCHEMA) return false;
      const live = new Map(COLS.flatMap(c => [...mem[c]].filter(([, d]) => secret(d)).map(([id, d]) => [key(st.uid, c, id), d]))); clear(); // адреса с ключом уже прочитаны из базы и лежат в памяти
      for (const x of L) if (!x.gone) { const [, c, id] = x.k.split('|'), d = live.get(x.k); mem[c]?.set(id, x.veil && d?.at === x.d.at ? d : x.d); } Object.assign(st, { synced: m.synced, rev: m.rev, copy: true }); return true;
    } catch (e) { lost(e); return false; }
  }
  const peek = () => disk('meta', 'readonly', M => ask(M.get(st.uid))).then(m => m?.schema === SCHEMA ? m : null, () => null);
  // итог сверки на диск. from — каким был счётчик правок, когда начали: что другая вкладка записала позже, новее нашего
  async function keep(D, from, at) {
    if (st.old) return false; try { await disk(['rows', 'meta'], 'readwrite', async (R, M) => {
      const m = await ask(M.get(st.uid)); if (m?.schema > SCHEMA) { st.old = true; return; } const mine = m?.schema === SCHEMA, moved = !mine || COLS.some(c => D[c].put.length || D[c].drop.length || D[c].full), rev = (mine ? m.rev : 0) + (moved ? 1 : 0); if (!mine) R.delete(span(st.uid));
      if (moved) { const had = mine ? await ask(R.getAll(span(st.uid))) : [], later = new Set(had.filter(x => x.r > from).map(x => x.k)); for (const x of had) if (x.gone && !later.has(x.k)) R.delete(x.k); // отметки об удалённом нужны только до следующей сверки
        for (const c of COLS) { const next = new Set(D[c].put.map(d => key(st.uid, c, d.id))), drop = D[c].full ? had.filter(x => x.k.startsWith(key(st.uid, c, '')) && !next.has(x.k)).map(x => x.k) : D[c].drop.map(id => key(st.uid, c, id)); for (const k of drop) if (!later.has(k)) R.delete(k); for (const { id, ...d } of D[c].put) if (!later.has(key(st.uid, c, id))) R.put({ k: key(st.uid, c, id), r: rev, ...pack(d) }); } }
      M.put({ uid: st.uid, schema: SCHEMA, rev, synced: at }); }); if (!st.old) flag(true); return !st.old; } catch (e) { lost(e); return false; }
  }
  // адреса с ключом: на диске их нет, дочитываем
  async function unveil() { for (const c of COLS) { const ids = [...mem[c]].filter(([, d]) => d.veil).map(([id]) => id); if (!ids.length) continue; const L = await db.some(c, ids); st.cost += Math.max(1, L.length) + Math.ceil(ids.length / 30); for (const { id, by, ...d } of L) mem[c].set(id, d); } }

  // сверить с базой. force — даже если сверяли только что; anew — скачать целиком; age — сколько копия считается свежей
  async function sync({ force, anew, age = 6e4 } = {}) {
    const asked = Date.now(), uid = st.uid; if (busy) { if (!anew) return busy; await busy.catch(() => {}); }
    return busy = LOCK(async () => {
      st.cost = 0; const m = st.old ? null : await peek(); if (m && (m.synced !== st.synced || m.rev !== st.rev)) await load(); // другая вкладка успела раньше: берём готовое
      const seen = st.synced; if (!anew && seen > (force ? asked : asked - age) && seen < Date.now() + 5e3) { await unveil(); return st; } const at = Date.now(), from = m?.rev || 0, D = {}; hot.clear();
      for (const c of COLS) { D[c] = await compare(db, c, anew || !seen ? new Map() : mem[c]); st.cost += D[c].cost; } if (st.uid !== uid) return st; st.full = D.sources.full;
      for (const c of COLS) { const own = new Map([...mem[c]].filter(([id]) => hot.has(c + id))); if (D[c].full) mem[c] = new Map(); for (const id of D[c].drop) mem[c].delete(id); for (const { id, by, ...d } of D[c].put) mem[c].set(id, d); for (const k of hot) if (k.startsWith(c)) { const id = k.slice(c.length); own.has(id) ? mem[c].set(id, own.get(id)) : mem[c].delete(id); } }
      const was = m?.rev; st.synced = at; if (await keep(D, from, at)) { const n = await peek(); st.copy = true; if (n && n.rev !== was) await load(); line?.postMessage({ t: n?.rev === was ? 'time' : 'rows', uid, at }); } await unveil(); return st;
    }).finally(() => { busy = null; });
  }
  // мы сами только что записали в базу: то же кладём в копию. L — [раздел, номер, документ или null]
  async function apply(L) {
    if (!L.length) return; for (const [c, id, d] of L) { hot.add(c + id); if (d) { const { by, id: _, ...x } = d; mem[c].set(id, x); } else mem[c].delete(id); } if (st.old || !st.uid) return;
    try { await disk(['rows', 'meta'], 'readwrite', async (R, M) => { const m = await ask(M.get(st.uid)); if (m?.schema !== SCHEMA) return; m.rev++; st.rev = m.rev; for (const [c, id, d] of L) { const k = key(st.uid, c, id); if (d) { const { id: _, ...x } = d; R.put({ k, r: m.rev, ...pack(x) }); } else R.put({ k, r: m.rev, gone: 1 }); } M.put(m); }); line?.postMessage({ t: 'rows', uid: st.uid }); } catch (e) { lost(e); }
  }
  async function start(uid) { if (st.uid === uid) return st.copy || st.synced > 0; Object.assign(st, { uid, synced: 0, rev: 0, copy: false, old: false }); clear(); await wipe(uid); return load(); }
  const drop = () => { Object.assign(st, { uid: '', synced: 0, rev: 0, copy: false }); clear(); };
  if (line) line.addEventListener('message', async ({ data: m }) => { if (m.t === 'wipe') { if (st.uid && m.keep !== st.uid) { drop(); told('wipe'); } } else if (m.uid === st.uid && !busy) { if (m.t === 'time') { st.synced = m.at; told('time'); } else if (await load()) { await unveil().catch(() => {}); told('rows'); } } });
  return { st, list, get: (c, id) => mem[c].get(id), start, sync, apply, drop, wipe: () => { drop(); return wipe(); } };
}
