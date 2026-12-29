// Общее для адаптеров, которые играют в обычном теге video: файл и HLS.
const WHY = { 1: 'загрузка прервалась', 2: 'пропала связь с источником', 3: 'видео повреждено', 4: 'браузер такое видео не играет' };
export const https = (u, ext) => { try { const l = new URL(u.trim()); return l.protocol === 'https:' && ext.test(l.pathname) ? l.href : null; } catch { return null; } };
// own(ошибка) — ошибки тега разбирает адаптер
export function screen(box, at, on, own) {
  const v = document.createElement('video'); let off = false, up = false, wish = at; const len = () => Number.isFinite(v.duration) ? v.duration : 0, hear = (n, f) => v.addEventListener(n, () => { if (!off) f(); });
  Object.assign(v, { controls: true, autoplay: true, playsInline: true, preload: 'metadata' });
  hear('loadedmetadata', () => { if (wish > 0) v.currentTime = Math.min(wish, len() ? Math.max(0, len() - 5) : wish); up = true; on.ready(len()); });
  hear('timeupdate', () => { if (up && !v.seeking) on.time(v.currentTime, len()); }); hear('seeked', () => { if (up) on.time(v.currentTime, len()); });
  hear('playing', () => on.state('play')); hear('pause', () => { if (!v.ended) on.state('pause'); }); hear('ended', () => on.end());
  for (const n of ['play', 'waiting']) hear(n, () => { if (!v.paused && v.readyState < 3) on.state('wait'); }); // ждёт данных — это не пауза
  hear('error', () => own(v.error));
  box.replaceChildren(v); const go = () => v.play()?.catch(e => { if (!off && e?.name === 'NotAllowedError') on.state('pause'); }); // без нажатия браузер может не дать звук: тогда человек нажмёт сам
  const again = () => { wish = v.currentTime || wish; up = false; const held = v.paused && wish > 0; v.autoplay = !held; return held; }; // перед перезапуском: запомнить место и не снимать с паузы
  return { v, go, again, live: () => !off, ctl: { play: go, pause: () => v.pause(), seek: t => { v.currentTime = t; }, stop: () => { off = true; v.pause(); v.removeAttribute('src'); v.load(); box.replaceChildren(); } } };
}

// Видео одним адресом (файл или встроенный HLS старых iPhone). Пропала связь — загружаем заново с того же места, до четырёх раз подряд
const REST = [1000, 2500, 5000, 8000];
// прочитать только начало файла: длина известна — значит, это видео и браузер его понимает
export const peek = (ref, signal) => new Promise(ok => { const v = document.createElement('video'), end = r => { clearTimeout(t); signal?.removeEventListener('abort', no); v.removeAttribute('src'); v.load(); ok(r); }, no = () => end({ ok: false }), t = setTimeout(no, 9000); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => end({ ok: true, len: Number.isFinite(v.duration) ? Math.round(v.duration) : 0 }); v.onerror = no; signal?.addEventListener('abort', no); v.src = ref; });
// что с адресом: код ответа, -1 — отвечает, но код чужому сайту не говорит, 0 — не отвечает
async function ping(u) { for (const mode of ['cors', 'no-cors']) try { const r = await fetch(u, { method: 'HEAD', mode, cache: 'no-store', signal: AbortSignal.timeout(5000) }); return r.type === 'opaque' ? -1 : r.status; } catch {} return 0; }
export function plain(box, ref, { at, on, mute }, mode) {
  let n = 0, pos = 0, t = 0; const s = screen(box, at, on, broke), v = s.v;
  const load = () => { if (!s.live()) return; const held = s.again(); v.src = ref; v.load(); if (!held) s.go(); };
  async function broke(e) {
    const code = e?.code || 0, http = code === 4 ? await ping(ref) : 0; if (!s.live()) return; if (v.currentTime > pos + 10) n = 0; pos = v.currentTime; // десять секунд играло — прошлые сбои не в счёт
    const soft = code === 2 || code === 4 && (http === 0 || http > 499), text = http > 399 ? `видео не загрузилось (HTTP ${http})` : code === 4 && !http ? WHY[2] : WHY[code] || 'видео не открылось', say = { stage: 'видео', code: `media ${code || '?'}`, http: Math.max(http, 0), text };
    if (soft ? n < REST.length : code === 3 && n < 1) { on.note(say); on.heal(soft ? 'Пропала связь с источником, восстанавливаю…' : 'Видео сбилось, запускаю заново…'); t = setTimeout(load, REST[n++]); return; }
    on.fail({ ...say, soft });
  }
  v.muted = !!mute; v.src = ref; s.go();
  return { ...s.ctl, mode, retry: load, stop: () => { clearTimeout(t); s.ctl.stop(); } };
}
