// HLS: список качеств (m3u8) и короткие куски видео. Через hls.js, а где он не работает — своими силами браузера (старые iPhone).
// hls.js берём первым и там, где браузер умеет сам: только он даёт выбрать качество и говорит, что именно сломалось.
// Играем манифест, который владелец сам отдаёт сайтам. Защищённое (DRM) и закрытое для чужих сайтов не открываем.
import { screen, plain, https } from '../video.js'; import { look, plainly, say } from '../alive.js';
const TYPE = 'application/vnd.apple.mpegurl'; let lib;
const load = () => lib ??= new Promise((ok, no) => { if (window.Hls) return ok(window.Hls); const s = document.createElement('script'); s.src = new URL('../lib/hls.min.js', import.meta.url).href; s.onload = () => ok(window.Hls); s.onerror = () => { lib = null; s.remove(); no(new Error('не загрузился модуль HLS')); }; document.head.append(s); });
const native = () => !!document.createElement('video').canPlayType(TYPE);

// что сломалось: на каком шаге и простыми словами
export function explain(d) {
  const x = d.details || '', http = d.response?.code >= 400 ? d.response.code : 0, out = /TimeOut/i.test(x), say = (stage, what) => ({ stage, code: x || d.type || 'ошибка', http, text: `${what}${http ? ` (HTTP ${http})` : out ? ', время вышло' : ''}` });
  const net = (stage, what) => http || out ? say(stage, what + ' не загрузился') : say(stage, what + ' недоступен: адрес не отвечает или владелец не разрешил показ на других сайтах');
  if (/^keySystem/i.test(d.type || '') || /^keySystem/i.test(x)) return say('защита', 'видео защищено DRM, здесь такое не играет');
  if (/^key|Decrypt/i.test(x)) return say('ключ', 'ключ потока не открылся');
  if (x === 'manifestParsingError' || x === 'levelEmptyError' || x === 'levelParsingError') return say('манифест', 'манифест повреждён или пустой');
  if (/IncompatibleCodecs|AddCodec/i.test(x)) return say('формат', 'браузер не умеет такой формат видео');
  if (/^manifest/i.test(x)) return net('манифест', 'манифест'); if (/^(level|audioTrack|subtitle)/i.test(x)) return net('список сегментов', 'список сегментов');
  if (/^fragLoad/i.test(x)) return net('сегмент', 'сегмент видео'); if (/^frag|^buffer(Append|Append?ing)/i.test(x)) return say('сегмент', 'сегмент видео повреждён');
  if (/Stalled|SeekOverHole|Nudge/i.test(x)) return say('буфер', 'видео подвисло, не хватает скорости'); return say('видео', 'видео не воспроизводится');
}

// Повторы запросов делает сама hls.js: пауза каждый раз вдвое длиннее. При обрыве связи (ответа нет вовсе) она по умолчанию сдаётся сразу, поэтому разрешаем и тут.
// Ответы 4xx не повторяем: файла нет или его не дают, со второго раза он не появится
export const shouldRetry = (rule, n, late, res, ok) => ok || (n < rule.maxNumRetry && !(res?.code > 399 && res.code < 500));
const pace = (first, all, late, n) => ({ default: { maxTimeToFirstByteMs: first, maxLoadTimeMs: all, timeoutRetry: { maxNumRetry: late, retryDelayMs: 0, maxRetryDelayMs: 0 }, errorRetry: { maxNumRetry: n, retryDelayMs: 700, maxRetryDelayMs: 6000, shouldRetry } } });

