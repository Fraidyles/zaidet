// Видео файлом (mp4, webm): встроенный плеер браузера.
import { plain, https, peek } from '../video.js'; import { look, plainly, say } from '../alive.js';
export default {
  any: true, // узнаёт ссылку по расширению, а не по сайту: спрашиваем после тех, кто знает свой сайт
  name: 'Видеофайл', kind: 'MP4, WebM', hint: 'https://…/film.mp4', can: { time: true, pause: true, seek: true },
  match: u => https(u, /\.(mp4|m4v|webm)$/i), page: () => '',
  // спрашиваем заголовок, само видео не качаем. Сервер ответ не показывает — пробуем прочитать начало тегом video: ему можно
  async alive(ref, o, { signal }) {
    let a = await look(ref, { signal, method: 'HEAD' }); if (a.r && [400, 403, 405, 501].includes(a.r.status)) { a = await look(ref, { signal, headers: { Range: 'bytes=0-1' } }); a.r?.body?.cancel().catch(() => {}); } // не все серверы понимают HEAD
    if (a.blur) { const v = await peek(ref, signal); return v.ok ? say('ok', 'начало файла читается', { len: v.len }) : say('dim', 'сервер отвечает, но что с файлом, не говорит', { odd: true }); }
    const e = plainly(a); if (e) return e; const t = (a.r.headers.get('content-type') || '').toLowerCase(), n = a.r.headers.get('content-length');
    return /^text\/|^application\/(?:json|xhtml|xml)/.test(t) ? say('format', 'по ссылке страница, а не видео') : n === '0' ? say('format', 'файл пустой') : say('ok', 'файл на месте');
  },
  mount: async (box, ref, o) => plain(box, ref, o, 'file')
};
