// Подбор: контекст вечера + прогноз вкуса → три варианта, причины, риски и вопросы для уточнения
import { stories, spoken, med, TRAITS, T, total, firstLen, kind, banned, watching, mark } from './engine.js';
import { slow, mute } from './catalog.js';
import { eq, byName } from './name.js';
import { words as changes, better, apart, name as wantName } from './but.js';

export const MOODS = [['Лёгкое', { H: 1, D: -1 }], ['Поржать', { H: 1.6 }], ['Экшн', { A: 1, P: 1 }], ['С первой серии', { K: 1 }], ['Умное', { M: 1 }], ['Имба-герой', { O: 1 }],
  ['Эпичное', { W: 1, S: 1 }], ['Душевное', { E: 1 }], ['Уютное', { Z: 1, D: -1 }], ['Мрачное', { D: 1 }], ['Жуткое', { F: 1 }], ['Романтика', { R: 1 }]];
export const TIMES = [['any', 'Неважно'], ['evening', 'Один вечер'], ['few', 'До 13 серий'], ['long', 'Надолго']];
const WORDS = [[/л[её]гк|ненапряж|расслаб/, { H: 1, D: -1 }], [/смеш|смея|поржа|ржа|юмор|комед|угар|весел|шутк|шутл/, { H: 1 }], [/экш|боев|драк|махач|\bбои|\bбоя/, { A: 1 }], [/умн|интриг|детектив|загад|головолом|расслед|триллер/, { M: 1 }],
  [/страш|жутк|хоррор|ужас/, { F: 1 }], [/мрачн|тяж[её]л|депресс/, { D: 1 }], [/душевн|трогат|поплак|слез|эмоци|драм/, { E: 1 }], [/уют|т[её]пл|спокойн|добр/, { Z: 1 }], [/романт|любов|любв/, { R: 1 }],
  [/сильн\S* (главн\S* )?(геро|гг|персонаж|перс)|имб|непобедим|перекач|прокач/, { O: 1 }], [/фэнтези|фентези|приключ|эпич|масштаб|другой мир|исекай/, { W: 1 }], [/красив|картин|визуал|анимаци|рисовк|постанов/, { S: 1 }],
  [/быстр|динамич|бодр|темп/, { P: 1 }], [/медлен|затян|нудн|скучн/, { P: -1 }], [/странн|необычн|сюр/, { X: 1 }], [/цепля|зацеп|затяг|с первой серии|сразу/, { K: 1 }], [/кров|жесток|ж[её]стк|мяс/, { G: 1 }]];
const GENRE = [[/супер-?геро|марвел|комикс/, 'Супергерои'], [/спорт|баскетбол|футбол|волейбол|бокс/, 'Спорт'], [/медиц|врач|больниц|доктор/, 'Медицина'], [/школ|старшеклас/, 'Школа'], [/музык|групп[аыу]|айдол/, 'Музыка'], [/войн|воен/, 'Военное'], [/историческ/, 'История'], [/фантаст|космос|космич/, 'Фантастика'], [/кримин|мафи|бандит|гангстер/, 'Криминал'], [/исекай/, 'Исекай']];
const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();