// Что делать с ошибкой. fatal: false — hls.js чинит сама, вмешиваться нельзя, так просит её документация. fatal: true — её попытки кончились:
//   load — начать загрузку заново, media — перезапустить декодер, soft — сдаться, виновата связь, hard — сдаться, сломан сам источник
// Исключение: одного и того же куска нет (4xx) уже три раза, и смотреть больше нечего. hls.js тут ещё долго ходит между качествами, а куска не будет
// m — счёт попыток { net, media }, dry — смотреть уже нечего, запас кончился
export function decide(d, m, dry) {
  const x = d.details || '', type = d.type, http = d.response?.code || 0, gone = http > 399 && http < 500;
  if (gone && d.frag) { m.miss = m.lost === d.frag.sn ? m.miss + 1 : 1; m.lost = d.frag.sn; if (dry && m.miss > 2) return 'hard'; } if (!d.fatal) return 'note';
  if (/^keySystem/i.test(type || '') || /^keySystem|IncompatibleCodecs|AddCodec|Decrypt|^manifestParsing/i.test(x)) return 'hard';
  if (/^manifest/i.test(x)) return gone ? 'hard' : 'soft'; // повторять уже нечего: hls.js попробовала сама
  if (gone) return m.net++ < 1 ? 'load' : 'hard';
  if (type === 'networkError' && !/Parsing|Empty/i.test(x)) return m.net < (dry ? 1 : 4) ? (m.net++, 'load') : 'soft';
  if (type === 'mediaError') return m.media++ < 2 ? 'media' : 'hard';
  return m.net++ < 1 ? 'load' : 'hard';
}

