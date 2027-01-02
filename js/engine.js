// Движок вкуса: гауссовский процесс. Всё, что человек сообщает (оценка, «понравилось/нет», «это или это»,
// ручная правка), — это наблюдения одной и той же функции вкуса, поэтому они складываются честно.
import { LEVEL } from './level.js';
export const TRAITS = ['мрачность', 'юмор', 'экшн', 'темп', 'крючок', 'интрига', 'эмоции', 'романтика', 'жестокость', 'сильный герой', 'большой мир', 'жуть', 'уют', 'постановка', 'странность', 'герой в центре'];
export const T = { D: 0, H: 1, A: 2, P: 3, K: 4, M: 5, E: 6, R: 7, G: 8, O: 9, W: 10, F: 11, Z: 12, S: 13, X: 14, C: 15 };
// что понравилось / что нет → на какие признаки и в какую сторону это указывает
// Третьим идёт уточнение: own — дело в самом тайтле, а не во вкусе (балл меньше влияет на остальное); len — длина (+ люблю длинное, − короче);
// old — не люблю старое; for — кому показывать: ser сериалам, draw рисованному, live игровому
const table = o => Object.entries(o).flatMap(([group, l]) => l.map(([name, f, opt]) => [name, f, group, opt || {}]));
export const PLUS = table({
  'Сюжет': [['сюжет и интрига', { M: 1 }], ['неожиданные повороты', { M: .8, K: .3 }], ['продумано до мелочей', { M: .7, W: .4 }], ['можно поломать голову', { M: .7, X: .4 }], ['необычность', { X: 1 }], ['жизненно, как у людей', { W: -.6, X: -.4 }], ['есть о чём подумать', { M: .5, E: .5 }], ['просто, не надо вникать', { M: -.5, Z: .6 }], ['концовка', {}, { own: 1 }]],
  'Темп и длина': [['темп', { P: 1 }], ['зацепило сразу', { K: 1 }], ['не оторваться', { K: .7, P: .6 }], ['неспешно, с расстановкой', { P: -1 }], ['коротко, без воды', { P: .4 }, { len: -1 }], ['длинное, можно жить в нём', {}, { len: 1, for: 'ser' }]],
  'Герои': [['герой', { O: 1 }], ['герой растёт', { O: .6, E: .5 }], ['герой всех разносит', { O: 1, A: .5 }], ['герой неоднозначный', { D: .6, M: .4 }], ['крутой злодей', { M: .5, D: .4 }], ['дружба, команда', { E: .5, Z: .5 }], ['отношения, химия', { R: .7, E: .4 }], ['герои как живые', { E: .8 }]],
  'Настроение': [['эмоции', { E: 1 }], ['атмосфера, уют', { Z: 1 }], ['мрачность', { D: 1 }], ['жуть', { F: 1 }], ['держит в напряжении', { M: .6, F: .5 }], ['до слёз', { E: 1, D: .3 }], ['вдохновляет', { E: .6, O: .5 }], ['лёгкое, отдохнул', { D: -.7, H: .4, Z: .5 }]],
  'Что внутри': [['юмор', { H: 1 }], ['чёрный юмор', { H: .7, D: .6 }], ['экшн', { A: 1 }], ['крутые бои', { A: 1, S: .4 }], ['сила и прокачка', { O: .7, A: .4 }], ['мир', { W: 1 }], ['жёсткость', { G: 1 }], ['романтика', { R: 1 }]],
  'Как сделано': [['постановка и картинка', { S: 1 }], ['рисовка', { S: .8 }, { for: 'draw' }], ['эффекты', { S: .7 }, { for: 'live' }], ['размах', { W: .7, S: .5 }], ['актёры, озвучка', {}, { own: 1 }], ['музыка', { S: .3 }, { own: 1 }], ['ностальгия', {}, { own: 1 }]] });
export const MINUS = table({
  'Сюжет': [['предсказуемо', { M: 1 }], ['запутанно', { X: -.7, M: -.4 }], ['заезженно, всё уже было', { X: .7, M: .4 }], ['дыры в логике', { M: .7 }], ['герою всё само удаётся', { M: .6, O: -.5 }], ['ни о чём', { M: .6, E: .6 }], ['слишком заумно', { M: -.6, X: -.6 }], ['слишком много линий', { W: -.6, X: -.3 }], ['слили концовку', {}, { own: 1 }], ['оборвано, нет финала', {}, { own: 1 }], ['к концу скатилось', {}, { own: 1, for: 'ser' }]],
  'Темп и длина': [['медленно', { P: 1 }], ['долго раскачивалось', { K: 1 }], ['много болтовни', { A: .6, P: .6 }], ['скучно', { K: .7, P: .5 }], ['затянуто, слишком длинно', { P: .4 }, { len: -1 }], ['одно и то же по кругу', { P: .6, X: .5 }, { for: 'ser' }], ['слишком быстро, скомкано', { P: -.7 }], ['мало, быстро кончилось', {}, { len: 1 }]],
  'Герои': [['герой бесит', {}, { own: 1 }], ['герой тряпка', { O: 1 }], ['герой слишком сильный', { O: -1 }], ['тупые поступки', { M: .5, O: .5 }], ['герои пустые', { E: .7, M: .3 }], ['никого не жалко', { E: .9 }], ['слабый злодей', { M: .5, D: .4 }], ['слишком много героев', { C: .8, W: -.4 }]],
  'Настроение': [['тяжело, мрачно', { D: -1 }], ['грустно', { D: -.6, E: -.6 }], ['страшно', { F: -1 }], ['жестоко', { G: -1 }], ['слишком странно', { X: -1 }], ['по-детски', { Z: -.6, D: .5 }], ['слащаво, приторно', { Z: -.8, R: -.4 }], ['давит на слезу', { E: -.8 }], ['нет напряжения', { M: .6, F: .5 }], ['нет атмосферы', { W: .5, S: .6 }]],
  'Чего мало или много': [['мало юмора', { H: 1 }], ['глупый юмор', { H: -.6 }], ['мало экшена', { A: 1 }], ['много экшена', { A: -1 }], ['много романтики', { R: -1 }], ['мало романтики', { R: 1 }], ['пошло', { R: -.4, H: -.3 }, { own: 1 }], ['поучает', { E: -.3 }, { own: 1 }]],
  'Как сделано': [['картинка', { S: 1 }], ['рисовка не моя', { S: .5 }, { own: 1, for: 'draw' }], ['дешёвые эффекты', { S: .8 }, { for: 'live' }], ['слабые бои', { A: .5, S: .6 }], ['устарело', { S: .3 }, { old: 1 }], ['плохо играют', { S: .3 }, { own: 1, for: 'live' }], ['плохая озвучка', {}, { own: 1 }], ['музыка раздражает', {}, { own: 1 }]],
  'Ожидания': [['ждал другого', {}, { own: 1 }], ['перехвалили', {}, { own: 1 }], ['хуже первой части или книги', {}, { own: 1 }]] });