export function findTitle(q, cat, strict) {
  const w = norm(q).split(' ').filter(Boolean); let best = null;
  for (const x of cat) for (const name of [x.t, x.o]) { const n = norm(name || '').split(' ').filter(Boolean); if (!n.length) continue;
    let k = 0, len = 0; while (k < w.length && k < n.length && eq(w[k], n[k])) { len += w[k].length; k++; }
    if (!k || len < 3 || (k === 1 && n.length > 1 && w[0].length < 5)) continue;
    if (strict && k < w.length) continue; // при равном совпадении ниже выигрывает тот, что известнее
    const v = k * 10 - (n.length - k) + (k === n.length ? 6 : 0) + (x.pop ?? 50) / 34; if (!best || v > best.v) best = { v, x }; }
  return best ? best.x : byName(cat, q, { top: 1 })[0] || null;
}
export function parse(text, cat) {
  const c = { need: {}, types: new Set(), kor: false, like: null, but: [], epMax: 0, minMax: 0, time: '', got: [] };
  let s = ' ' + text.toLowerCase() + ' ';
  const [wants, less] = changes(s); // «как Интерстеллар, но веселее»
  const lk = (wants.length ? less.replace(/\s+(но|только|и)\s+(?=[,.]|\s|$)/g, ' , ') : s).match(/(?:похож\S*\s+на|в духе|вроде|типа|как)\s+[«"]?([^,.»"]{3,40})/);
  if (lk) { c.like = findTitle(lk[1], cat); if (c.like) { c.but = wants; c.got.push('похоже на «' + c.like.t + '»' + (wants.length ? ', но ' + wants.map(wantName).join(' и ') : '')); s = (wants.length ? less : s).replace(lk[0], ' ').replace(lk[1], ' '); } }
  if (/аним[еэ]/.test(s)) c.types.add('anime'); if (/мульт|мультик/.test(s)) c.types.add('toon'); if (/(?<!мульт)сериал|дорам/.test(s)) c.types.add('series');
  if (/(?<!мульт)фильм|кино|полнометр/.test(s)) { if (c.types.has('anime') || c.types.has('toon')) c.full = true; else c.types.add('film'); }
  if (/мультсериал/.test(s)) c.ser = true;
  c.genres = GENRE.filter(g => g[0].test(s)).map(g => g[1]); c.got.push(...c.genres.map(g => g.toLowerCase()));
  if (/коре[йя]|дорам/.test(s)) { c.kor = true; c.got.push('корейское'); }
  const e = s.match(/(\d{1,3})\s*сери|сери[йяи]\s*(?:на|до|по|в)?\s*(\d{1,3})/); if (e) { c.epMax = Math.round((+(e[1] || e[2])) * 1.15 + .5); c.got.push('до ' + (e[1] || e[2]) + ' серий'); }
  const h = s.match(/(\d(?:[.,]\d)?|полтора|пару?|два|три)\s*час/); if (h) { c.minMax = 60 * ({ полтора: 1.5, пара: 2, пару: 2, пар: 2, два: 2, три: 3 }[h[1]] || +h[1].replace(',', '.')) + 15; c.got.push('до ' + Math.round(c.minMax - 15) + ' мин'); }
  if (/на вечер|один вечер|вечерок/.test(s) && !c.minMax) c.time = 'evening'; else if (/коротк|недолг/.test(s) && !e) c.time = 'few'; else if (/длинн|надолго|залипнуть/.test(s)) c.time = 'long';
  for (const [re, tr] of WORDS) { const m = s.match(re); if (!m) continue; const before = s.slice(Math.max(0, m.index - 16), m.index), neg = /(^|\s)(не|без|меньше|никак\S*|мало|минимум)\s+([^\s,.;]+\s+)?$/.test(before);
    for (const [k, v] of Object.entries(tr)) { if (neg && Object.keys(tr).length > 1 && v < 0) continue; const val = neg ? -v : v; if (!(k in c.need) || neg) c.need[k] = val; } }
  for (const [k, v] of Object.entries(c.need)) c.got.push((v > 0 ? '' : 'без: ') + TRAITS[T[k]]);
  return c;
}
const clamp = v => Math.max(0, Math.min(1, v));
export function fit(x, need) {
  const e = Object.entries(need); if (!e.length) return 1;
  const v = e.map(([k, w]) => { const f = x.f[T[k]] / 9; return w > 0 ? clamp((f - (w > 1.2 ? .5 : .33)) / .42) : clamp((.68 - f) / .42); });
  return .55 * Math.min(...v) + .45 * v.reduce((a, b) => a + b, 0) / v.length;
}
const lg = p => Math.log(p / (1 - p));
export const dubOk = { native: 0, yes: 0, likely: 0, maybe: -.55, no: -9 };
export const sameTaste = (a, b) => { let d = 0; for (let i = 0; i < 16; i++) d += (a.v[i] - b.v[i]) ** 2; return Math.exp(-d / .7); };

