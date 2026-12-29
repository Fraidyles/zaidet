// VK Видео через его официальный плеер для других сайтов: https://dev.vk.com/ru/widgets/video. Ключ и регистрация не нужны.
// Готовый скрипт VK не подключаем, те же команды и события ходят через talk.js. Качество, озвучку и субтитры с сайта менять нельзя: только внутри плеера.
// Спросить VK о ролике без ключа нечем, а собирать данные программой запрещают условия (п. 6.3.9). Поэтому живой ли ролик, показывает только запуск, а ссылки добавляют руками.
import { talk } from '../talk.js'; import { say } from '../alive.js';
const FROM = /^https:\/\/(?:[\w-]+\.)*vk(?:video)?\.(?:com|ru)$/, SITE = '(?:https?:\\/\\/)?(?:www\\.|m\\.)?vk(?:video)?\\.(?:com|ru)\\/', LINK = new RegExp('^' + SITE, 'i'), num = v => Number.isFinite(v) ? v : 0;
// из кода «Экспортировать» берём адрес окна: люди копируют код целиком
const clean = u => { u = String(u || '').trim(); return (/^<iframe\b/i.test(u) ? /\ssrc\s*=\s*["']([^"']+)/i.exec(u)?.[1] || '' : u).replaceAll('&amp;', '&').replace(/^\/\//, 'https://'); };
// ссылка → [страница, ролик, ключ показа, личный ключ]
function parse(u) {
  u = clean(u); if (!LINK.test(u)) return null; let l; try { l = new URL(/^https?:/i.test(u) ? u : 'https://' + u); } catch { return null; }
  if (/^\/video_(?:ext|embed)\.php$/.test(l.pathname)) { const g = k => l.searchParams.get(k) || '', h = g('hash'); return /^-?\d{1,15}$/.test(g('oid')) && /^\d{1,15}$/.test(g('id')) ? [g('oid'), g('id'), /^[0-9a-f]{8,40}$/i.test(h) ? h.toLowerCase() : '', ''] : null; }
  const m = /(?:^|\/)video(-?\d{1,15})_(\d{1,15})(?:_([\w-]+))?(?:\/|$)/.exec(l.searchParams.get('z') || l.pathname); return m ? [m[1], m[2], '', m[3] || l.searchParams.get('access_key') || ''] : null;
}
const split = ref => { const [oid, id, hash] = ref.split('_'); return { oid, id, hash, vid: `${oid}_${id}` }; }, home = oid => `https://vk.com/${oid[0] === '-' ? 'club' + oid.slice(1) : 'id' + oid}`;
// номер страницы из адреса владельца: club, public и event — сообщества, id — люди
const boss = u => { const m = new RegExp(`^${SITE}(?:video\\/)?@?(?:(club|public|event|id)(\\d+)|videos(-?\\d+))\\/?(?:[?#].*)?$`, 'i').exec(u || ''); return !m ? '' : m[3] || (m[1].toLowerCase() === 'id' ? '' : '-') + m[2]; };
// страницы студий, которые проверены: кто это, чем подтверждено и чего студия не разрешает (not: название → почему)
const HOUSE = {
  '-20286388': { name: 'Киноконцерн «Мосфильм»', at: 'https://vkvideo.ru/@mosfilm_official/all', why: 'Студия сама выложила полные фильмы и не закрыла их показ на других сайтах', proof: 'Ссылка на эту страницу стоит на https://www.mosfilm.ru/', not: { 'сталкер': 'в начале фильма студия пишет: размещение на других сайтах запрещено' } },
  '-24806617': { name: 'Фиксики', at: 'https://vkvideo.ru/@fixiki/all', why: 'Студия сама выложила видео и не закрыла их показ на других сайтах', proof: 'Ссылка на эту страницу стоит на https://www.fixiki.ru/' }
};
const stamp = t => `${Math.floor(t / 3600)}h${Math.floor(t / 60) % 60}m${Math.floor(t) % 60}s`;
export default {
  name: 'VK Видео', kind: 'VK Видео', hint: 'https://vkvideo.ru/video-20286388_456241163',
  law: { site: 'VK Видео', terms: 'https://vk.com/terms', rules: 'Показывать официальным плеером VK и рекламу в нём не убирать (п. 7.1.6). Не собирать данные программами без разрешения (п. 6.3.9), не составлять из чужих видео базу без согласия (п. 7.1.2). Показ некоммерческий' },
  can: { time: true, pause: true, seek: true, ads: true }, // о рекламе VK сообщает, но вживую этого ещё не видели: пока видео стоит, источник сами не меняем
  match: u => { const p = parse(u); return p && !p[3] ? [p[0], p[1], p[2]].filter(Boolean).join('_') : null; },
  // ссылка из VK, но играть её нельзя: почему
  why(u) {
    const p = parse(u); u = clean(u); if (p) return p[3] ? 'Это видео открывается только по личной ссылке. Такое всем не показываем: нужна открытая страница или код из кнопки «Экспортировать»' : ''; if (!LINK.test(u)) return '';
    return /\/clips?[-/\d@]/.test(u) ? 'Это клип VK. Нужно обычное видео' : /\/playlist\//.test(u) ? 'Это плейлист VK. Собирать ссылки из VK программой нельзя: открой каждое видео и скопируй его адрес' : 'Это страница VK, а не видео. Открой нужное видео и скопируй его адрес';
  },
  // Чей ролик, видно по самой ссылке: в ней номер страницы. Пустая строка — страница та же, что у владельца
  theirs(ref, o) { const { oid } = split(ref), b = boss(o?.url); return b === oid ? '' : b ? `видео с другой страницы VK: ${home(oid)}` : `у владельца не указан номер страницы VK. Это видео со страницы ${home(oid)}: открой её и проверь, что она нужная`; },
  owner: ref => ({ url: home(split(ref).oid) }),
  houses: Object.values(HOUSE).map(({ name, at }) => ({ name, at })), house(ref) { const { oid } = split(ref), h = HOUSE[oid]; return h ? { name: h.name, ...this.law, url: home(oid), basis: 'official', why: h.why, proof: h.proof, not: h.not || {} } : null; },
  async verify(ref, o) { const bad = this.theirs(ref, o); return bad ? { bad } : {}; },
  tells: 'VK не отвечает, на месте ли видео: это покажет только запуск. Чьё оно, видно по номеру страницы в ссылке.',
  async alive(ref, o) { const odd = this.theirs(ref, o); return say('dim', 'VK не говорит, на месте ли видео: проверит только запуск', { shy: true, ...(odd ? { warn: odd, odd: true } : {}) }); }, // наружу ничего не спрашиваем
  page: ref => 'https://vkvideo.ru/video' + split(ref).vid,
  async mount(box, ref, { at, on, mute }) {
    // проверено 28.12.2026: на сайте, открытом по числам (192.168…, 127.0.0.1), VK пишет «Видео недоступно» и молчит. По имени, в том числе .local, играет
    if (/^[\d.]+$|^\[/.test(location.hostname)) { on.fail({ stage: 'площадка', code: 'address', http: 0, text: 'VK не показывает видео на сайте, открытом по числовому адресу. Открой его по имени, как в QR-коде' }); return { stop() {} }; }
    const { oid, id, hash } = split(ref); let up = false, ours = '', other = false, ad = false, len = 0, last = at || 0, hush = false, off = false;
    const quiet = v => { if (v !== hush && !mute) { hush = v; on.mute?.(v); } }, pause = v => { if (v !== ad) { ad = v; on.ad?.(v); } };
    // чужое время в фильм не пускаем: у рекламы и у другого видео длина своя
    const time = d => { const t = num(d.time), n = num(d.duration); if (!len && n && !ad) len = n; if (n && len && Math.abs(n - len) > Math.max(5, len * .01)) return; if (ad) { if (!(t > last && t - last < 3)) return; pause(false); } last = t; on.time(t, n || len); };
    const hear = d => {
      if (off || typeof d.event !== 'string') return false;
      if (d.event === 'inited') { // тот же ответ приходит, когда в окне включили другое видео: на паузе VK предлагает свои
        const v = d.videoId ? String(d.videoId) : ''; if (!up) { up = true; ours = v; len = num(d.duration); on.ready(len); if (mute) { T.send({ method: 'mute' }); T.send({ method: 'play' }); } else if (!d.muted) T.send({ method: 'unmute' }); return true; } // muted уже здесь — звук выключил сам зритель, не трогаем
        ours ||= v; if (v && (v !== ours) !== other) { other = !other; on.other?.(other); } return true;
      }
      if (!up || other) return up;
      if (d.event === 'timeupdate' || d.event === 'seeked') { if (d.event === 'seeked' && !ad) last = num(d.time); time(d); } else if (d.event === 'started' || d.event === 'resumed') { if (d.event === 'started' || !d.muted) quiet(!!d.muted); on.state('play'); } else if (d.event === 'paused') { time(d); on.state('pause'); }
      else if (d.event === 'volumechange') { if (!d.muted) quiet(false); } // выключил звук сам — не напоминаем
      else if (d.event === 'autoplaySoundProhibited') quiet(true); else if (d.event === 'adStarted') pause(true); else if (d.event === 'adCompleted') pause(false); else if (d.event === 'ended') { if (!ad) on.end(); }
      else if (d.event === 'error') on.fail({ stage: 'плеер', code: 'VK ' + num(d.errorCode), http: 0, text: `VK сообщил об ошибке${num(d.errorCode) ? ' ' + num(d.errorCode) : ''}` }); return true;
    };
    // место называем всегда: иначе VK продолжит со своего, и «Сначала» или новая серия начнутся с середины
    // autoplay заводит видео без звука, поэтому сразу просим звук (unmute). Браузер не разрешит — VK пришлёт autoplaySoundProhibited и начнёт без звука
    // ping: главная VK Видео отправляет на вход, и браузер принимает это за обрыв связи
    const q = new URLSearchParams({ oid, id, ...(hash ? { hash } : {}), hd: '4', js_api: '1', ...(mute ? {} : { autoplay: '1' }), t: stamp(at || 0) });
    const T = talk(box, { name: 'VK', ping: 'https://vkvideo.ru/favicon.ico', key: ref, src: 'https://vkvideo.ru/video_ext.php?' + q, from: FROM, hello: { method: 'init' }, hear }, on);
    return { play: () => T.send({ method: 'play' }), pause: () => T.send({ method: 'pause' }), seek: t => { last = t; T.send({ method: 'seek', time: t }); }, retry: () => T.send({ method: 'play' }), loud: () => T.send({ method: 'unmute' }), stop: () => { off = true; T.stop(); } };
  }
};
