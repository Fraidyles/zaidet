// YouTube через его официальный плеер. Играет только то, что владелец ролика разрешил встраивать. Поверх плеера ничего не кладём: так просят условия YouTube.
import { look, plainly, jsonOf, say } from '../alive.js';
const NO = 'ролик удалён или владелец запретил показ на других сайтах'; // какая из двух причин, YouTube не говорит
const WHY = { 2: 'неверный номер ролика', 5: 'ролик не открылся в этом браузере', 100: 'ролик удалили или закрыли', 101: NO, 150: NO, 153: 'YouTube не узнал сайт' };
let api;
const load = () => api ??= new Promise((ok, no) => {
  if (window.YT?.Player) return ok(window.YT); const was = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { was?.(); ok(window.YT); };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { api = null; s.remove(); no(Object.assign(new Error('YouTube не отвечает'), { soft: true })); }; document.head.append(s);
});
export default {
  name: 'YouTube', kind: 'YouTube', hint: 'https://www.youtube.com/watch?v=…',
  law: { site: 'YouTube', terms: 'https://www.youtube.com/t/terms', rules: 'Только официальный плеер YouTube: ничего не накладывать поверх, рекламу не вырезать, ссылку на ролик оставить' },
  // имя канала может взять кто угодно, поэтому сверяем адрес канала с адресом владельца
  async verify(ref, o) {
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(this.page(ref)), { signal: AbortSignal.timeout(9000) }).catch(() => null); if (!r) return { warn: 'не удалось сверить канал' };
    if (!r.ok) return { bad: { 401: 'владелец запретил показ на других сайтах', 403: 'владелец закрыл ролик', 404: 'такого ролика нет', 400: 'такого ролика нет' }[r.status] || `YouTube ответил ошибкой (HTTP ${r.status})` };
    const a = (await r.json()).author_url || '', w = u => decodeURIComponent(u).toLowerCase().replace(/\/$/, ''); if (!/youtube\.com\//.test(o?.url || '')) return { warn: 'у владельца не указан канал YouTube, сверить не с чем' }; return w(a) === w(o.url) ? {} : { bad: `ролик на другом канале: ${a.split('/').pop()}` };
  },
  tells: 'YouTube отвечает, есть ли ролик и можно ли его показывать на других сайтах. О запрете по странам и возрасту он молчит.',
  async alive(ref, o, { signal }) {
    const a = await look('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(this.page(ref)), { signal }), c = a.r?.status; if (a.blur) return say('dim', 'YouTube ответил, но ответ прочитать не вышло');
    if (c === 401) return say('down', 'владелец запретил показ на других сайтах', { http: c }); if (c === 403) return say('down', 'владелец закрыл ролик', { http: c }); if (c === 404 || c === 400) return say('down', 'такого ролика нет', { http: c }); const e = plainly(a); if (e) return e;
    const j = await jsonOf(a.r); if (!j?.author_url) return say('dim', 'YouTube ответил не так, как обычно'); const w = u => { try { return decodeURIComponent(u).toLowerCase().replace(/\/$/, ''); } catch { return u; } }, fine = 'ролик на месте, показ на сайтах разрешён';
    return !/youtube\.com\//.test(o?.url || '') ? say('ok', fine, { warn: 'у владельца не указан канал YouTube, сверить не с чем' }) : w(j.author_url) === w(o.url) ? say('ok', fine) : say('ok', fine, { warn: 'ролик на другом канале: ' + w(j.author_url).split('/').pop(), odd: true });
  },
  can: { time: true, pause: true, seek: true, ads: true }, // качество YouTube выбирает сам, менять его с сайта он больше не даёт. О рекламе не сообщает: видео стоит, а источник цел
  match: u => /^(?:https?:\/\/)?(?:(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|live\/|shorts\/)|youtu\.be\/)([\w-]{11})(?![\w-])/.exec(u.trim())?.[1] || null,
  page: ref => 'https://www.youtube.com/watch?v=' + ref,
  // плейлист: ролики отдаёт официальный плеер, названия и канал — oEmbed. Ключ не нужен, больше 200 роликов YouTube так не показывает. «Миксы» (RD…) у каждого свои, их не берём
  list: {
    match: u => { const id = /^(?:https?:\/\/)?(?:(?:www\.|m\.)?youtube\.com\/(?:playlist|watch)|youtu\.be\/[\w-]{11})\?(?:.*&)?list=([\w-]{12,})/.exec(u.trim())?.[1]; return id && !/^RD|^(?:WL|LL)$/.test(id) ? { id, name: 'плейлист YouTube' } : null; },
    async open(id, box, step = () => {}) {
      const YT = await load(), el = document.createElement('div'); box.replaceChildren(el); let y; const L = await new Promise((ok, no) => { let t; const end = (f, v) => { clearInterval(t); clearTimeout(z); f(v); }, z = setTimeout(() => end(no, new Error('YouTube не отдал плейлист. Он закрыт, пуст или площадка не отвечает')), 15000);
        y = new YT.Player(el, { host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', playerVars: { listType: 'playlist', list: id, autoplay: 0, playsinline: 1, origin: location.origin }, events: { onReady: () => { t = setInterval(() => { const L = y.getPlaylist?.(); if (L?.length) end(ok, L); }, 200); } } }); }).finally(() => { try { y?.destroy(); } catch {} box.replaceChildren(); });
      const out = L.map(ref => ({ ref, link: this.page(ref), name: '', by: '', url: '' })), Q = out.map((_, i) => i); let n = 0; const go = async () => { for (let i; (i = Q.shift()) !== undefined;) { const x = out[i], r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(this.page(x.ref)), { signal: AbortSignal.timeout(9000) }).catch(() => null); if (r?.ok) { const j = await r.json(); Object.assign(x, { name: j.title || '', by: j.author_name || '', url: j.author_url || '' }); } else if (r) x.bad = { 401: 'владелец запретил показ на других сайтах', 403: 'владелец закрыл ролик' }[r.status] || 'такого ролика нет'; step(++n, out.length); } };
      await Promise.all([go(), go(), go(), go(), go(), go()]); return { items: out, note: L.length > 199 ? 'YouTube отдаёт только первые 200 роликов плейлиста. Остальные добавь вторым заходом, ссылками.' : '' };
    },
    page(ref) { return 'https://www.youtube.com/watch?v=' + ref; }
  },
  async mount(box, ref, { at, on, mute }) {
    const YT = await load(), el = document.createElement('div'); box.replaceChildren(el); let tick, off = false;
    const time = () => { const t = y.getCurrentTime?.(), d = y.getDuration?.(); if (!off && t >= 0) on.time(t, d || 0); };
    const y = new YT.Player(el, { host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', videoId: ref, playerVars: { ...(mute ? { mute: 1 } : {}), autoplay: 1, playsinline: 1, rel: 0, hl: 'ru', cc_lang_pref: 'ru', start: Math.floor(at), origin: location.origin },
      events: {
        onReady: () => { if (off) return; on.ready(y.getDuration() || 0); y.playVideo(); },
        onStateChange: ({ data }) => { if (off) return; clearInterval(tick); if (data === 1) { tick = setInterval(time, 1000); time(); on.state('play'); } else if (data === 2) { time(); on.state('pause'); } else if (data === 3) on.state('wait'); else if (data === 0) on.end(); },
        onError: ({ data }) => { if (!off) on.fail({ stage: 'ролик', code: 'YouTube ' + data, http: 0, soft: data in WHY && data !== 5 ? false : undefined, text: WHY[data] || 'ошибка YouTube ' + data }); }
      } });
    return { seek: t => y.seekTo?.(t, true), play: () => y.playVideo?.(), pause: () => y.pauseVideo?.(), stop: () => { off = true; clearInterval(tick); try { y.destroy(); } catch {} box.replaceChildren(); } };
  }
};
