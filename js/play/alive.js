// Быстрая проверка источника: спрашиваем площадку, не запуская видео. Общее для адаптеров.
// Ответ адаптера: { st, why, http, len, warn, odd }
//   st    ok — доступен, down — площадка прямо сказала, что его нет или не даёт, format — отдаёт не то, dim — по ответу не понять, open — ответа не было, проверку надо повторить
//   warn  на что посмотреть человеку, odd — это странность, такой источник стоит запустить
//   busy  площадка просит подождать: очередь сделает паузу и спросит ещё раз; net — до сервера не достучались
// Правило одно: «недоступен» пишем, только когда площадка ответила об этом сама. Молчание — это не «сломан».
export const say = (st, why, more = {}) => ({ st, why, ...more });
// r — ответ прочитан, blur — сервер отвечает, но чужому сайту ответ не показывает, net — не отвечает вовсе
export async function look(u, { signal, method = 'GET', headers } = {}) {
  try { return { r: await fetch(u, { method, headers, signal, cache: 'no-store', credentials: 'omit' }) }; } catch (e) { if (signal?.aborted) throw e; }
  try { await fetch(u, { mode: 'no-cors', signal, cache: 'no-store', credentials: 'omit', method: method === 'HEAD' ? 'HEAD' : 'GET' }); return { blur: true }; } catch (e) { if (signal?.aborted) throw e; return { net: true }; }
}
const CODE = { 401: 'сервер требует вход', 403: 'сервер не пускает', 404: 'по ссылке ничего нет', 410: 'видео убрали', 451: 'закрыто по требованию закона' };
// общее для любого сервера: null — ответ хороший, разбирает адаптер
export function plainly({ r, blur, net }, what = '') {
  if (net) return say('open', 'сервер не отвечает', { net: true }); if (blur) return say('dim', 'сервер отвечает, но прочитать ответ другим сайтам не даёт', { odd: true });
  if (r.status === 429 || r.status === 503) return say('open', 'площадка просит подождать', { busy: true, http: r.status }); if (r.status > 499) return say('open', 'ошибка на стороне площадки', { busy: true, http: r.status }); if (r.status === 408) return say('open', 'сервер не успел ответить', { http: 408 });
  if (r.ok) return null; return r.status in CODE ? say('down', what + CODE[r.status], { http: r.status }) : say('dim', 'сервер ответил непонятной ошибкой', { http: r.status, odd: true });
}
export const jsonOf = async r => { try { return await r.json(); } catch (e) { if (e?.name === 'AbortError' || e?.name === 'TimeoutError') throw e; return null; } };
