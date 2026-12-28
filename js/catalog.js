// Каталог: сортировка в несколько ступеней и фильтры, которые сочетаются как угодно. Чистые функции, без страницы.
import { T, total, kind, mark } from './engine.js';
// Когда цепляет: go — номер серии, 0 — неспешный до конца, нет поля — не размечено. Разметка: tools/РАСКАЧКА.md
export const slow = x => x.go === 0 || x.go >= 4;
const to = n => `${n === 2 ? 'ко' : 'к'} ${n}-й серии`;
export const start = x => { // [коротко для подписи, фраза для карточки]; gq — знаем только в общих чертах
  const g = x.go, q = x.gq ? 'примерно ' : ''; if (g === undefined) return null;
  if (g === 0) return ['неспешный до конца', 'Неспешный до конца']; if (g === 1) return ['цепляет сразу', x.gq ? 'Похоже, цепляет с первой серии' : 'Цепляет с первой серии'];
  return g < 4 ? ['цепляет ' + to(g), `Цепляет ${q}${to(g)}`] : [`раскачка ${q}до ${g}-й серии`, `Раскачивается ${q}до ${g}-й серии`];
};
// кто держит экран: fg — 0 толпа … 9 один герой или пара, нет поля — не размечено. Разметка: tools/ФИГУРА.md
export const lead = x => x.fg === undefined ? '' : x.fg >= 8 ? 'Всё держится на одном герое или паре' : x.fg >= 6 ? 'Есть явный главный герой, рядом команда' : x.fg >= 4 ? 'Главный герой делит экран с другими' : x.fg >= 1 ? 'Героев много, одного главного нет' : 'Отдельные истории без общего героя';
const has = (x, ...g) => (x.g || []).some(a => g.includes(a));
// Внутри группы any выбранные складываются («Корея или Япония»), внутри all сужают («комедия и детектив»). Минус исключает.
export const GROUPS = [
  { id: 'type', t: 'Что', o: [['film', 'Фильмы', x => kind(x) === 'film'], ['anime', 'Аниме', x => kind(x) === 'anime'], ['series', 'Сериалы', x => kind(x) === 'series'], ['toon', 'Мультфильмы', x => kind(x) === 'toon']] },
  { id: 'mine', t: 'Что показывать', o: [['new', 'Не видел', (x, c) => !c.seen(x) && !c.told(x)], ['more', 'Продолжения виденного', (x, c) => !c.seen(x) && c.told(x)], ['seen', 'Уже видел', (x, c) => c.seen(x)], ['watch', 'Смотрю сейчас', (x, c) => c.watch(x)], ['skip', 'Отложил', (x, c) => c.skip(x)]] },
  { id: 'year', t: 'Когда вышло', o: [['now', 'Последние 2 года', (x, c) => x.y >= c.now - 1], ['20', 'с 2020', x => x.y >= 2020], ['10', '2010-е', x => x.y >= 2010 && x.y < 2020], ['00', '2000-е', x => x.y >= 2000 && x.y < 2010], ['old', 'Старше', x => x.y && x.y < 2000]] },
  { id: 'len', t: 'Сколько времени', o: [['m100', 'До 1 ч 40 мин', x => x.film && x.min <= 100], ['m130', 'До 2 ч 10 мин', x => x.film && x.min <= 130], ['m150', 'Дольше 2,5 часов', x => x.film && x.min > 150], ['eve', 'На один вечер', x => total(x) <= 185], ['s13', 'До 13 серий', x => !x.film && x.ep && x.ep <= 13 && (x.all || x.ep) <= 26], ['s50', 'До 50 серий', x => !x.film && (x.all || x.ep) > 13 && (x.all || x.ep) <= 50], ['long', 'Надолго', x => !x.film && (x.all || x.ep) > 50], ['done', 'Закончено', x => !x.on], ['solo', 'Только начало истории', x => !x.pre && !x.rec]] , all: ['done', 'solo'] },
  { id: 'go', t: 'Когда цепляет', o: [['one', 'С первой серии', x => x.go === 1], ['two', 'За 2–3 серии', x => x.go === 2 || x.go === 3], ['slow', 'Раскачивается', x => x.go >= 4], ['even', 'Неспешный до конца', x => x.go === 0]] },
  { id: 'who', t: 'Кто в центре', o: [['one', 'Один герой или пара', x => x.fg >= 8], ['team', 'Герой и команда', x => x.fg === 6 || x.fg === 7], ['many', 'Много героев', x => x.fg >= 1 && x.fg <= 5], ['sets', 'Отдельные истории', x => x.fg === 0]] },
  { id: 'from', t: 'Откуда', o: [['KR', 'Корея'], ['JP', 'Япония'], ['US', 'США'], ['RU', 'Россия и СССР'], ['GB', 'Британия'], ['CN', 'Китай'], ['EU', 'Европа'], ['XX', 'Остальное']].map(([c, t]) => [c, t, x => (x.c || 'XX') === c]) },
  { id: 'fame', t: 'Известность', o: [['hit', 'Известное', x => (x.pop ?? 0) >= 70], ['rare', 'Мало кто видел', x => (x.pop ?? 100) < 45]] },
  { id: 'dub', t: 'Озвучка', o: [['ok', 'Подтверждена', x => x.dub === 'native' || x.dub === 'yes'], ['may', 'Скорее всего', x => x.dub === 'likely'], ['ask', 'Надо проверить', x => x.dub === 'maybe' || x.dub === 'no']] },
  { id: 'genre', t: 'Жанр', every: true, o: ['Комедия', 'Драма', 'Боевик', 'Триллер', 'Детектив', 'Криминал', 'Фантастика', 'Фэнтези', 'Приключения', 'Ужасы', 'Мелодрама', 'История', 'Военное', 'Спорт', 'Медицина', 'Школа', 'Музыка', 'Семейное', 'Супергерои', 'Исекай', 'Повседневность'].map(g => [g, g, x => has(x, g)]) },
  { id: 'feel', t: 'По ощущению', every: true, o: [['H', 'Смешно'], ['A', 'Много экшена'], ['P', 'Бодрый темп'], ['K', 'Цепляет сразу'], ['M', 'Интрига'], ['O', 'Сильный герой'], ['W', 'Большой мир'], ['E', 'За душу'], ['Z', 'Уютно'], ['R', 'Любовь'], ['S', 'Красиво снято'], ['X', 'Необычно'], ['D', 'Мрачно'], ['G', 'Жестоко'], ['F', 'Страшно']].map(([k, t]) => [k, t, x => x.f[T[k]] >= ({ S: 7, X: 5 }[k] || 6), x => x.f[T[k]] <= (k === 'S' ? 4 : 3)]) }
];
// [ключ, название, значение, куда по умолчанию (-1 — сначала большее), подпись на плитке]
const n1 = v => v.toFixed(1).replace('.', ',');
export const SORTS = [
  ['p', 'Шанс, что зайдёт', (x, c) => c.p(x), -1], ['sc', 'Рейтинг зрителей', x => x.sc || null, -1, x => x.sc ? '★ ' + n1(x.sc) : 'без рейтинга'], ['y', 'Год', x => x.y || null, -1], ['pop', 'Известность', x => x.pop ?? null, -1],
  ['len', 'Длина целиком', x => total(x), 1], ['ep', 'Серий в сезоне', x => x.film ? null : x.ep || null, 1], ['go', 'Когда цепляет', x => x.go === 0 ? 999 : x.go ?? null, 1, x => start(x)?.[0] || 'начало не размечено'], ['new', 'Непохоже на виденное', (x, c) => c.sd(x), -1], ['mine', 'Моя оценка', (x, c) => c.mine(x), -1, (x, c) => c.mine(x) ? 'моя ' + mark(c.mine(x)) : 'без моей оценки'], ['t', 'Название', x => x.t, 1],
  ...[['H', 'Юмор'], ['A', 'Экшн'], ['M', 'Интрига'], ['E', 'Эмоции'], ['R', 'Романтика'], ['O', 'Сильный герой'], ['W', 'Большой мир'], ['Z', 'Уют'], ['D', 'Мрачность'], ['S', 'Красота']].map(([k, t]) => ['f' + k, t, x => x.f[T[k]], -1, x => `${t.toLowerCase()} ${Math.round(x.f[T[k]])} из 9`]),
  ['fg', 'Герой в центре', x => x.fg ?? null, -1, x => x.fg === undefined ? 'герои не размечены' : `герой в центре ${x.fg} из 9`]];
