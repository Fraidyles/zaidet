// «Похоже, но…»: то же, что понравилось, только веселее, короче, новее. Здесь только расчёт, экран рисует app.js, слова из строки поиска разбирает pick.js
import { T, kind, total } from './engine.js';
import { mute } from './catalog.js';
const up = (k, n) => (x, y) => y.f[T[k]] - x.f[T[k]] >= n - .01, down = (k, n) => (x, y) => x.f[T[k]] - y.f[T[k]] >= n - .01;
// [ключ, кнопка, слова в поиске, условие, какой признак меняем и в сравнении не считаем]. Без кнопки — только для поиска
export const WANTS = [
  ['fun', 'Веселее', /весел[её]е|смешнее|забавнее/, up('H', 2.6), ['H', 'D']],
  ['light', 'Легче', /(?:по)?легче|светлее|добрее|(?:не так\S*|менее) мрачн\S*|(?:не так\S*|менее) т(?:яж|я́ж)[её]л\S*/, down('D', 2), ['D', 'G', 'F']],
  ['fast', 'Динамичнее', /динамичнее|бодрее|быстрее/, up('P', 1.6), ['P', 'A', 'K']],
  ['smart', 'Запутаннее', /запутаннее|умнее|сложнее/, up('M', 2), ['M']],
  ['soul', 'Душевнее', /душевнее|трогательнее|теплее/, up('E', 2), ['E', 'Z']],
  ['short', 'Короче', /(?:по)?короче/, (x, y) => total(y) <= total(x) * (x.film ? .87 : .55), []],
  ['new', 'Новее', /(?:по)?новее|посвежее/, (x, y) => y.y >= Math.max((x.y || 0) + 4, new Date().getFullYear() - 10), []],
  ['dark', '', /мрачнее/, up('D', 2), ['D', 'G', 'F', 'H']]];
const W = new Map(WANTS.map(w => [w[0], w]));
export const name = k => W.get(k)[1] ? W.get(k)[1].toLowerCase() : 'мрачнее';
export const better = (k, x, y) => W.get(k)[3](x, y);
// слова сравнения из строки: ['fun', 'short'] и то, что осталось от строки
export function words(s) { const got = []; for (const [k, , re] of WANTS) if (re.test(s)) { got.push(k); s = s.replace(re, ' '); } return [got, s]; }
// насколько похожи без тех признаков, которые просили поменять: 0 — одно и то же
export function apart(x, y, wants) {
  const free = new Set(wants.flatMap(k => W.get(k)[4]).map(k => T[k])); let d = 0, n = 0; for (let i = 0; i < 16; i++) if (!free.has(i)) { d += (x.f[i] - y.f[i]) ** 2; n++; }
  return Math.sqrt(d * 15 / n);
}
const shared = (x, y) => (x.g || []).filter(g => (y.g || []).includes(g));
// подборка: свой раздел, начало истории, приличная оценка. ok — что можно советовать этому человеку, p — насколько зайдёт (0–1), kin — «Похожее» из базы
export function nearly(x, wants, cat, { ok = () => true, p = () => .5, kin = [], top = 6 } = {}) {
  const at = new Map(kin.map((id, i) => [id, i])), k = kind(x), out = [];
  for (const y of cat) {
    if (y === x || kind(y) !== k || !!y.film !== !!x.film || y.pre || y.rec || y.lo === 2 || mute(y) || (x.fam && y.fam === x.fam) || (y.im || y.sc || 0) < 6.6 || !wants.every(w => better(w, x, y)) || !ok(y)) continue;
    const g = shared(x, y).length, far = apart(x, y, wants) - 1.3 * g - (at.has(y.id) ? 2.6 : 0) - (y.pop || 0) / 40 - ((y.im || y.sc) - 7) * .5; out.push([y, far]);
  }
  out.sort((a, b) => a[1] - b[1]); // вкус считаем только у ближайших: по всей базе это долго
  return out.slice(0, 60).map(([y, far]) => [y, far - 5 * p(y)]).sort((a, b) => a[1] - b[1]).slice(0, top).map(([y]) => [y, note(x, y, wants)]);
}
const long = m => m < 60 ? `${Math.round(m)} мин` : `${Math.round(m / 60)} ч`;
const note = (x, y, wants) => wants.includes('short') ? `на ${long(total(x) - total(y))} короче` : shared(x, y).slice(0, 2).join(', ').toLowerCase();
// какие кнопки показывать: те, по которым есть из чего выбрать
export const offers = (x, cat, o) => WANTS.filter(w => w[1] && nearly(x, [w[0]], cat, { ...o, p: () => .5, top: 3 }).length > 2).map(w => w[0]);