// Подходит ли тайтл под запрос этим людям: то же правило и для подбора, и для чисел в фильтрах. c.ok — условия из выпадающих списков
export function able(cat, profs, c, hidden = new Set()) {
  const now = Date.now(), told = stories(cat, profs), need = Object.keys(c.need).length;
  return x => {
    if (hidden.has(x.id) || x.dub === 'no' || !c.raw && mute(x)) return false;
    if (profs.some(p => p.ratings[x.id] || p.nodub[x.id] || p.watch[x.id] || watching(p, x.id) || (p.skip[x.id] && (p.skip[x.id].why !== 'later' || now - p.skip[x.id].at < 6048e5)))) return false;
    if (x.rec) return false; // нарезка сериала: лучше смотреть сам сериал
    if (x.pre || told.has(x.fam)) return false; // продолжения и пересказы виденного — не находка: они в каталоге под «Продолжения»
    const film = !!x.film, k = kind(x);
    if (c.types.size && !c.types.has(k)) return false; // разделы не смешиваются
    if (c.ok && !c.ok(x)) return false;
    if (banned(x, profs, c.types)) return false;
    if (c.full && !film || c.ser && film) return false;
    if (c.genres?.length && !c.genres.every(g => x.g?.includes(g))) return false;
    if (c.kor && !x.kor && x.c !== 'KR') return false;
    if (c.epMax && (film || x.ep > c.epMax)) return false;
    if (c.minMax && total(x) > c.minMax) return false;
    if (c.need.K > 0 && slow(x)) return false; // просил «с первой серии», а этот раскачивается
    if (c.time === 'evening' && total(x) > 185) return false;
    if (c.time === 'few' && (film || !x.ep || x.ep > 13)) return false;
    if (c.time === 'long' && (film || total(x) < 900)) return false;
    return !(need && fit(x, c.need) < .5) && !(c.like && x.id === c.like.id) && !(c.but?.length && !c.but.every(w => better(w, c.like, x)));
  };
}
export function rank(cat, models, profs, c, hidden = new Set()) {
  const out = [], good = able(cat, profs, c, hidden); models.forEach(m => m.warm(c.raw ? cat : spoken(cat)));
  for (const x of cat) {
    if (!good(x)) continue; const f = fit(x, c.need);
    const pr = models.map(m => m.predict(x)), ps = pr.map(q => q.p), p = ps.length > 1 ? .7 * Math.min(...ps) + .3 * ps.reduce((a, b) => a + b) / ps.length : ps[0];
    let v = lg(p) + (Object.keys(c.need).length ? 5 * (f - .75) : 0) + dubOk[x.dub];
    if (c.like && c.but?.length) v += -.45 * apart(c.like, x, c.but) + .6 * (x.g || []).filter(g => c.like.g?.includes(g)).length + (c.near?.includes(x.id) ? 1.5 : 0); // «как …, но веселее»: далеко не уходим, а то, что просили поменять, не мешает
    else if (c.like) v += (c.near?.length ? 1.2 : 3.2) * sameTaste(x, c.like) + (x.nb.has(c.like.id) ? 1.2 : 0) + (c.near?.includes(x.id) ? 5 - .15 * c.near.indexOf(x.id) : 0) + (x.kor && c.like.kor ? .8 : 0);
    out.push({ x, p, ps, sd: Math.max(...pr.map(q => q.sd)), m: pr[0].m, f, v });
  }
  return out.sort((a, b) => b.v - a.v);
}
export function three(list, models) {
  if (!list.length) return [];
  const a = { ...list[0], slot: 'Подходит лучше всего' }, rest = list.slice(1), res = [a];
  const known = r => Math.max(...models.map(m => m.because(r.x)[0]?.k || 0));
  const n = Math.min(...models.map(m => m.n)), floor = n < 40 ? Math.max(.42, a.p - .08 - n / 200) : .42; // пока вкус едва знаком, «новое» не должно быть наугад
  const bold = rest.slice(0, 90).filter(r => r.p >= Math.min(floor, a.p - .05) && sameTaste(r.x, a.x) < .72)
    .map(r => ({ r, s: .75 * r.v + 1.5 * r.sd - 1.1 * known(r) + (n < 40 ? .012 * (r.x.pop || 0) : 0) + (kind(r.x) !== kind(a.x) ? .35 : 0) })).sort((p, q) => q.s - p.s)[0]?.r;
  if (bold) res.push({ ...bold, slot: 'Попробовать новое' });
  const left = rest.filter(r => r !== bold), short = total(a.x) > 330 && left.find(r => total(r.x) <= 330);
  const c = short || left.find(r => sameTaste(r.x, a.x) < .85) || left[0];
  if (c) res.push({ ...c, slot: short ? 'Покороче, на вечер-два' : 'Ещё вариант' });
  return res;
}
const BAD = { D: 'мрачновато', H: 'юмор может быть не твой', A: 'экшена немного', P: 'темп неспешный', K: 'раскачивается не сразу', M: 'сюжет простой', E: 'давит на эмоции', R: 'много романтики', G: 'жестоко', O: 'герой не силач', W: 'камерная история', F: 'местами жутко', Z: 'слишком уютное', S: 'картинка скромная', X: 'странноватое', C: 'героев много, одного главного нет' };
export function why(x, m, byId) {
  const b = m.because(x), good = b.filter(q => q.y >= 8 && q.k > .2).slice(0, 2).map(q => ({ id: q.id, t: byId.get(q.id).t, y: q.y })), bad = b.slice(0, 2).find(q => q.y <= 6 && q.k > .35);
  const c = m.sides[med(x)].map((w, i) => ({ i, c: w * x.v[i], w })), up = c.filter(q => q.c > .025 && x.v[q.i] > 0 && q.w > 0).sort((a, b) => b.c - a.c).slice(0, 3).map(q => TRAITS[q.i]);
  const K = Object.keys(T), dn = c.filter(q => q.c < -.05).sort((a, b) => a.c - b.c)[0], risk = [];
  if (x.r) risk.push(x.r); if (bad) risk.push(`Похоже на «${byId.get(bad.id).t}», а он у тебя ${mark(bad.y)}.`);
  if (!risk.length && dn) risk.push(cap(BAD[K[dn.i]]) + '.');
  if (!x.film && x.all > 120 && !/сери/.test(x.r)) risk.push(`Длинное: ${x.all} серий.`);
  return { good, up, risk };
}
const cap = s => s[0].toUpperCase() + s.slice(1);