// Сортировка словами: «Сначала …». [название, ключ, направление]
export const WAYS = [['то, что мне зайдёт', 'p', -1], ['с высоким рейтингом', 'sc', -1], ['новые', 'y', -1], ['старые', 'y', 1], ['известные', 'pop', -1], ['малоизвестные', 'pop', 1], ['короткие', 'len', 1], ['длинные', 'len', -1], ['где сразу цепляет', 'go', 1], ['непохожее на виденное', 'new', -1], ['мои любимые', 'mine', -1], ['по алфавиту', 't', 1]];
export const MOODWAYS = [['смешные', 'fH', -1], ['где много экшена', 'fA', -1], ['с интригой', 'fM', -1], ['трогательные', 'fE', -1], ['романтичные', 'fR', -1], ['с сильным героем', 'fO', -1], ['с большим миром', 'fW', -1], ['уютные', 'fZ', -1], ['мрачные', 'fD', -1], ['красивые', 'fS', -1], ['про одного героя', 'fg', -1]];
export const wayName = ([k, d]) => [...WAYS, ...MOODWAYS].find(w => w[1] === k && w[2] === d)?.[0] || S.get(k)[1].toLowerCase();
// Фильтр в два слоя: сначала четыре простых вопроса, остальное за кнопкой. minus — «чего не надо»
const refs = (g, ...only) => GROUPS.find(q => q.id === g).o.filter(o => !only.length || only.includes(o[0])).map(o => [g, o]);
export const PANEL = [{ t: 'Жанр', r: refs('genre') }, { t: 'Сколько времени', r: refs('len', 'm100', 'm130', 'm150', 'eve', 's13', 's50', 'long', 'done') }, { t: 'Когда вышло', r: refs('year') }, { t: 'Откуда', r: refs('from') },
  { t: 'По ощущению', r: refs('feel'), fine: 1 }, { t: 'Когда цепляет', r: refs('go'), fine: 1 }, { t: 'Кто в центре', r: refs('who'), fine: 1 }, { t: 'Известность', r: refs('fame'), fine: 1 }, { t: 'Озвучка', r: refs('dub'), fine: 1 },
  { t: 'Что показывать', r: [...refs('mine'), ...refs('len', 'solo')], fine: 1 }, { t: 'Чего не надо', r: [...refs('genre', 'Ужасы', 'Мелодрама', 'Драма', 'Исекай', 'Школа', 'Супергерои', 'Военное', 'Семейное'), ...refs('feel', 'R', 'D', 'G'), ...refs('go', 'slow', 'even')], fine: 1, minus: 1 }];
