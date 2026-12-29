// Адаптеры плеера. Новый адаптер — файл в providers/ и строка в providers/list.js. Ядро, карточка и панель о нём ничего не знают.
//
// Что отдаёт файл адаптера (export default):
//   name         как называть на экране
//   can          { time, pause, seek, ads }: сообщает ли время, можно ли ставить на паузу, перематывать ли без перезапуска,
//                ads — площадка показывает свою рекламу, и её не отличить от зависания: пока видео стоит, источник сами не меняем
//   match(url)   ссылка → короткий ref или null, если ссылка чужая
//   why(url)     ссылка с этой площадки, но играть её нельзя: почему. Пустая строка — сказать нечего, не обязательно
//   kind, hint   короткое имя типа для панели и образец ссылки
//   law          что подставить новому владельцу: { site, terms, rules }, если условия у площадки общие
//   owner(ref)   что о владельце видно по самой ссылке: { url }; theirs(ref, владелец) — почему ролик не его, пустая строка — его. Сеть не нужна, поэтому сверяем до записи, не обязательно
//   houses, house(ref)  проверенные страницы студий: [{ name, at }] — что предложить открыть; house — готовый владелец для ролика с такой страницы и not: { название: почему студия против }, null — страницу не знаем, не обязательно
//   verify(ref, владелец)  проверить сверх запуска: { bad: 'почему нельзя' } или { warn: 'на что посмотреть' }, не обязательно
//   alive(ref, владелец, { signal, once })  быстро спросить площадку, жив ли источник, без запуска: что вернуть, написано в alive.js. once(ключ, запрос) — один запрос на всю проверку, если он нужен многим сериям.
//                нет alive — площадка о состоянии не говорит, проверить можно только запуском. То же самое, но с пояснением, говорит ответ с пометкой shy
//   tells        чего площадка о себе не сообщает: одна фраза под итогами проверки
//   any          true — берёт любой адрес с нужным расширением; панель сначала спрашивает остальных
//   list         { match(url), open(id, box, step) } — плейлист или набор: match → { id, name } или null, open → { items: [{ ref, link, name, by, url, len, bad }], note }, не обязательно
//   page(ref)    страница источника, куда можно отправить человека; '' — если её нет
//   mount(box, ref, { at, q, on, mute })  запустить в box с секунды at в качестве q (высота кадра, 0 — авто); mute — без звука, для проверки
//                отдаёт пульт { play, pause, seek(сек), level(высота), retry, loud, stop }, обязателен только stop. retry — соединиться заново с того же места, loud — включить звук, если видео началось без него
// События: on.ready(длина) — ответил; on.time(сек, длина); on.end();
//          on.state('play' | 'pause' | 'wait') — идёт, поставили на паузу, должно идти, но ждёт. Не знает состояния — молчит, догадок не шлёт;
//          on.levels([высоты], выбранная, играет сейчас) — есть выбор качества;
//          on.mute(да/нет) — идёт без звука, хотя его не просили; on.ad(да/нет) — площадка сама сказала, что идёт реклама; on.other(да/нет) — в окне включили другое видео или вернулись к своему. Кто этого не знает, молчит;
//          on.note({ stage, code, http, text }) — мелкий сбой, зрителю не мешает; on.heal('что чиню') — видео встало, адаптер восстанавливает сам;
//          on.fail({ stage, code, http, text, soft }) — играть не может. soft: true — временное, виновата связь или площадка; false — сломан сам источник; нет — неизвестно
// Ошибка из mount — то же, что on.fail; soft берём из неё.
import LIST from './providers/list.js';
export const known = Object.keys(LIST).filter(k => !LIST[k].now);
const got = new Map();
export async function provider(id) {
  if (!known.includes(id)) throw new Error('такого плеера нет'); if (!got.has(id)) got.set(id, import(`./providers/${id}.js`).then(m => m.default).catch(e => { got.delete(id); throw e; })); return got.get(id);
}
// чья это ссылка: { provider, ref } или null
export async function detect(url) { for (const id of known) { const ref = (await provider(id)).match(url); if (ref) return { provider: id, ref }; } return null; }
// запись под старым именем → под нынешним. В базе ничего не меняем
export const modern = s => { const o = LIST[s?.provider]; return o?.now ? { ...s, provider: o.now, parts: (s.parts || []).map(p => ({ ...p, ref: String(p.ref).replace(o.cut, '') })) } : s; };
export const fits = s => { const o = LIST[s?.provider]; return !!o && s.parts.every(p => new RegExp(`^(?:${o.ref})$`).test(p.ref)); };
// чья площадка отвечает за источник: у YouTube она одна, у файла и HLS — сервер из ссылки
export const place = s => { if (!LIST[s.provider]?.hosts) return s.provider; try { return new URL(s.parts[0].ref).host; } catch { return s.provider; } };
