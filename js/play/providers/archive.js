// Internet Archive: сам даёт код окна для чужих сайтов. Событий его окно сайту не шлёт.
import { show, silent } from '../window.js'; import { look, plainly, jsonOf, say } from '../alive.js';
const code = t => encodeURIComponent(t).replaceAll("'", '%27'), item = ref => ref.split('/')[0], ask = async (id, more = '') => fetch('https://archive.org/metadata/' + item(id) + more, { signal: AbortSignal.timeout(9000) });
export default {
  name: 'Internet Archive', kind: 'Internet Archive', hint: 'https://archive.org/details/…', can: silent,
  law: { site: 'Internet Archive', terms: 'https://archive.org/about/terms.php', rules: 'Показывать их окном без изменений и оставлять ссылку на страницу видео' },
  // один ролик или один файл из набора: набор/файл. Имя файла храним закодированным, пробелов в нём нет
  match: u => { const m = /^https:\/\/archive\.org\/(?:embed|details|download)\/([\w.-]+)(?:\/([^?#\s"<>]+))?/.exec(u.trim()); if (!m) return null; const f = m[2] && /\.(?:mp4|m4v|webm|mkv|avi|mpe?g|ogv|mov)$/i.test(m[2]) ? m[2].split('/').map(p => { try { p = decodeURIComponent(p); } catch {} return code(p); }).join('/') : ''; return f ? m[1] + '/' + f : /\/download\//.test(u) ? null : m[1]; },
  // набор целиком: по файлу на серию. Из нескольких копий одной серии берём ту, что крупнее, но не исходник без сжатия
  list: {
    match: u => { const m = /^https:\/\/archive\.org\/details\/([\w.-]+)\/?(?:[?#].*)?$/.exec(u.trim()); return m ? { id: m[1], name: 'Internet Archive' } : null; },
    async open(id) {
      const r = await ask(id), d = await r.json().catch(() => null); if (!r.ok || !d?.files?.length || d.is_dark) throw new Error('На Internet Archive такого набора нет'); const by = new Map();
      for (const f of d.files) { if (!/\.(?:mp4|m4v|webm)$/i.test(f.name) || /\.ia\.mp4$/i.test(f.name) && d.files.some(q => q.name === f.name.replace(/\.ia\.mp4$/i, '.mp4'))) continue; const k = f.name.replace(/\.(?:ia\.mp4|\w+)$/i, '').replace(/[\s._-]*[\[(]?\d{3,4}x\d{3,4}[\])]?/g, ''), was = by.get(k); if (!was || +f.height > +was.height) by.set(k, f); }
      const L = [...by.values()].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })), who = [d.metadata?.creator].flat()[0] || d.metadata?.uploader?.replace(/@.*/, '') || ''; if (L.length < 2) return { items: [{ ref: id, link: 'https://archive.org/details/' + id, name: [d.metadata?.title].flat()[0] || id, by: who, url: '', len: Math.round(+L[0]?.length || 0) }], note: '' };
      return { items: L.map(f => { const ref = id + '/' + f.name.split('/').map(code).join('/'); return { ref, link: 'https://archive.org/details/' + ref, name: String(f.title || f.name.split('/').pop().replace(/\.\w+$/, '')), by: who, url: '', len: Math.round(+f.length || 0) }; }), note: d.metadata?.licenseurl ? '' : 'На странице набора не указана лицензия. Проверь, можно ли его показывать.' };
    }
  },
  page: ref => 'https://archive.org/details/' + ref,
  tells: 'Internet Archive отвечает, на месте ли файл. Идёт ли видео в его окне, он сайту не сообщает.',
  // о наборе спрашиваем один раз, сколько бы серий в нём ни было
  async alive(ref, o, { signal, once }) {
    const id = item(ref), a = await once('archive ' + id, async () => { const x = await look('https://archive.org/metadata/' + id, { signal }), e = plainly(x); if (e) return { e }; const d = await jsonOf(x.r); if (!d) return { e: say('dim', 'Internet Archive ответил не так, как обычно') }; return { files: d.files?.map(f => ({ name: f.name, len: Math.round(+f.length || 0) })), dark: !!d.is_dark, law: !!d.metadata?.licenseurl }; });
    if (a.e) return a.e; if (a.dark) return say('down', 'площадка закрыла это видео'); if (!a.files?.length) return say('down', 'на площадке этого видео нет'); const VID = /\.(?:mp4|m4v|webm|mkv|avi|mpe?g|ogv|mov)$/i, warn = a.law ? {} : { warn: 'на странице видео не указана лицензия' };
    if (!ref.includes('/')) { const v = a.files.filter(f => VID.test(f.name)); return v.length ? say('ok', 'видео на месте', { ...warn, len: Math.max(...v.map(f => f.len)) }) : say('format', 'на странице есть файлы, но видео среди них нет'); }
    let name = ref.slice(id.length + 1); try { name = decodeURIComponent(name); } catch {} const f = a.files.find(f => f.name === name); return !f ? say('down', 'в наборе такого файла нет') : say('ok', 'файл на месте', { ...warn, len: f.len });
  },
  async verify(ref) { const r = await ask(ref, '/metadata').then(r => r.json()).catch(() => null), l = r?.result?.licenseurl; return !r ? { warn: 'не удалось узнать лицензию' } : !r.result ? { bad: 'на площадке этого видео нет' } : l ? {} : { warn: 'на странице видео не указана лицензия' }; },
  mount: async (box, ref, { at, on }) => show(box, { name: 'Internet Archive', src: t => `https://archive.org/embed/${ref}${t ? '?start=' + t : ''}`,
    look: async () => { const r = await ask(ref); if (!r.ok) return { code: 'archive', http: r.status, soft: r.status > 499, text: `площадка ответила ошибкой (HTTP ${r.status})` }; const d = await r.json(), f = ref.includes('/') && decodeURIComponent(ref.slice(item(ref).length + 1)); return !d.files?.length || d.is_dark || (f && !d.files.some(q => q.name === f)) ? { code: 'archive empty', soft: false, text: 'на площадке этого видео нет' } : null; } }, at, on)
};
