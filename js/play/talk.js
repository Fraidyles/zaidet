// Общее для адаптеров, чей плеер стоит в чужом окне (iframe) и говорит с сайтом сообщениями (postMessage). Окна, от которых вестей нет, — в window.js.
// Слушаем только своё окно и только с адреса площадки, остальное выбрасываем. Готовый скрипт площадки на страницу не берём: здесь лежит вход в кабинет, а чужой скрипт получил бы к нему доступ.
import { pane, reach, DEAD, LATE } from './window.js';
const MORE = 10000, KNOCK = 500; // сколько ждём плеер после того, как окно загрузилось; как часто здороваемся, пока не ответил
const dumb = new Map(); // площадка → ролики, на которых её плеер молчал подряд. Один — дело в ролике, два — похоже, не отвечает сама площадка
// ping — что спросить, чтобы понять, отвечает ли площадка: главная страница не всегда годится; key — номер ролика; from — адреса, с которых может говорить плеер; hello — чем здороваемся; hear(сообщение) — true, когда плеер ответил и готов
export function talk(box, { name, ping, key, src, from, hello, hear }, on) {
  let off = false, up = false, seen = false, home = '', late; const f = pane(name), t0 = Date.now(), alive = reach(ping);
  const quit = () => { off = true; clearTimeout(late); clearInterval(tap); removeEventListener('message', heard); }, no = e => { if (off) return; quit(); on.fail({ http: 0, ...e }); };
  const knock = () => { if (!up && !off) f.contentWindow?.postMessage(hello, '*'); }, tap = setInterval(knock, KNOCK); // в приветствии ничего личного, поэтому адрес не важен: окно ещё может сменить vk.com на vk.ru
  function heard(e) {
    if (off || !f.contentWindow || e.source !== f.contentWindow || !from.test(e.origin)) return; let d = e.data; if (typeof d === 'string') try { d = JSON.parse(d); } catch { return; } if (!d || typeof d !== 'object') return;
    home = e.origin; if (hear(d) && !up && !off) { up = true; clearTimeout(late); clearInterval(tap); dumb.delete(name); }
  }
  // Молчание — не поломка: о закрытом или удалённом ролике плеер может не сказать ничего. Поэтому называем то, что видно. Ролик на этом устройстве сутки стоит последним, чтобы не ждать его каждый раз; в базе ничего не меняется
  async function over() {
    if (!await alive) return no(DEAD); if (up || off) return; if (!seen) return no({ stage: 'окно', code: 'frame-timeout', soft: true, text: `площадка отвечает, но окно плеера не загрузилось за ${LATE / 1000} секунд` });
    const L = dumb.get(name) || new Set(); dumb.set(name, L.add(key)); no({ stage: 'плеер', code: 'silent', soft: L.size > 1, text: `плеер ${name} молчит: видео закрыто для других сайтов, удалено или связь слишком медленная` });
  }
  addEventListener('message', heard); late = setTimeout(over, LATE);
  f.onload = async () => {
    if (off || up || seen) return; seen = true; knock(); const spent = Date.now() - t0; clearTimeout(late); late = setTimeout(over, Math.max(MORE, LATE - spent)); // страница с ошибкой браузера тоже «загрузилась»: отличает её только ответ площадки
    if (!await alive) return no(DEAD); if (!off && !up && spent + MORE > LATE) on.heal(`${name} отвечает медленно, жду ещё…`);
  };
  f.src = src; box.replaceChildren(f);
  return { send: m => { if (home && !off) f.contentWindow?.postMessage(m, home); }, stop: () => { quit(); f.remove(); } };
}
