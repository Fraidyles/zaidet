// Общее для адаптеров, которые показывают чужой плеер окном (iframe) и вестей от него не получают. Если плеер присылает события — это talk.js.
// Такое окно закрыто от нас: идёт ли видео, на каком оно месте и что в нём сломалось, не видно. Поэтому о состоянии молчим и проверяем только то, что можно снаружи:
// отвечает ли площадка, есть ли у неё это видео, загрузилось ли окно.
export const LATE = 14000; // чуть раньше, чем сдастся ядро: здесь причина точнее
export const silent = { time: false, pause: false, seek: true };
export const DEAD = { stage: 'площадка', code: 'unreachable', soft: true, text: 'площадка не отвечает: недоступна или её блокирует провайдер' };
// само окно: права у всех чужих плееров одинаковые, лежат здесь
export function pane(name) {
  const f = document.createElement('iframe'); Object.assign(f, { allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowFullscreen: true, referrerPolicy: 'strict-origin-when-cross-origin', title: name });
  f.sandbox = 'allow-scripts allow-same-origin allow-presentation allow-popups'; return f; // увести страницу на другой адрес такое окно не сможет
}
export const reach = u => fetch(u, { mode: 'no-cors', signal: AbortSignal.timeout(LATE) }).then(() => true, () => false); // ответ прочитать нельзя, но видно, отвечает ли площадка вообще
// src(сек) — адрес окна; look() — спросить площадку о видео: null или { code, http, text, soft }
export function show(box, { name, src, look }, at, on) {
  let off = false, up = false; const f = pane(name), t0 = Date.now(), alive = reach(new URL(src(0)).origin), no = e => { if (!off) { off = true; clearTimeout(late); on.fail({ http: 0, ...e }); } };
  const late = setTimeout(async () => { if (up || off) return; no(await alive ? { stage: 'окно', code: 'frame-timeout', soft: true, text: `площадка отвечает, но окно плеера не загрузилось за ${LATE / 1000} секунд` } : DEAD); }, LATE);
  look?.().then(e => { if (e) no({ stage: 'площадка', ...e }); }).catch(e => { if (!off) on.note({ stage: 'площадка', code: e.name, http: 0, text: 'не удалось спросить площадку о видео' }); });
  f.onload = async () => { if (off || up) return; if (!await alive) return no(DEAD); if (off) return; up = true; clearTimeout(late); on.note({ stage: 'окно', code: 'loaded', http: 0, text: `окно загрузилось за ${((Date.now() - t0) / 1000).toFixed(1)} с, что внутри, сайту не видно` }); on.ready(0); };
  f.src = src(Math.floor(at)); box.replaceChildren(f);
  return { seek: t => { f.src = src(Math.floor(t)); }, stop: () => { off = true; clearTimeout(late); f.remove(); } };
}