// причины под раздел и жанр: показываем только тем, к кому они относятся. Порядок важен: редкие жанры говорят о тайтле больше, чем «драма»
const SPEC = {
  'Аниме': { is: x => x.k === 'anime', p: [['опенинги', { S: .3 }, { own: 1 }], ['как в манге, бережно', {}, { own: 1 }]], m: [['филлеры', { P: .7 }, { for: 'ser' }], ['фансервис', { R: -.5 }], ['крики и переигрывание', { E: -.4, X: -.3 }], ['3D вместо рисовки', { S: .6 }], ['в манге лучше', {}, { own: 1 }]] },
  'Мультфильм': { is: x => kind(x) === 'toon', p: [['и взрослым интересно', { M: .6, H: .4 }], ['забавные персонажи', { H: .7, Z: .4 }]], m: [['шутки для малышей', { H: -.4, M: .4 }], ['песни надоели', {}, { own: 1 }], ['некрасиво нарисован', { S: .7 }]] },
  'Дорама': { is: x => !!x.kor && kind(x) === 'series', p: [['корейский юмор', { H: .7, X: .3 }], ['пара с характером', { R: .7, O: .4 }]], m: [['переигрывают', { E: -.4 }, { own: 1 }], ['серии слишком длинные', { P: .6 }, { len: -1 }], ['начали весело, кончили слезами', { D: -.6, H: .5 }]] },
  'Сериал': { is: x => kind(x) === 'series' && !x.kor, p: [['серия кончается на самом интересном', { K: .9 }], ['каждый сезон лучше', {}, { own: 1 }]], m: [['лишние сезоны', {}, { own: 1, len: -1 }], ['каждая серия сама по себе', { M: .5, K: .5 }], ['сменили актёров', {}, { own: 1 }]] },
  'Фильм': { is: x => kind(x) === 'film', p: [['на одном дыхании', { P: .9 }], ['пересмотрел бы', {}, { own: 1 }]], m: [['всё было в трейлере', { M: .4 }, { own: 1 }], ['середина провисает', { P: .8 }]] },
  'Исекай': { p: [['обживает новый мир', { W: .8, Z: .4 }], ['герой растёт с нуля', { O: .8, E: .3 }]], m: [['герой читер', { O: -.8, M: .4 }], ['гарем', { R: -.7 }], ['опять мир как игра', { X: .7 }]] },
  'Спорт': { p: [['матчи держат', { A: .6, E: .5 }], ['путь команды', { E: .7, O: .4 }], ['спорт как в жизни', { X: -.6 }]], m: [['матчи тянутся', { P: .8 }], ['мало самого спорта', { A: .7 }], ['спорт как магия', { X: -.7 }]] },
  'Медицина': { p: [['интересные случаи', { M: .9 }], ['врачи как живые', { E: .7 }]], m: [['медицина неправдоподобная', { M: .3 }, { own: 1 }], ['операции неприятно смотреть', { G: -.8 }], ['романов больше, чем медицины', { R: -.8 }]] },
  'Супергерои': { p: [['необычный супергерой', { X: .7, O: .5 }], ['злодей круче героя', { D: .6, M: .4 }]], m: [['опять спасают мир', { X: .7 }], ['надо знать другие части', { W: -.4 }, { own: 1 }], ['шутки не к месту', { H: -.7 }]] },
  'Детектив': { p: [['сам вёл расследование', { M: 1 }], ['разгадка удивила', { M: .9, K: .2 }], ['необычный сыщик', { O: .6, X: .4 }]], m: [['сразу понял, кто', { M: 1 }], ['разгадка притянута', { M: .7 }], ['расследование стоит на месте', { P: .8, M: .3 }]] },
  'Ужасы': { p: [['реально страшно', { F: 1 }], ['страшно без крови', { F: .8, G: -.7 }], ['жуткая атмосфера', { F: .7, S: .4 }]], m: [['не страшно', { F: 1 }], ['дешёвые скримеры', { S: .6, F: -.2 }], ['слишком много крови', { G: -1 }], ['лезут куда не надо', { M: .5, O: .5 }]] },
  'Музыка': { p: [['песни в плейлист', { S: .3 }, { own: 1 }], ['выступления', { S: .6, E: .5 }]], m: [['песни не мои', {}, { own: 1 }], ['песни тормозят сюжет', { P: .7 }]] },
  'Военное': { p: [['война без прикрас', { D: .6, G: .6 }], ['тактика и стратегия', { M: .9 }], ['боевое братство', { E: .8 }]], m: [['пафос', { E: -.6 }], ['слишком тяжёлые сцены', { D: -.7, G: -.7 }]] },
  'Повседневность': { p: [['отдыхаешь душой', { Z: 1 }], ['мелочи жизни', { Z: .5, P: -.5 }]], m: [['ничего не происходит', { P: .7, M: .6 }]] },
  'Школа': { p: [['узнал себя', { E: .7, Z: .3 }], ['школьная компания', { Z: .6, H: .4 }]], m: [['ведут себя как дети', { Z: -.5, D: .4 }], ['школьные страсти на пустом месте', { E: -.5, M: .4 }]] },
  'Криминал': { p: [['мир преступников изнутри', { D: .5, G: .4, W: .3 }], ['красивая афера', { M: .9, H: .2 }]], m: [['бандитов сделали героями', { D: -.5, G: -.5 }], ['болеть не за кого', { O: .7, D: -.4 }]] },
  'Триллер': { p: [['игра в кошки-мышки', { M: .9, K: .3 }], ['сидел как на иголках', { F: .5, P: .6 }]], m: [['напряжение пропало', { K: .5, M: .5 }], ['поворот ради поворота', { X: -.5, M: -.2 }]] },
  'Фантастика': { p: [['сильная идея', { M: .6, X: .5 }], ['технологии продуманы', { W: .7, M: .4 }]], m: [['наука притянута', { M: .6 }], ['слишком много терминов', { M: -.5, W: -.5 }], ['мир не объяснили', { W: .7 }]] },
  'Фэнтези': { p: [['магия с правилами', { W: .7, M: .5 }], ['существа и легенды', { W: .8, X: .4 }]], m: [['магия решает всё', { M: .7 }], ['мир как у всех', { X: .6, W: .4 }], ['путался в именах и странах', { W: -.7 }]] },
  'История': { p: [['погрузился в эпоху', { W: .7, S: .6 }], ['узнал новое', { M: .5, W: .4 }]], m: [['далеко от правды', {}, { own: 1 }], ['интриги утомили', { M: -.7 }], ['костюмы есть, истории нет', { M: .7, E: .4 }]] },
  'Семейное': { p: [['можно с ребёнком', { Z: .8, G: -.6 }], ['весело всем', { H: .8, Z: .3 }]], m: [['только для малышей', { Z: -.6, M: .6 }], ['мораль в лоб', { E: -.4, M: .4 }]] },
  'Приключения': { p: [['путешествие', { W: .8 }], ['каждый раз новое место', { W: .6, X: .4 }]], m: [['цель забыли по дороге', { M: .5, P: .5 }]] },
  'Мелодрама': { p: [['верю в их любовь', { R: 1, E: .4 }], ['медленно сближаются', { R: .8, P: -.5 }]], m: [['не верю в пару', { E: .5 }, { own: 1 }], ['любовный треугольник', { R: -.6 }], ['ссоры на пустом месте', { R: -.5, M: .5 }], ['тянут с признанием', { P: .8 }]] },
  'Боевик': { p: [['драйв без остановки', { A: .7, P: .8 }], ['бои красиво поставлены', { A: .7, S: .7 }]], m: [['драки однообразные', { S: .6, X: .4 }], ['драки вместо сюжета', { A: -.6, M: .8 }], ['герой неубиваемый', { O: -.7 }]] },
  'Комедия': { p: [['смеялся вслух', { H: 1 }], ['добрый юмор', { H: .7, Z: .6 }], ['неловкий юмор', { H: .6, X: .4 }]], m: [['не смешно', { H: .4 }, { own: 1 }], ['шутки ниже пояса', { H: -.6 }], ['шутки повторяются', { P: .5, H: -.3 }]] },
  'Драма': { p: [['сильные диалоги', { M: .5, E: .5 }], ['взрослые поступки', { E: .6, D: .4 }]], m: [['страдания ради страданий', { D: -.7, E: -.4 }], ['все ссорятся и кричат', { E: -.5, Z: .4 }]] } };
