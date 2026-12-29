// Ход массовой операции: копия прежних значений на Мак, потом запись пачками, после каждой — строка в журнале. База — desk.js, журнал — ops.py.
// Порядок не меняется: нет копии — нет ни одной записи в базу. Поэтому оборвалась операция на любом месте, а вернуть её всё равно можно.
import { change, item, outcome, PACK, MOVE, UNSURE } from './bulk.js'; import { cause } from './desk.js';
const plain = t => Object.assign(new Error(t), { plain: true }), NAME = 'zaidet-ops';
export const number = (t = Date.now()) => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${t.toString(36)}${Math.random().toString(36).slice(2, 6).padEnd(4, '0')}`; };
// в одном браузере идёт одна массовая операция: вторая вкладка не ждёт, а сразу узнаёт об этом
export const solo = f => globalThis.navigator?.locks ? navigator.locks.request(NAME, { ifAvailable: true }, l => l ? f() : Promise.reject(plain('В другой вкладке уже идёт массовая правка. Дождись её конца'))) : f();
export const going = () => globalThis.navigator?.locks?.query ? navigator.locks.query().then(r => r.held.some(l => l.name === NAME), () => false) : Promise.resolve(false);

// op — { id, kind, say, where, tid, ch, of }, rows — строки предпросмотра, которые меняем. sync() — сверить копию с базой, cur(номер) — что в ней лежит
// first() — что сделать после копии и до первой записи: завести произведения
export async function run({ op, rows, D, api, sync, cur, halt, step, first }) {
  const items = rows.map(item), sum = items.reduce((a, x) => a + (x.at || 0), 0); let back; try { back = await api('/api/ops', { ...op, items }); } catch (e) { throw plain(`${/уже запущена/.test(e.message) ? '' : 'Ничего не менял: '}${e.message}`); }
  if (back.n !== items.length || back.sum !== sum) throw plain('Резервная копия не сошлась с тем, что меняем. Ничего не менял');
  let spare = back.spare || ''; const me = { ...op, at: back.at, items, ev: [], undo: [] }, put = async L => { if (!L.length) return; const r = await api('/api/ops/note', { id: op.id, ev: L }); if (r?.spare !== undefined) spare = r.spare; me.ev.push(...L); }, G = new Map(); for (const r of rows) G.set(r.tid, [...(G.get(r.tid) || []), r]);
  let hold = [], n = 0, stop = null, ids = [], mute = null; const why = c => c.now ? 'изменили в другом месте, не перезаписал' : 'удалили в другом месте';
  if (first) try { await first(); } catch (e) { stop = e; }
  for (const [tid, L] of G) { if (stop) break; const at = { done: 0, had: 0, clash: 0, fail: 0 };
    const news = R => { const e = { t: 'res', done: R.done.slice(at.done), skip: [...R.clash.slice(at.clash).map(c => [c.id, why(c)]), ...R.had.slice(at.had).map(id => [id, 'такой источник уже есть'])], fail: R.fail.slice(at.fail).filter(c => !c.later).map(c => [c.id, c.why]) }; for (const k in at) at[k] = R[k].length; if (e.done.length + e.skip.length + e.fail.length) hold.push(e); };
    try {
      const R = await D.commit(tid, L.map(change), { soft: true, size: L.some(r => r.nid) ? MOVE : PACK, halt, each: news, step: (i, one) => step?.(n + i, rows.length, one),
        before: async (now, T) => { ids = now; try { await put([...hold, { t: 'next', ids, at: T }]); hold = []; } catch (e) { mute = e; throw plain('журнал на Маке перестал записываться'); } } }); news(R); stop = R.stop;
    } catch (e) { stop = e; hold.push({ t: 'res', fail: ids.map(id => [id, cause(e)]) }); } // прав больше нет: база не приняла первую же пачку
    n += L.length; }
  const last = hold.at(-1), dim = !!stop && !!last?.fail?.some(f => UNSURE.has(f[1])); let blind = false; if (dim) try { await sync(); } catch { blind = true; } // ответ мог потеряться по дороге: смотрим, что на самом деле в базе
  const r = await shut(me, { put, cur: blind ? null : cur, hold, stop }).catch(e => { mute ||= e; me.ev.push(...hold); return outcome(me, blind ? null : cur); }); return { op: me, o: r, stop: stop ? cause(stop) : '', blind, mute: !!mute, spare };
}
// закрыть операцию: дописать то, о чём не знали, и итог. Без связи с базой не закрываем: сверим, когда появится
async function shut(me, { put, cur, hold = [], stop }) {
  await put(hold); const o = outcome(me, cur); if (o.lost.length) return o; const L = []; if (o.fixed.length || o.open.length) L.push({ t: 'res', done: o.fixed, fail: o.open });
  await put([...L, { t: 'end', done: o.done.length, skip: o.skip.length, fail: o.fail.length, ...(stop ? { stop: cause(stop) } : {}) }]); return o;
}
// операция осталась незаконченной: закрыли вкладку или выключили Мак. Что успело записаться, узнаём по базе
export const settle = (op, { api, cur }) => shut(op, { cur, stop: plain('запись прервалась'), put: async L => { if (L.length) { await api('/api/ops/note', { id: op.id, ev: L }); op.ev.push(...L); } } });
