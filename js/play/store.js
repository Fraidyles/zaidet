// Источники тайтла и сохранение места. Грузится вместе с сайтом, поэтому маленький; сам плеер — по первому нажатию «Смотреть».
import { api } from '../net.js'; import { modern, fits } from './registry.js'; import { trip, shaky } from './time.js';
const memo = new Map(), get = (k, d) => { try { return JSON.parse(localStorage.getItem('z:' + k)) ?? d; } catch { return d; } }, set = (k, v) => { try { localStorage.setItem('z:' + k, JSON.stringify(v)); } catch {} };
let extra = null; // источники «только мне»: их видит один администратор
export const also = f => { if (f === extra) return; extra = f; memo.clear(); }, forget = id => id ? memo.delete(id) : memo.clear();
export function sources(id) {
  if (!memo.has(id)) memo.set(id, Promise.all([api('/api/play/' + id), extra?.(id).catch(() => []) ?? []]).then(([L, M]) => { L = (Array.isArray(L) ? L : []).map(modern).filter(fits); return [...L, ...M.filter(m => !L.some(s => s.id === m.id))]; }).catch(e => { memo.delete(id); throw e; })); return memo.get(id);
}

// Сломан сам источник (ролик удалили, формат не тот): на этом устройстве он сутки стоит последним
export const bad = () => get('bad', {});
export const spoil = (id, on) => { const b = bad(), now = Date.now(); for (const k in b) if (now - b[k] > 864e5) delete b[k]; if (on) b[id] = now; else if (!(id in b)) return; else delete b[id]; set('bad', b); };

// Не отвечает площадка: отдыхает вся разом, чтобы не ждать её на каждой серии. Сроки — в time.js
export const sites = () => get('sites', {});
export const site = (k, ok) => { const S = sites(); for (const q in S) if (!shaky(S[q])) delete S[q]; if (!ok) S[k] = trip(S[k]); else if (k in S) delete S[k]; else return; set('sites', S); };

// Место пишем часто, но в одну запись на устройстве; в профиль — раз в минуту и на паузе, в кабинет — на паузе и раз в пять минут: у Firebase есть дневной предел
export function keeper(pid, write) {
  let wrote = 0, sent = 0, slot = 0;
  return (key, v, now) => { const t = Date.now(); if (t - slot > 4500 || now) { slot = t; set('play', { pid, key, v }); }
    if (now || t - wrote > 6e4) { const far = now || t - sent > 3e5; wrote = t; if (far) sent = t; write(pid, key, v, far); } };
}
// вкладку закрыли или сел телефон: последняя запись осталась на устройстве, при открытии переносим её в профиль
export function rescue(profiles, write) { const s = get('play', null), old = s && profiles[s.pid]?.play?.[s.key]; if (s?.v && profiles[s.pid] && !(old?.at >= s.v.at)) write(s.pid, s.key, s.v, true); }
// журнал сбоев на этом устройстве: последние сорок, отсюда их возьмёт панель управления
export const report = e => set('diag', [...get('diag', []), e].slice(-40)); export const diag = () => get('diag', []);
