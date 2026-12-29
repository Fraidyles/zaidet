// Незаписанное: черновики загрузки, недописанная форма и ссылки, которые база не приняла. Лежит отдельно от копии источников (cache.js):
// копию можно обновить, скачать заново или стереть, а это останется, пока не запишешь или не выбросишь сам.
// Адреса с ключом или паролем на диск не кладём: они живут, пока открыта вкладка. Сколько таких не сохранилось, возвращаем числом.
import { closed } from './source.js'; import { store } from './cache.js';
const NAME = 'zaidet-work', disk = store(NAME, b => b.createObjectStore('work', { keyPath: 'k' })), ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), line = globalThis.BroadcastChannel ? new BroadcastChannel(NAME) : null; line?.unref?.();
export const TAB = Math.random().toString(36).slice(2, 10); // чья это вкладка: по ней видно, что черновик поменяли в другой
const LINK = /https?:\/\/[^\s"<>]+/gi, key = (uid, kind, id) => `${uid}|${kind}|${id}`;
// убрать из текста строки с ключом в адресе
export function clean(text) { let cut = 0; const t = String(text || '').split('\n').filter(l => { const bad = (l.match(LINK) || []).some(u => closed(u)); if (bad) cut++; return !bad; }).join('\n'); return { text: t, cut }; }
const safe = v => { let cut = 0; const go = x => typeof x === 'string' ? (r => { cut += r.cut; return r.text; })(clean(x)) : Array.isArray(x) ? x.map(go) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, a]) => [k, go(a)])) : x; return { v: go(v), cut }; };
export async function save(uid, kind, id, d) { const { v, cut } = safe(d); try { await disk('work', 'readwrite', S => { S.put({ k: key(uid, kind, id), at: Date.now(), tab: TAB, cut, d: v }); }); line?.postMessage({ k: key(uid, kind, id), tab: TAB }); return { ok: true, cut }; } catch (e) { console.warn('черновик:', e?.message || e); return { ok: false, cut }; } }
export const read = (uid, kind, id) => disk('work', 'readonly', S => ask(S.get(key(uid, kind, id)))).catch(() => null);
export const list = (uid, kind) => disk('work', 'readonly', S => ask(S.getAll(IDBKeyRange.bound(key(uid, kind, ''), key(uid, kind, '\uffff'))))).catch(() => []);
export async function drop(uid, kind, ids) { try { await disk('work', 'readwrite', S => { for (const id of [ids].flat()) S.delete(key(uid, kind, id)); }); line?.postMessage({ k: key(uid, kind, ''), tab: TAB }); return true; } catch { return false; } }
export const heard = f => line?.addEventListener('message', ({ data }) => { const [uid, kind, id] = data.k.split('|'); f({ uid, kind, id }); });