// ——— Вопросы, которые сильнее всего уточняют вкус ———
// примеры к вопросам подобраны вручную: пара на фильмы, сериалы, аниме и мультфильмы, порядок как в DUEL
const SAMPLES = [
  [['Джон Уик', 'Довод'], ['Бумажный дом', 'Тьма'], ['Киберпанк: Бегущие по краю', 'Врата Штейна'], ['Человек-паук: Через вселенные', 'Гравити Фолз']],
  [['Дедпул', 'Джокер'], ['Бруклин 9-9', 'Чернобыль'], ['Этот замечательный мир!', 'Токийский гуль'], ['Шрек', 'Аркейн']],
  [['Безумный Макс: Дорога ярости', 'Престиж'], ['Ричер', 'Шерлок'], ['Клинок, рассекающий демонов', 'Тетрадь смерти'], ['Кунг-фу панда', 'Зверополис']],
  [['Джон Уик', 'Выживший'], ['Ричер', 'Игра в кальмара'], ['Ванпанчмен', 'Обещанный Неверленд'], ['Суперсемейка', 'В поисках Немо']],
  [['Дюна', '1+1'], ['Игра престолов', 'Друзья'], ['Ван-Пис', 'Хоримия'], ['Аватар: Легенда об Аанге', 'Лило и Стич']],
  [['Ла-Ла Ленд', 'Дюнкерк'], ['Бриджертоны', 'Чернобыль'], ['Твоё имя', 'Ванпанчмен'], ['Рапунцель: Запутанная история', 'Кунг-фу панда']],
  [['Оно', 'Мальчишник в Вегасе'], ['Призрак дома на холме', 'Офис'], ['Иная', 'Госпожа Кагуя: в любви как на войне'], ['Коралина в Стране Кошмаров', 'Губка Боб Квадратные Штаны']],
  [['Аватар', 'Побег из Шоушенка'], ['Эйфория', 'Побег'], ['Клинок, рассекающий демонов', 'Код Гиас: Восставший Лелуш'], ['Человек-паук: Через вселенные', 'Рик и Морти']],
  [['Всё везде и сразу', 'Форсаж'], ['Твин Пикс', 'Побег'], ['Евангелион нового поколения', 'Наруто'], ['Время приключений', 'Как приручить дракона']],
  [['Джанго освобождённый', 'Форрест Гамп'], ['Пацаны', 'Это мы'], ['Убийца Акамэ!', 'Форма голоса'], ['Неуязвимый', 'Тайна Коко']],
  [['Безумный Макс: Дорога ярости', 'Интерстеллар'], ['Бумажный дом', 'Корона'], ['Атака титанов', 'Провожающая в последний путь Фрирен'], ['Пингвины из Мадагаскара', 'Душа']],
  [['Старикам тут не место', 'Назад в будущее'], ['Игра престолов', 'Друзья'], ['Атака титанов', 'Унесённые призраками'], ['Аркейн', 'Мадагаскар']],
  [['Никто', 'Поймай меня, если сможешь'], ['Сорвиголова', 'Лучше звоните Солу'], ['Моб Психо 100', 'Код Гиас: Восставший Лелуш'], ['Кунг-фу панда', 'Гадкий я']],
  [['Зелёная миля', 'Матрица'], ['Одни из нас', 'Сорвиголова'], ['Вайолет Эвергарден', 'Наруто'], ['Вверх', 'Кунг-фу панда']]];