const FILMS = new Set(['m100', 'm130', 'm150']), mem = new WeakMap();
// Показываем только то, что в этом разделе что-то меняет: у фильмов нет «до 13 серий», у аниме нет «США»
export function useful(cat, type, c) {
  if (!mem.has(cat)) mem.set(cat, new Map()); const m = mem.get(cat); if (m.has(type)) return m.get(type);
  const L = type ? cat.filter(x => kind(x) === type) : cat, ok = new Set();
  for (const g of GROUPS) for (const o of g.o) { if (g.id === 'mine') { ok.add(g.id + '|' + o[0]); continue; } if (g.id === 'len' && FILMS.has(o[0]) && type !== 'film' && type !== 'toon') continue; if (o[0] === 'eve' && type === 'film') continue; const n = L.reduce((a, x) => a + !!o[2](x, c), 0); if (n >= Math.max(4, L.length * .004) && n <= L.length * .97) ok.add(g.id + '|' + o[0]); }
  m.set(type, ok); return ok;
}
const S = new Map(SORTS.map(s => [s[0], s])), col = new Intl.Collator('ru');
import { byName } from './name.js';
export function pass(x, on, c, skip) {
  for (const g of GROUPS) {
    const sel = on[g.id]; if (!sel || g.id === skip) continue; let any = false, hit = false;
    for (const [k, , yes, no] of g.o) { const v = sel[k]; if (!v) continue; const every = g.every || g.all?.includes(k); if (v < 0) { if (no ? !no(x, c) : yes(x, c)) return false; } else if (every) { if (!yes(x, c)) return false; } else { any = true; hit ||= yes(x, c); } }
    if (any && !hit) return false;
  }
  return true;
}
// Первая ступень «шанс» делится на полосы по 5%, иначе вторая ступень никогда бы не сработала
export function query(cat, st, c) {
  if (st.q.trim()) { const L = byName(cat, st.q), t = Object.entries(st.on.type || {}).filter(e => e[1] > 0).map(e => e[0]); return t.length ? [...L.filter(x => t.includes(kind(x))), ...L.filter(x => !t.includes(kind(x)))] : L; } // ищут по названию — показываем всё, что нашлось, и просмотренное тоже
  const ask = Object.values(st.on.from || {}).some(v => v > 0) || st.on.mine?.seen, L = cat.filter(x => (ask || !c.ban?.(x)) && pass(x, st.on, c));
  const keys = st.sort.map(([k, d], i) => { const f = S.get(k)[2], last = i === st.sort.length - 1; return [last ? f : k === 'p' ? (x, c) => Math.round(f(x, c) * 20) : k === 'sc' ? (x, c) => { const v = f(x, c); return v === null ? v : Math.round(v * 2); } : k === 'pop' || k === 'new' ? (x, c) => { const v = f(x, c); return v === null ? v : Math.round(v * (k === 'new' ? 5 : .1)); } : k === 'len' ? x => Math.round(Math.log2(total(x) + 1) * 2) : f, d]; });
  const rows = L.map(x => [x, keys.map(k => k[0](x, c)), c.p(x)]);
  rows.sort((a, b) => { for (let i = 0; i < keys.length; i++) { const u = a[1][i], v = b[1][i]; if (u === v) continue; if (u === null || u === undefined) return 1; if (v === null || v === undefined) return -1; return (typeof u === 'string' ? col.compare(u, v) : u - v) * keys[i][1]; } return b[2] - a[2]; });
  return rows.map(r => r[0]);
}
export const label = (st, x, c) => { for (const [k] of st.sort) { const s = S.get(k); if (s[4]) return s[4](x, c); } return ''; };
export const count = on => Object.values(on).reduce((n, g) => n + Object.values(g).filter(Boolean).length, 0);
