// Проверка источника: по-настоящему запускаем его тем же адаптером, что и у зрителя, без звука. Заодно узнаём длину и качество.
// О YouTube, HLS или окне здесь ни слова: что проверить сверх запуска, знает сам адаптер в verify().
import { provider } from './registry.js';
const LIMIT = 25000;
function run(p, ref, box, up, cut) { // играет → { len, q }, иначе ошибка
  return new Promise((ok, no) => { let ctl, first = -1, len = 0, q = 0, off = false; const end = (f, v) => { if (off) return; off = true; clearTimeout(t); ctl?.stop(); f(v); }, t = setTimeout(() => end(no, { late: true, text: `не ответил за ${LIMIT / 1000} секунд` }), LIMIT);
    cut?.addEventListener('abort', () => end(no, { halt: true, text: 'остановлено' }));
    const good = () => end(ok, { len, q: q || box.querySelector('video')?.videoHeight || 0 });
    const on = { ready: n => { up?.(); len = n || len; if (!p.can.time) good(); }, time: (s, n) => { len = n || len; if (first < 0) first = s; else if (s - first > .9) good(); }, levels: L => { q = Math.max(...L); }, fail: e => end(no, e), state() {}, end: () => good(), note() {}, heal() {} };
    p.mount(box, ref, { at: 0, q: 0, on, mute: true }).then(c => { ctl = c; if (off) c.stop(); }, e => end(no, { soft: e?.soft, text: String(e?.message || 'не запустился') })); });
}
// Запуск для диагностики: тот же, но с честным «не знаю». Статус источника отсюда не меняется. Ответ — как у быстрой проверки (alive.js), win — открылось чужое окно
// mum — ролик тут ни при чём или о нём ничего не известно: плеер молчит, сайт открыт по числовому адресу
const FORMAT = /^(?:YouTube 2|media 3|no-mse)$|Parsing|levelEmpty|IncompatibleCodecs|AddCodec/, mum = e => e.code === 'silent' || e.code === 'address', sort = e => mum(e) ? 'dim' : e.soft ? 'open' : e.http > 399 ? 'down' : e.code === 'YouTube 153' ? 'dim' : e.code === 'media 4' ? e.http ? 'format' : 'dim' : FORMAT.test(e.code || '') ? 'format' : e.soft === false ? 'down' : 'dim';
export async function trial(s, box, cut) {
  const at = Date.now(), len = []; let win = false, live = false; const out = (st, why, more = {}) => ({ st, why, at, ...more }); if (!navigator.onLine) return out('open', 'нет интернета', { off: true });
  try { const p = await provider(s.provider); win = !p.can.time; for (const a of s.parts) { live = false; len.push((await run(p, a.ref, box, () => { live = true; }, cut)).len); } }
  catch (e) { if (e.halt) return out('open', e.text, { halt: true }); if (!navigator.onLine) return out('open', 'пропал интернет', { off: true }); const why = e.http && !String(e.text).includes(e.http) ? `${e.text} (HTTP ${e.http})` : e.text || 'не запустился';
    if (e.late) return document.hidden ? out('open', 'вкладка была свёрнута, видео не пошло') : live ? out('dim', 'плеер открылся, но не сообщил, что видео идёт') : out('open', why); return out(sort(e), why, { ...(e.http ? { http: e.http } : {}), ...(/^YouTube 1(?:01|50)$/.test(e.code || '') ? { lock: true } : {}) }); } // плеер открылся и молчит: реклама, запрет автозапуска, вопрос о возрасте. Сломанным не называем
  finally { box.replaceChildren(); }
  return win ? out('dim', 'окно открылось, а идёт ли видео, площадка не сообщает', { win: true }) : out('ok', 'играет', len.every(n => n > 0) ? { len: Math.round(len.reduce((a, b) => a + b, 0)) } : {});
}
export async function probe(s, o, box, x) {
  const at = Date.now(), len = []; let q = 0, warn = '', window = false; // window — чужое окно: видно только, что оно открылось
  if (!navigator.onLine) return { off: true, text: 'Нет интернета, статус не меняю' };
  try {
    const p = await provider(s.provider); window = !p.can.time; for (const [i, a] of s.parts.entries()) {
      const v = await p.verify?.(a.ref, o) || {}; if (v.bad) return { at, ok: false, text: v.bad }; warn ||= v.warn || '';
      const r = await run(p, a.ref, box); len.push(r.len); if (!i) q = r.q; }
  } catch (e) { if (mum(e) && navigator.onLine) return { slow: true, why: e.text, text: `${e.text}. Статус не меняю, посмотри сам` };
    if (e.code === 'frame-timeout' && navigator.onLine) return { slow: true, text: 'площадка отвечает, но слишком медленно, статус не меняю. Проверь позже' }; // видео может быть живо: назвать его сломанным было бы неправдой
    return navigator.onLine ? { at, ok: false, text: e.http && !String(e.text).includes(e.http) ? `${e.text} (HTTP ${e.http})` : e.text || 'не запустился' } : { off: true, text: 'Пропал интернет, статус не меняю' }; } finally { box.replaceChildren(); }
  const all = len.every(n => n > 0) ? len.reduce((a, b) => a + b, 0) : 0, min = Math.round(all / 60); if (!warn && all && x?.film && x.min && min < x.min * .7) warn = `длина ${min} мин, а фильм идёт ${x.min}: похоже, это не весь фильм`;
  return { at, ok: true, len, q: q ? q >= 2000 ? '4К' : q + 'p' : '', warn, text: (window ? 'окно открылось, а играет ли видео внутри, посмотри сам' : 'играет') + (warn ? ', но ' + warn : '') };
}