const SK = ['film', 'series', 'anime', 'toon'];
export function samples(q, cat, use) { // раздел чередуется, но берём только то, что человек смотрит
  const i = DUEL.findIndex(d => `t:${d[0]}${d[1]}` === q.key), ks = SK.filter(use), k = (ks.length ? ks : SK)[i % (ks.length || 4)]; return i < 0 ? [] : SAMPLES[i][SK.indexOf(k)].map(t => cat.find(x => x.t === t && kind(x) === k && !x.pre)); }
export const DUEL = [['K', 'M', 'Цепляет с первых минут', 'Раскачивается долго, зато сюжет — голова кругом'], ['H', 'D', 'Много шуток, даже в бою', 'Всё серьёзно и мрачно'], ['A', 'M', 'Много драк и погонь', 'Игра умов, почти без драк'],
  ['O', 'E', 'Герой сразу всех сильнее', 'Герой слабый, за него страшно'], ['W', 'Z', 'Огромный мир и путешествие', 'Маленькая тёплая история'], ['R', 'A', 'Любовная линия на первом плане', 'Никакой любви, только дело'],
  ['F', 'H', 'Чтобы было страшно выключить свет', 'Чтобы ржать в голос'], ['S', 'M', 'Картинка — хоть на стену вешай', 'Снято просто, но сюжет гениальный'], ['X', 'K', 'Странное, такого ещё не видел', 'Понятное, сразу в деле'],
  ['G', 'E', 'Жёстко, без цензуры', 'Без крови, но пробирает до слёз'], ['P', 'W', 'Летит, некогда вздохнуть', 'Не спешит, даёт рассмотреть мир'], ['D', 'Z', 'Герои могут погибнуть в любой момент', 'Знаю, что всё кончится хорошо'],
  ['O', 'M', 'Скрытый силач раскидывает всех', 'Хитрец всех переигрывает'], ['E', 'A', 'Пара сцен, от которых ком в горле', 'Пара боёв, которые пересматриваешь']];