// что написано в манифесте: { bad } или { list: [адреса качеств], len, n } . Сам поток не качаем
export function read(t) {
  if (!/^\uFEFF?\s*#EXTM3U/.test(t)) return { bad: /^\s*<(?:!doctype|html)/i.test(t) ? 'по ссылке страница, а не видеопоток' : 'это не манифест HLS' }; const L = t.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const lock = L.some(l => /^#EXT-X-(?:SESSION-)?KEY:/.test(l) && (/METHOD=SAMPLE-AES/.test(l) || /KEYFORMAT="(?!identity")[^"]+"/.test(l))), list = []; for (const [i, l] of L.entries()) if (l.startsWith('#EXT-X-STREAM-INF')) { const u = L.slice(i + 1).find(x => !x.startsWith('#')); if (u) list.push(u); }
  const n = L.filter(l => l.startsWith('#EXTINF')).length, len = Math.round(L.reduce((a, l) => a + (+/^#EXTINF:([\d.]+)/.exec(l)?.[1] || 0), 0)); if (!list.length && !n) return { bad: 'манифест пустой, видео в нём нет' }; return { list, n, len: L.includes('#EXT-X-ENDLIST') ? len : 0, lock };
}
const DRM = () => say('down', 'видео защищено DRM, здесь такое не играет');

export default {
  // манифест и список кусков первого качества. Сами куски проверит только запуск
  async alive(ref, o, { signal }) {
    const a = await look(ref, { signal }), e = plainly(a); if (e) return e; const m = read(await a.r.text()); if (m.bad) return say('format', m.bad); if (m.lock) return DRM(); if (!m.list.length) return say('ok', 'манифест на месте', { len: m.len });
    const Q = [...new Set(m.list)], few = Q.slice(0, 3); let bad = null; // одно качество сломано — плеер возьмёт другое, поэтому по первому не судим
    for (const q of few) { const b = await look(new URL(q, a.r.url || ref).href, { signal }), x = plainly(b, 'манифест есть, а список кусков не открылся: '); if (x) { if (x.busy || x.net) return x; bad = x; continue; } const d = read(await b.r.text()); if (d.lock) return DRM(); if (!d.bad) return say('ok', 'манифест на месте', { len: d.len, ...(bad ? { warn: 'часть качеств не открывается', odd: true } : {}) }); bad = say('format', 'список кусков повреждён или пустой'); }
    return Q.length > few.length ? say('dim', 'первые качества не открылись, остальные не проверял', { odd: true }) : bad;
  },
  any: true, // узнаёт ссылку по расширению, а не по сайту: спрашиваем после тех, кто знает свой сайт
  name: 'HLS', kind: 'HLS', hint: 'https://…/master.m3u8', can: { time: true, pause: true, seek: true },
  match: u => https(u, /\.m3u8$/i), page: () => '',
  async mount(box, ref, o) {
    const { at, q, on, mute } = o; let H = null; try { H = await load(); } catch (e) { if (!native()) throw e; }
    if (!H?.isSupported()) return native() ? plain(box, ref, o, 'native') : (on.fail({ stage: 'формат', code: 'no-mse', http: 0, text: 'этот браузер не умеет HLS' }), { stop() {} }); // подробнее встроенный плеер не говорит
    const h = new H({ startPosition: at > 0 ? at : -1, capLevelToPlayerSize: false, manifestLoadPolicy: pace(5000, 8000, 1, 3), playlistLoadPolicy: pace(5000, 8000, 2, 3), fragLoadPolicy: pace(8000, 40000, 2, 5) });
    const m = { net: 0, media: 0, pos: 0, sn: -1 }, s = screen(box, at, on, () => {}), v = s.v; let want = q || 0, soft = 0, dead = false, t = 0; v.muted = !!mute;
    const tall = () => [...new Set(h.levels.map(l => l.height).filter(Boolean))].sort((a, b) => b - a), near = n => { const L = tall(); return L.find(x => x <= n) || L.at(-1) || 0; }; // такого качества нет — ближайшее ниже
    const top = n => h.levels.reduce((b, l, i) => l.height === n && (b < 0 || l.bitrate > h.levels[b].bitrate) ? i : b, -1), tell = () => { const L = tall(); if (L.length > 1) on.levels(L, want ? near(want) : 0, h.levels[h.currentLevel]?.height || 0); };
    const dry = () => v.readyState < 3, reload = () => { clearTimeout(t); if (!dead) h.startLoad(v.currentTime || at); }, media = () => { const held = s.again(); h.recoverMediaError(); if (!held) s.go(); };
    h.on(H.Events.MANIFEST_PARSED, () => { if (want) { const i = top(near(want)); if (i >= 0) { h.startLevel = i; h.loadLevel = i; } } tell(); s.go(); });
    h.on(H.Events.LEVEL_SWITCHED, tell); h.on(H.Events.FRAG_BUFFERED, (_, x) => {
      if (x.frag?.type === 'main' && x.frag.sn >= m.sn) m.net = 0; // прошли место сбоя. Соседние куски не в счёт: иначе вечно ходили бы по кругу
      if (want && h.autoLevelEnabled) { want = 0; on.note({ stage: 'качество', code: 'auto', http: 0, text: 'выбранное качество не отдаётся, включил автоматическое' }); tell(); } }); // hls.js сама уходит с качества, которое не грузится
    h.on(H.Events.ERROR, (_, d) => {
      if (dead) return; const e = explain(d); if (d.fatal && v.currentTime > m.pos + 10) m.net = m.media = 0; const act = decide(d, m, dry()); // десять секунд играло — прошлые сбои не в счёт
      if (act === 'note') { if (!/abort/i.test(d.details) && soft++ < 30) on.note(e); return; } // отмена загрузки при перемотке — не сбой
      m.pos = v.currentTime; m.sn = d.frag?.sn ?? -1; if (act === 'soft' || act === 'hard') { dead = true; h.stopLoad(); return on.fail({ ...e, soft: act === 'soft' }); }
      on.note(e); if (dry()) on.heal(act === 'media' ? 'Видео сбилось, запускаю заново…' : 'Пропала связь с источником, восстанавливаю…');
      if (act === 'media') return media(); clearTimeout(t); t = setTimeout(reload, 800);
    });
    const back = () => { if (m.net || dry()) reload(); }; addEventListener('online', back); h.loadSource(ref); h.attachMedia(v);
    return { ...s.ctl, mode: 'hls.js', level: n => { want = n; h.nextLevel = n ? top(near(n)) : -1; tell(); }, retry: () => { if (dead) return; if (dry()) reload(); else media(); s.go(); }, stop: () => { dead = true; clearTimeout(t); removeEventListener('online', back); h.destroy(); s.ctl.stop(); } };
  }
};