// комедию, боевик, ужасы, мелодраму и драму как тему уже описывают признаки; остальные темы можно полюбить или невзлюбить целиком
const TOPIC = new Set(Object.keys(SPEC).slice(5).filter(g => !['Комедия', 'Боевик', 'Ужасы', 'Мелодрама', 'Драма'].includes(g)));
export const topicOf = n => n.startsWith('тема: ') ? n.slice(6) : '';
// общие причины, которые к этому тайтлу явно не относятся, прячем (не выкидываем: признаки могут ошибаться)
const long = v => v.film ? v.min >= 105 : !v.all || v.all >= 14, short = v => v.film ? v.min <= 105 : !!v.all && v.all <= 16, foe = v => v.A >= 4 || v.M >= 5 || v.D >= 5;
const GATE = {
  '-предсказуемо': v => v.M <= 7, '-запутанно': v => v.M >= 4 || v.X >= 4 || v.W >= 6, '-слишком заумно': v => v.M >= 5 || v.X >= 5, '-слишком много линий': v => v.W >= 4 || !v.film, '-слишком много героев': v => v.C <= 7, '-герою всё само удаётся': v => v.O >= 5,
  '-медленно': v => v.P <= 7, '-слишком быстро, скомкано': v => v.P >= 4, '-затянуто, слишком длинно': long, '-мало, быстро кончилось': short, '-герой тряпка': v => v.O <= 7, '-герой слишком сильный': v => v.O >= 6, '-слабый злодей': foe,
  '-тяжело, мрачно': v => v.D >= 4, '-грустно': v => v.D >= 3 && v.E >= 4, '-страшно': v => v.F >= 3, '-жестоко': v => v.G >= 3, '-слишком странно': v => v.X >= 3, '-по-детски': v => v.D <= 6 && v.G <= 6, '-слащаво, приторно': v => v.Z >= 4 || v.R >= 4, '-давит на слезу': v => v.E >= 5,
  '-мало юмора': v => v.H <= 6, '-глупый юмор': v => v.H >= 3, '-мало экшена': v => v.A <= 6, '-много экшена': v => v.A >= 5, '-много романтики': v => v.R >= 3, '-мало романтики': v => v.R >= 2 && v.R <= 6, '-пошло': v => !v.g.includes('Семейное') && (v.R >= 3 || v.H >= 4), '-слабые бои': v => v.A >= 4, '-дешёвые эффекты': v => v.A >= 4 || v.W >= 5 || v.F >= 4, '-устарело': v => v.y <= 2012, '-хуже первой части или книги': v => !!v.pre || !v.film, '-плохая озвучка': v => v.dub !== 'native',
  '+неожиданные повороты': v => v.M >= 4, '+продумано до мелочей': v => v.M >= 4 || v.W >= 5, '+можно поломать голову': v => v.M >= 5, '+необычность': v => v.X >= 3, '+жизненно, как у людей': v => v.W <= 4 && v.X <= 4, '+есть о чём подумать': v => v.M >= 4 || v.E >= 5, '+просто, не надо вникать': v => v.M <= 6,
  '+темп': v => v.P >= 4, '+зацепило сразу': v => v.K >= 4, '+не оторваться': v => v.K >= 4, '+неспешно, с расстановкой': v => v.P <= 5, '+коротко, без воды': short, '+длинное, можно жить в нём': v => v.all >= 40, '+герой всех разносит': v => v.O >= 6 && v.A >= 4, '+герой неоднозначный': v => v.D >= 3, '+крутой злодей': foe, '+отношения, химия': v => v.R >= 3,
  '+атмосфера, уют': v => v.Z >= 3, '+мрачность': v => v.D >= 4, '+жуть': v => v.F >= 3, '+держит в напряжении': v => v.M >= 5 || v.F >= 4 || v.D >= 5, '+до слёз': v => v.E >= 5, '+лёгкое, отдохнул': v => v.D <= 4, '+юмор': v => v.H >= 3, '+чёрный юмор': v => v.H >= 3 && v.D >= 3, '+экшн': v => v.A >= 4, '+крутые бои': v => v.A >= 5, '+сила и прокачка': v => v.A >= 4 && v.O >= 5, '+мир': v => v.W >= 3, '+жёсткость': v => v.G >= 3, '+романтика': v => v.R >= 3, '+эффекты': v => v.A >= 4 || v.W >= 5, '+размах': v => v.W >= 5 || v.A >= 6, '+ностальгия': v => v.y <= 2014 };