const nextDuel = (m, seenQ) => { const c = DUEL.map(([a, b, ta, tb]) => ({ a: T[a], b: T[b], ta, tb, key: `t:${a}${b}` })).filter(q => !(q.key in seenQ)).map(q => ({ ...q, v: m.diffVar({ t: q.a }, { t: q.b }) })).sort((a, b) => b.v - a.v)[0]; return c && { kind: 'duel', ...c }; };
// ответ на вопрос «или-или»: 1, -1, 0 — одинаково, none — ничего из этого; пару тайтлов, которую не хочется, неделю не предлагаем
export const answer = (q, v) => { const w = v === 'none' ? { win: 0, none: 1 } : { win: +v }; return q.kind === 'pair' ? [{ c: 'pairs', k: q.key, v: { a: q.a.id, b: q.b.id, ...w } }, ...(w.none ? [q.a, q.b].map(x => ({ c: 'skip', k: x.id, v: { why: 'later', r: 'none', at: Date.now() } })) : [])] : [{ c: 'pairs', k: q.key, v: { tr: 1, a: q.a, b: q.b, ...w } }]; };
export const duel = (m, prof) => nextDuel(m, prof.pairs || {});
export function question(m, prof, cat, byId, n, known) {
  const seenQ = prof.pairs || {}, meta = prof.meta || {}, kinds = m.n < 6 ? ['seen', 'duel', 'seen', 'pair'] : ['detail', 'duel', 'pair', 'seen'];
  const make = {
    detail() { const L = m.loo().map(o => ({ ...o, r: prof.ratings[o.id] })).filter(o => !(o.r.plus?.length || o.r.minus?.length) && !meta['d:' + o.id]).sort((a, b) => Math.abs(b.y - b.m) - Math.abs(a.y - a.m))[0]; return L && { kind: 'detail', x: byId.get(L.id), y: L.y, m: L.m }; },
    duel() { return nextDuel(m, seenQ); },
    pair() {
      const used = new Set(Object.values(seenQ).flatMap(p => [p.a, p.b])), told = stories(cat, [prof]), pool = cat.filter(x => !prof.ratings[x.id] && !x.rec && !x.pre && !told.has(x.fam) && !prof.skip[x.id] && !used.has(x.id) && !banned(x, [prof]) && !mute(x) && x.img).map(x => ({ x, q: m.predict(x) })).sort((a, b) => b.q.p - a.q.p).slice(0, 45);
      let best = null; for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) { const a = pool[i], b = pool[j]; if (a.x.k !== b.x.k && a.x.k !== 'series') continue; const v = m.diffVar({ x: a.x }, { x: b.x }) - .8 * (a.q.m - b.q.m) ** 2; if (!best || v > best.v) best = { v, a: a.x, b: b.x }; }
      return best && { kind: 'pair', ...best, key: `x:${best.a.id}|${best.b.id}` };
    },
    seen() { const told2 = stories(cat, [prof]), c = known.filter(i => byId.has(i) && !byId.get(i).pre && !prof.ratings[i] && !told2.has(byId.get(i).fam) && !meta['u:' + i] && !prof.watch[i] && prof.skip?.[i]?.why !== 'seen' && !banned(byId.get(i), [prof])).map((i, r) => ({ x: byId.get(i), v: m.predict(byId.get(i)).sd - r * .004 })).sort((a, b) => b.v - a.v)[0]; return c && { kind: 'seen', x: c.x }; }
  };
  for (let i = 0; i < 4; i++) { const q = make[kinds[(n + i) % 4]](); if (q) return q; }
  return null;
}
// признаки для тайтла, которого нет в базе: по жанрам и по словам человека
const G = { 'Экшен': { A: 3, P: 2 }, 'Комедия': { H: 4, D: -2 }, 'Драма': { E: 2, D: 1, H: -1 }, 'Романтика': { R: 5 }, 'Ужасы': { F: 6, D: 3, G: 3 }, 'Тайна': { M: 3 }, 'Триллер': { M: 3, D: 2, K: 1 }, 'Детектив': { M: 4 }, 'Психологическое': { M: 2, D: 2, X: 2 }, 'Фэнтези': { W: 3 }, 'Приключения': { W: 3 }, 'Исэкай': { W: 2, O: 2 }, 'Повседневность': { Z: 5, A: -3, D: -3 }, 'Иясикэй': { Z: 6, P: -3, D: -3 }, 'Спорт': { K: 1, O: 0, A: 1 }, 'Жестокость': { G: 6, D: 3 }, 'Пародия': { H: 4, X: 1 }, 'Гэг-юмор': { H: 5 }, 'Фантастика': { W: 2 }, 'Военное': { D: 2, A: 2, G: 2 }, 'Боевые искусства': { A: 3, O: 1 }, 'Супер сила': { A: 2, O: 2 }, 'Сверхъестественное': { W: 1, F: 1 }, 'Школа': { Z: 1, W: -2 }, 'Меха': { A: 2, W: 2 }, 'Выживание': { D: 2, K: 2, F: 2 }, 'Игра с высокими ставками': { M: 4, K: 2 } };
export function traitsFrom(genres, words = []) {
  const f = [4, 4, 4, 5, 6, 5, 4, 2, 2, 4, 3, 1, 3, 6, 2], K = Object.keys(T);
  for (const g of genres) for (const [k, v] of Object.entries(G[g] || {})) f[T[k]] += v;
  for (const k of words) { if (k[0] === '-') f[T[k[1]]] = 1; else f[T[k]] = 8; }
  return f.map(v => Math.max(0, Math.min(9, Math.round(v))));
}
export const DESCRIBE = [['смешное', 'H'], ['экшн', 'A'], ['мрачное', 'D'], ['умное', 'M'], ['трогает', 'E'], ['романтика', 'R'], ['жестокое', 'G'], ['жуткое', 'F'], ['уютное', 'Z'], ['эпичный мир', 'W'], ['сильный герой', 'O'], ['быстрое', 'P'], ['медленное', '-P'], ['цепляет сразу', 'K'], ['красивое', 'S'], ['странное', 'X']];