export function reasons(x, bad) { // [название, признаки, группа, уточнение]; у спрятанных уточнение hid
  const z = bad ? '-' : '+', draw = x.k === 'anime' || !!x.toon, g = x.g || [], v = { ...x, g }; Object.keys(T).forEach((k, i) => { v[k] = x.f[i]; });
  const fit = o => !o.for || (o.for === 'ser' ? !x.film : o.for === 'draw' ? draw : !draw), names = Object.keys(SPEC), out = [];
  // жанр не указан — прикидываем по признакам; из многих жанров берём три самых говорящих
  const by = { 'Ужасы': v.F, 'Мелодрама': v.R, 'Боевик': v.A, 'Комедия': v.H, 'Драма': v.E - 1 }, own = g.length ? g : Object.keys(by).filter(n => by[n] >= 5), rel = n => by[n] ?? 9 - names.indexOf(n) * .15;
  const gen = names.filter((n, i) => i > 4 && own.includes(n)).sort((a, b) => rel(b) - rel(a));
  for (const n of [...names.filter(n => SPEC[n].is?.(x)), ...gen]) {
    for (const [name, f, o] of SPEC[n][bad ? 'm' : 'p']) if (fit(o || {})) out.push([name, f, n, { ...o, spec: 1, hid: gen.indexOf(n) > 2 }]);
    if (TOPIC.has(n)) out.push(['тема: ' + n.toLowerCase(), {}, n, { spec: 1, topic: 1, hid: gen.indexOf(n) > 2 }]);
  }
  for (const a of bad ? MINUS : PLUS) if (fit(a[3])) out.push(GATE[z + a[0]]?.(v) === false ? [a[0], a[1], a[2], { ...a[3], hid: 1 }] : a);
  return out;
}
const ALL = new Map([...PLUS.map(a => ['+' + a[0], [a[1], a[3]]]), ...MINUS.map(a => ['-' + a[0], [a[1], a[3]]]), ...Object.values(SPEC).flatMap(s => [...s.p.map(a => ['+' + a[0], [a[1], a[2] || {}]]), ...s.m.map(a => ['-' + a[0], [a[1], a[2] || {}]])])]);
export const REASONS = ALL, SPECS = SPEC, GATES = GATE;
const OPT = { get: k => ALL.get(k)?.[1] };
const marks = r => [...(r.plus || []).map(n => ['+', n]), ...(r.minus || []).map(n => ['-', n])];
const own = r => marks(r).some(([z, n]) => OPT.get(z + n)?.own); // балл объясняется самим тайтлом
const clip = (v, a, b) => Math.max(a, Math.min(b, v));
const longness = x => x.film ? clip((x.min - 110) / 45, -1, 1) : clip(Math.log2(Math.max(60, total(x)) / 550) / 3, -1, 1), oldness = x => x.y ? clip((2010 - x.y) / 20, 0, 1) : 0;
// длина, возраст и темы: сколько раз отметил, с запасом на случайность. Свои отметки на сам тайтл не действуют, иначе проверка точности врала бы
const LOW = new Map(), low = g => { let t = LOW.get(g); if (!t) LOW.set(g, t = 't:' + g.toLowerCase()); return t; };
function tilts(prof) {
  const S = {}, add = (k, id, v) => { const s = S[k] ||= { n: 0, by: {} }; s.n += v; s.by[id] = (s.by[id] || 0) + v; };
  for (const [id, r] of Object.entries(prof.ratings || {})) if (r.s) for (const [z, n] of marks(r)) { const t = topicOf(n), o = OPT.get(z + n); if (t) add('t:' + t, id, z === '+' ? 1 : -1); if (o?.len) add('len', id, o.len); if (o?.old) add('old', id, -1); }
  const pull = (k, x) => { const s = S[k]; if (!s) return 0; const n = s.n - (s.by[x.id] || 0); return n / (Math.abs(n) + 2); };
  const f = x => { let v = 0; if (S.len) v += 1.1 * pull('len', x) * longness(x); if (S.old) v += 1.1 * pull('old', x) * oldness(x); let t = 0; for (const g of x.g || []) t += pull(low(g), x); return v + clip(t, -1, 1); };
  f.list = Object.entries(S).map(([k, s]) => [k, s.n / (Math.abs(s.n) + 2)]).filter(a => a[1]); return Object.keys(S).length ? f : Object.assign(() => 0, { list: [] });
}
const mu = [.45, .45, .55, .6, .7, .55, .5, .3, .35, .45, .4, .25, .4, .65, .3, .73]; // последнее — средняя «герой в центре» по базе
// Проверено на 400 зрителях по MovieLens, 29 живых списках аниме и своих оценках: смелые выводы из отдельных отметок портят прогноз, поэтому
// одна оценка весит втрое меньше (rn), а общий рейтинг — больше (q). Подгонка весов под человека только вредила, её здесь больше нет
export const DEF = { lin: .35, own: .35, gen: .24, rbf: .2, sim: .75, grp: .25, noise: 1, rn: 3, len: .3, q: 1.4 };
const FEW = 3; // сколько отметок у одного тайтла верим полностью; дальше каждая весит меньше // q — вес общего рейтинга
export const mark = s => s ? String(s).replace('.', ',') : ''; // 7.2 → «7,2»
const LIKE = 7.5; // «зайдёт» = оценка 8 и выше

const ALONE = new Set(); // у кого нет «похожих», отдельное множество не заводим
// Прогноз заранее считаем только для озвученного: советуем из него, а остальное спрашивают поштучно
const LOUD = new WeakMap();
export function spoken(cat) { let c = LOUD.get(cat); if (!c || c.n !== cat.length) { const L = cat.filter(x => x.dub !== 'maybe' && x.dub !== 'no'), same = c && L.length === c.L.length && L.every((x, i) => x === c.L[i]); LOUD.set(cat, c = { n: cat.length, L: same ? c.L : L }); } return c.L; }
export function prep(cat) {
  // большая база приходит строкой цифр; заодно выравниваем шкалу разных волн разметки по эталону
  for (const x of cat) if (typeof x.f === 'string') { const s = x.f, l = LEVEL[x.w], f = new Array(s.length); for (let i = 0; i < f.length; i++) { const q = s.charCodeAt(i) - 48 - (l?.[i] || 0); f[i] = q < 0 ? 0 : q > 9 ? 9 : q; } x.f = f; }
  for (const x of cat) if (x.f.length < 16) x.f = [...x.f, x.fg ?? 9 * mu[15]]; // герой в центре (0 — толпа, 9 — один герой или пара); не размечено — середина, на прогноз не влияет
  const byId = new Map(cat.map(x => [x.id, x]));
  for (const x of cat) { const f = x.f, v = new Array(16); for (let i = 0; i < 16; i++) v[i] = f[i] / 9 - mu[i]; x.v = v; x.nb = x.sim?.length ? new Set([x.id, ...x.sim]) : ALONE; }
  for (const x of cat) for (const s of x.sim || []) { const y = byId.get(s); if (!y) continue; if (y.nb === ALONE) y.nb = new Set([y.id]); y.nb.add(x.id); }
  return byId;
}
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const cosNb = (a, b) => { if (a.nb.size < 2 || b.nb.size < 2) return a === b ? 1 : 0; let c = 0; const [s, l] = a.nb.size < b.nb.size ? [a.nb, b.nb] : [b.nb, a.nb]; for (const i of s) if (l.has(i)) c++; return c / Math.sqrt(a.nb.size * b.nb.size); };
const near = (a, b, h) => { let d = 0; for (let i = 0; i < 16; i++) d += (a.v[i] - b.v[i]) ** 2; return Math.exp(-d / 15 / (2 * h.len * h.len) * 2); };
// «полка»: аниме, корейское, остальные сериалы, остальные фильмы — вкус внутри полки связан сильнее
// Четыре раздела: аниме, мультфильмы, фильмы, сериалы. Мультсериалы и полнометражки — вместе, в мультфильмах
export const kind = x => x.k === 'anime' ? 'anime' : x.toon ? 'toon' : x.film ? 'film' : 'series';
export const kindName = x => ({ anime: x.film ? 'аниме-фильм' : 'аниме', toon: x.film ? 'мультфильм' : 'мультсериал', film: 'фильм', series: x.kor ? 'дорама' : 'сериал' })[kind(x)];
const shelf = x => x.k === 'anime' ? 1 : x.kor ? 2 : x.toon ? 5 : x.film ? 3 : 4;
// вкус на рисованное (аниме, мульты) и на живое кино частично общий, частично свой: own — доля своего
export const med = x => x.k === 'anime' || x.toon ? 0 : 1;
const gcos = (a, b) => { if (!a?.length || !b?.length) return 0; let c = 0; for (const g of a) if (b.includes(g)) c++; return c / Math.sqrt(a.length * b.length); };
const same = (a, b) => a === undefined || b === undefined ? .5 : a === b ? 1 : 0; // без указания — среднее по обоим
const kTT = (a, b, h) => (h.lin + h.own * same(med(a), med(b))) * dot(a.v, b.v) + h.rbf * near(a, b, h) + h.sim * cosNb(a, b) + (shelf(a) === shelf(b) ? h.grp : 0) + (h.gen && med(a) === med(b) ? h.gen * gcos(a.g, b.g) : 0);
// атом: {x: тайтл} или {t: номер признака}
const kAtom = (p, q, h) => p.x ? (q.x ? kTT(p.x, q.x, h) : (h.lin + h.own * same(med(p.x), q.g)) * p.x.v[q.t]) : (q.x ? (h.lin + h.own * same(p.g, med(q.x))) * q.x.v[p.t] : p.t === q.t ? h.lin + h.own * same(p.g, q.g) : 0);
const kObs = (a, b, h) => { let s = 0; for (const [c, p] of a.at) for (const [d, q] of b.at) s += c * d * kAtom(p, q, h); return s; };

function chol(A) {
  const n = A.length, L = A.map(r => new Float64Array(n));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
    L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / L[j][j];
  }
  return L;
}
const fwd = (L, b) => { const n = b.length, y = new Float64Array(n); for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i][k] * y[k]; y[i] = s / L[i][i]; } return y; };
const bwd = (L, y) => { const n = y.length, x = new Float64Array(n); for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i]; } return x; };
const Phi = z => { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2); const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };

// истории, из которых человек уже что-то оценил: остальные части для него не новые
// «Уже смотрел» без балла: на вкус не влияет, но больше не предлагаем — ни сам тайтл, ни его продолжения
// смотрит сейчас: отметка серии (now.js) жива, пока человек не сказал «больше не смотрю» или «уже смотрел»
export const watching = (p, id) => { const m = p?.meta?.['e:' + id]; return !!m && !m.off && !(p.skip?.[id]?.why === 'seen' && p.skip[id].at > m.at); };
export const watched = (p, id) => !!p.ratings[id] || p.skip?.[id]?.why === 'seen';
// Чего человек просил не предлагать вообще (экран «Вкус»). В каталоге остаётся: фильтр «Китай» или поиск по названию
const G = g => x => !!x.g?.includes(g);
export const BANS = [['no:cn', 'Китайское аниме', x => x.k === 'anime' && x.c === 'CN'], ['no:scary', 'Ужасы', G('Ужасы')], ['no:rom', 'Мелодрамы', G('Мелодрама')], ['no:war', 'Военное', G('Военное')], ['no:hero', 'Супергерои', G('Супергерои')], ['no:school', 'Школьное', G('Школа')], ['no:isekai', 'Исекай', G('Исекай')],
  ['no:kor', 'Корейское', x => !!x.kor], ['no:old', 'Старше 2000 года', x => x.y < 2000],
  ...[['film', 'Фильмы'], ['series', 'Сериалы'], ['anime', 'Аниме'], ['toon', 'Мультфильмы']].map(([k, t]) => ['no:' + k, t, x => kind(x) === k, k])]; // последние четыре — «не смотрю такое вообще»: в самом разделе они всё равно видны
export const banned = (x, profs, asked) => BANS.some(b => profs.some(p => p.meta?.[b[0]]) && b[2](x) && !(b[3] && asked?.has(b[3]))); // asked — раздел выбран явно
export const stories = (cat, profs) => { const s = new Set(); for (const x of cat) if (x.fam && profs.some(p => watched(p, x.id))) s.add(x.fam); return s; };
export function observations(prof, byId) {
  const obs = [];
  for (const [id, r] of Object.entries(prof.ratings || {})) {
    const x = byId.get(id); if (!x || !r.s) continue;
    obs.push({ kind: 'rate', id, y: r.s, x, at: [[1, { x }]], n: own(r) ? 1.8 : 1 });
    const mk = marks(r).map(([z, name]) => Object.entries(ALL.get(z + name)?.[0] || {})).filter(l => l.length), g = med(x);
    for (const l of mk) for (const [k, w] of l) obs.push({ kind: 'asp', y: 1.6 * w, at: [[1, { t: T[k], g }]], n: 4 * Math.max(1, mk.length / FEW) }); // отметил двадцать пунктов — каждый говорит меньше, чем один из двух
  }
  for (const p of Object.values(prof.pairs || {})) {
    if (p.none) { for (const v of [p.a, p.b]) { const x = !p.tr && byId.get(v); if (p.tr) obs.push({ kind: 'asp', y: -1.3, at: [[1, { t: v }]], n: 3 }); else if (x) obs.push({ kind: 'skip', y: -1, at: [[1, { x }]], n: 4 }); } continue; } // «ничего из этого»: оба не моё, а не «всё равно»
    if (p.tr) { if (p.win !== 0) obs.push({ kind: 'pair', y: 1.3 * p.win, at: [[1, { t: p.a }], [-1, { t: p.b }]], n: 3 }); continue; }
    const a = byId.get(p.a), b = byId.get(p.b); if (!a || !b) continue;
    if (p.win !== 0) obs.push({ kind: 'pair', y: 1.4 * p.win, at: [[1, { x: a }], [-1, { x: b }]], n: 2.2 });
  }
  for (const [id, k] of Object.entries(prof.skip || {})) { // «не то»: слабый, но всё-таки сигнал
    const x = byId.get(id); if (k.r === 'D') obs.push({ kind: 'asp', y: -1.3, at: [[1, { t: T.D }]], n: 5 }); else if (k.r === 'P') obs.push({ kind: 'asp', y: 1.3, at: [[1, { t: T.P }]], n: 5 }); else if (k.why === 'no' && x) obs.push({ kind: 'skip', y: -1.2, at: [[1, { x }]], n: 3 });
  }
  for (const [t, v] of Object.entries(prof.traits || {})) if (v !== null) obs.push({ kind: 'hand', y: v, at: [[1, { t: +t, g: 0 }]], n: .03 }, { kind: 'hand', y: v, at: [[1, { t: +t, g: 1 }]], n: .03 });
  // одинаковые отметки складываем в одну с меньшим шумом: ответ тот же, а считать в разы меньше
  const sum = new Map(), out = []; for (const o of obs) { if (o.kind !== 'asp') { out.push(o); continue; } const a = o.at[0][1], k = a.t + '|' + a.g, e = sum.get(k); if (e) { e.w += 1 / o.n; e.s += o.y / o.n; } else sum.set(k, { w: 1 / o.n, s: o.y / o.n, at: o.at }); }
  for (const e of sum.values()) out.push({ kind: 'asp', y: e.s / e.w, at: e.at, n: 1 / e.w }); return out;
}
function calib(prof) { // насколько прогнозы расходятся с реальными оценками
  const r = Object.values(prof.ratings || {}).filter(x => x.pred && x.s && x.pred.m);
  if (!r.length) return { n: 0, bias: 0, mae: null, extra: 0, hit: null };
  const e = r.map(x => x.s - x.pred.m), sum = e.reduce((a, b) => a + b, 0);
  return { n: r.length, bias: sum / (r.length + 6), mae: e.reduce((a, b) => a + Math.abs(b), 0) / r.length,
    extra: Math.max(0, (e.reduce((a, b) => a + b * b, 0) + 6) / (r.length + 6) - 1), hit: r.filter(x => (x.pred.p >= .5) === (x.s >= LIKE)).length };
}
// ядро линейно по своим весам, поэтому четыре слагаемых считаем один раз, а подбор весов идёт мгновенно
const ONE = { gen: 0, lin: 0, own: 0, rbf: 0, sim: 0, grp: 0, len: DEF.len };
function parts(obs) { if (!obs.parts) obs.parts = ['lin', 'rbf', 'sim', 'grp', 'own', 'gen'].map(k => { const h = { ...ONE, [k]: 1 }, M = obs.map(() => new Float64Array(obs.length)); for (let i = 0; i < obs.length; i++) for (let j = 0; j <= i; j++) M[i][j] = M[j][i] = kObs(obs[i], obs[j], h); return M; }); return obs.parts; }
const keyOf = o => o.at.map(([c, p]) => c + (p.x ? 'x' + p.x.id : 't' + p.t + '|' + p.g)).join();
function gram(obs, h, from) { // сходство наблюдений без шума. from — полный набор: у проверки «спрятал оценку» строки те же самые, берём их готовыми
  if (from) { const at = new Map(from.map((o, i) => [keyOf(o), i])), ix = obs.map(o => at.get(keyOf(o))); if (!ix.includes(undefined)) { const M = gram(from, h); return ix.map(i => Float64Array.from(ix, j => M[i][j])); } }
  if (obs.mix?.h === h) return obs.mix.M; const [A, B, C, G, O, N] = parts(obs), M = obs.map((_, i) => Float64Array.from(obs, (_, j) => h.lin * A[i][j] + h.own * O[i][j] + h.gen * N[i][j] + h.rbf * B[i][j] + h.sim * C[i][j] + h.grp * G[i][j])); obs.mix = { h, M }; return M;
}
function solve(obs, base, h, from) {
  const y = obs.map(o => o.kind === 'rate' ? o.y - base(o.x) : o.y), K = gram(obs, h, from).map(r => Float64Array.from(r)); obs.forEach((a, i) => { K[i][i] += h.noise * a.n * (a.kind === 'rate' ? h.rn : 1); });
  const L = chol(K), al = bwd(L, fwd(L, y)); return { y, L, al };
}
function loo(obs, base, h) { // проверка «спрятал оценку → угадай»
  const { y, L, al } = solve(obs, base, h), n = obs.length, out = [];
  for (let i = 0; i < n; i++) if (obs[i].kind === 'rate') {
    const e = new Float64Array(n); e[i] = 1; const c = fwd(L, e); let kii = 0; for (const v of c) kii += v * v;
    out.push({ id: obs[i].id, y: obs[i].y, m: base(obs[i].x) + y[i] - al[i] / kii, s2: 1 / kii });
  }
  return out;
}

// Поправка на общий рейтинг: у аниме он точнее; у фильмов и сериалов весит меньше, но явно слабое (ниже 7) опускаем сильнее. Нет рейтинга — у редких тайтлов осторожная семёрка.
// Фильмы: mv — средняя 200 тысяч зрителей MovieLens (0 — средний фильм, 1 — на балл лучше). Нет её — прикидываем по рейтингу
const rated = x => { if (x.film && x.k !== 'anime') return x.mv ?? Math.max(-2.2, Math.min(1, .512 * (x.sc || 6.5) - 3.85)); const s = x.sc || (x.w ? 7 : 8); return x.k === 'anime' ? Math.max(-2.2, Math.min(1.1, s - 8)) : .3 * Math.min(1.1, Math.max(7, s) - 8) + .6 * Math.max(-2.5, Math.min(0, s - 7)); };
// Сходство отмеченного тайтла со всей базой — столбец чисел. Он зависит только от базы, поэтому живёт между пересчётами: поставил ещё одну оценку — считается один новый столбец, а не всё заново.
// Признаки лежат в одном плоском массиве, жанры сравниваются битами. Ответ тот же, что у kTT, с точностью до миллионных
const pop = v => { v -= v >> 1 & 0x55555555; v = (v & 0x33333333) + (v >> 2 & 0x33333333); return (v + (v >> 4) & 0x0f0f0f0f) * 0x01010101 >> 24; };
let deck; // раскладка текущей базы
function lay(cat) {
  if (deck?.cat === cat && deck.n === cat.length) return deck; const n = cat.length, V = new Float64Array(n * 16), num = new Map(), A = new Int32Array(n), B = new Int32Array(n), I = new Float64Array(n), M = new Uint8Array(n), F = new Uint8Array(n), kin = [];
  for (let i = 0, o = 0; i < n; i++, o += 16) { const x = cat[i], v = x.v; for (let t = 0; t < 16; t++) V[o + t] = v[t]; M[i] = med(x); F[i] = shelf(x); if (x.nb.size > 1) kin.push(i);
    if (x.g?.length) { I[i] = 1 / Math.sqrt(x.g.length); for (const g of x.g) { let k = num.get(g); if (k === undefined) num.set(g, k = num.size); if (k < 31) A[i] |= 1 << k; else if (k < 62) B[i] |= 1 << k - 31; } } }
  return deck = { cat, n, V, A, B, I, M, F, kin, few: num.size <= 62, num, at: new Map(cat.map((x, i) => [x, i])), col: new Map(), h: null }; // жанров вдруг стало больше шестидесяти двух — сравниваем их по-старому, списками
}
function column(D, y, h) {
  if (D.h !== h.len + '|' + h.rbf + '|' + h.gen + '|' + h.sim + '|' + h.grp) { D.h = h.len + '|' + h.rbf + '|' + h.gen + '|' + h.sim + '|' + h.grp; D.col.clear(); }
  let K = D.col.get(y); if (K) { D.col.delete(y); D.col.set(y, K); return K; } const { n, V, A, B, I, M, F } = D; K = new Float32Array(n); const v = Float64Array.from(y.v), c = 1 / 15 / (h.len * h.len), m = med(y), f = shelf(y), l = y.g?.length ? h.gen / Math.sqrt(y.g.length) : 0; let a = 0, b = 0;
  for (const g of y.g || []) { const k = D.num.get(g); if (k < 31) a |= 1 << k; else if (k < 62) b |= 1 << k - 31; }
  for (let i = 0, o = 0; i < n; i++, o += 16) {
    let d = 0; for (let t = 0; t < 16; t++) { const e = V[o + t] - v[t]; d += e * e; } let s = h.rbf * Math.exp(-d * c); if (F[i] === f) s += h.grp;
    if (l && M[i] === m) { if (D.few) { const p = pop(a & A[i]) + pop(b & B[i]); if (p) s += l * p * I[i]; } else s += h.gen * gcos(D.cat[i].g, y.g); } K[i] = s; }
  if (y.nb.size > 1) { for (const i of D.kin) { const q = cosNb(D.cat[i], y); if (q) K[i] += h.sim * q; } } else { const i = D.at.get(y); if (i !== undefined) K[i] += h.sim; }
  D.col.set(y, K); if (D.col.size > MOST) D.col.delete(D.col.keys().next().value); return K;
}
const MOST = 420; // столько столбцов держим: на базе в 48 тысяч это до 80 МБ, обычному профилю хватает 160
export function train(prof, byId) {
  const obs = observations(prof, byId), rate = obs.filter(o => o.kind === 'rate'), cal = calib(prof);
  const mean = (7.1 * 10 + rate.reduce((a, o) => a + o.y, 0)) / (10 + rate.length);
  const tilt = tilts(prof), mk = q => x => mean + cal.bias + q * rated(x) + tilt(x);
  const h = { ...DEF };
  const base = mk(h.q);
  const S = obs.length ? solve(obs, base, h) : null;
  // проценты сверяем с жизнью: прячем каждую оценку, смотрим, сбылось ли, и сжимаем излишнюю уверенность
  const raw = (mu, v) => Phi((mu - LIKE) / Math.sqrt(v + h.noise + cal.extra)), lg = p => Math.log(p / (1 - p)), cl = p => Math.max(.02, Math.min(.98, p));
  let A = 0, B = .75;
  if (rate.length >= 8) {
    const pts = loo(obs, base, h).map(o => [lg(cl(Phi((o.m - LIKE) / Math.sqrt(o.s2 + cal.extra)))), o.y >= LIKE ? 1 : 0]);
    for (let it = 0; it < 200; it++) { let ga = -A / .16, gb = -(B - .75) / .06; for (const [z, t] of pts) { const e = t - 1 / (1 + Math.exp(-A - B * z)); ga += e; gb += e * z; } A += .02 * ga; B = Math.max(.25, B + .01 * gb); }
  }
  // Новичок отмечает любимое и известное, и по таким отметкам кажется, что зайдёт почти всё. Проверка на 400 выдуманных зрителях MovieLens: обещали 87%, заходило 70%. Поэтому, пока оценок мало, проценты скромнее; порядок не меняется
  const fire = rate.length ? rate.filter(o => o.y >= 9.5).length / rate.length : 0; A -= Math.min(1, rate.length / 8) * (.75 + .6 * fire * fire) * Math.max(0, Math.min(1, (60 - rate.length) / 40));
  const m = { obs, h, base, mean, cal, n: rate.length, A, B, tilts: tilt.list };
  m.sig = JSON.stringify([mean, cal, A, B, tilt.list, Object.entries(prof.ratings || {}).map(([i, r]) => [i, r.s, marks(r)]), obs.map(o => [o.kind, o.y, o.n, o.at.map(([c, a]) => [c, a.x?.id ?? a.t, a.g])])]); // у двух одинаковых подписей и прогнозы одинаковые
  const memo = new Map(); m.predict = x => { let r = memo.get(x); if (!r) memo.set(x, r = guess(x)); return r; };
  const guess = x => {
    let mu = base(x), v = kTT(x, x, h) + (x.lo ? .55 * x.lo : 0); if (!S) return fin(mu, v);
    const me = { at: [[1, { x }]] }, k = Float64Array.from(obs, o => kObs(o, me, h));
    for (let i = 0; i < k.length; i++) mu += k[i] * S.al[i];
    const c = fwd(S.L, k); for (const q of c) v -= q * q;
    return fin(mu, Math.max(v, .02));
  };
  const fin = (mu, v) => ({ m: Math.max(1, Math.min(10, mu)), sd: Math.sqrt(v), p: Math.max(.04, Math.min(.95, 1 / (1 + Math.exp(-A - B * lg(cl(raw(mu, v))))))) });
  // Большая база: среднее считаем для всех, а точный разброс (это дорого) — для верхушки; остальным берём типичный
  const big = cat => S && obs.length >= 60 && cat.length >= 2000 && !(memo.size > cat.length - 500);
  const seen = [...new Set(obs.flatMap(o => o.at.map(a => a[1].x).filter(Boolean)))];
  // то же, что warm, но порциями: страница не замирает. cat — вся база, one — пауза между порциями
  m.heat = async (cat, pause) => { if (!big(cat)) return; const D = lay(cat); let t = performance.now(); for (const y of seen) { column(D, y, h); if (performance.now() - t > 12) { await pause(); t = performance.now(); } } };
  m.warm = cat => {
    if (!big(cat)) return; const D = lay(cat), n = D.n, w = [new Float64Array(16), new Float64Array(16)], sum = new Map(); obs.forEach((o, i) => { for (const [c, a] of o.at) { const q = c * S.al[i]; if (a.x) sum.set(a.x, (sum.get(a.x) || 0) + q); for (const g of [0, 1]) { const z = q * (h.lin + h.own * same(a.x ? med(a.x) : a.g, g)); if (a.x) for (let t = 0; t < 16; t++) w[g][t] += z * a.x.v[t]; else w[g][a.t] += z; } } });
    const mu = new Float64Array(n); for (let i = 0, o = 0; i < n; i++, o += 16) { const u = w[D.M[i]]; let s = 0; for (let t = 0; t < 16; t++) s += D.V[o + t] * u[t]; mu[i] = base(cat[i]) + s; }
    for (const [y, q] of sum) { const K = column(D, y, h); for (let i = 0; i < n; i++) mu[i] += q * K[i]; }
    const todo = []; for (let i = 0; i < n; i++) if (!memo.has(cat[i])) todo.push(i);
    const ord = Array.from(Uint32Array.from(todo).sort((a, b) => mu[b] - mu[a] || a - b)), top = Math.min(700, Math.round(4e7 / obs.length ** 2) + 150), rest = ord.slice(top), vs = [];
    for (let i = 0; i < 40 && rest.length; i++) { const x = cat[rest[Math.floor(i * rest.length / 40)]]; vs.push(guess(x).sd ** 2 - (x.lo || 0) * .55); } const v = Math.max(.05, vs.reduce((a, b) => a + b, 0) / (vs.length || 1));
    for (const i of ord.slice(0, top)) m.predict(cat[i]); for (const i of rest) memo.set(cat[i], fin(mu[i], v + (cat[i].lo || 0) * .55));
  };
  m.weight = (t, g) => { if (!S) return { w: 0, sd: Math.sqrt(h.lin + h.own) }; const me = { at: [[1, { t, g }]] }, k = Float64Array.from(obs, o => kObs(o, me, h)); let w = 0; k.forEach((q, i) => w += q * S.al[i]); let v = h.lin + h.own * (g === undefined ? .5 : 1); for (const q of fwd(S.L, k)) v -= q * q; return { w, sd: Math.sqrt(Math.max(v, 0)) }; };
  m.weights = TRAITS.map((_, t) => m.weight(t)); m.sides = [0, 1].map(g => TRAITS.map((_, t) => m.weight(t, g).w));
  m.diffVar = (a, b) => { const me = { at: [[1, a], [-1, b]] }; let v = kObs(me, me, h); if (S) for (const q of fwd(S.L, Float64Array.from(obs, o => kObs(o, me, h)))) v -= q * q; return Math.max(v, 0); };
  // честная проверка: прячем оценку вместе с отметками «что зацепило» у того же тайтла, иначе они подсказывают ответ
  let honest; m.loo = () => honest ||= rate.map(o => { const q = { ...prof, ratings: { ...prof.ratings } }; delete q.ratings[o.id]; const ob = observations(q, byId), z = solve(ob, base, h, obs), k = ob.map(v => kObs(v, o, h)); return { id: o.id, y: o.y, m: Math.max(1, Math.min(10, base(o.x) + k.reduce((n, c, i) => n + c * z.al[i], 0))) }; });
  // какие оценённые тайтлы ближе всего к этому и куда они тянут
  m.because = x => rate.map(o => ({ id: o.id, y: o.y, k: .5 * near(x, o.x, h) + .8 * cosNb(x, o.x) + (x.k === o.x.k ? .06 : 0) + (x.kor && o.x.kor ? .15 : 0) })).sort((a, b) => b.k - a.k);
  return m;
}
export const total = x => x.film ? x.min : (x.all || x.ep || 12) * x.min;
export const firstLen = x => x.film ? x.min : (x.ep || 12) * x.min;
