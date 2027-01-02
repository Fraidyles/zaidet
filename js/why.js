// «Почему тебе» кадрами: одна мысль на кадр, листаются вправо. Что сказать — views(), какие картинки подставить — stills(), разметка ниже.
// Сюда же вынесены создатели колонками и вся история линией времени. Данные карточки собирает сервер (more.py), кадры — tools/frames.py
import { total } from './engine.js';
import { start } from './catalog.js';
import { still } from './color.js';
import { ARROW } from './soon.js';
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '', dot = s => s && !/[.!?…]$/.test(s) ? s + '.' : s, bare = s => s.replace(/\.$/, '');
const pl = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m > 1 && m < 5 && (h < 12 || h > 14) ? b : c); };
// те же ступени, что у lead() в catalog.js, но коротко: [крупно, мелко]
const HEROES = [[8, 'Один герой или пара', 'На них всё и держится.'], [6, 'Главный герой и команда', 'Ведёт один, но рядом свои.'], [4, 'Герой делит экран с другими', ''], [1, 'Героев много', 'Одного главного нет.'], [0, 'Отдельные истории', 'Общего героя нет.']];

// Причины по порядку: за что, с какой серии, кто в центре, сколько это займёт, что может не понравиться. Каждая — { h: крупно, s: мелко }
// w — ответ why() из pick.js, qt — название в кавычках, pals — [[имя, процент], …], когда смотрят вместе
export function views(x, w, qt, pals = []) {
  const L = [], up = w.up.join(', '), add = (k, h, s = '') => L.push({ k, h, s });
  if (pals.length > 1) add('pals', pals.map(([n, p]) => `${n} ${p}%`).join(', '), 'Шансы, что зайдёт каждому.');
  if (w.good.length) add('like', `Тебе ${w.good.length > 1 ? 'нравятся' : 'нравится'} ${w.good.map(g => qt(g.t)).join(' и ')}`, up ? `Это близко: ${up}.` : 'Это близко по ощущениям.');
  else if (up) add('like', 'Здесь то, что ты любишь', cap(up) + '.');
  const g = x.go, gw = dot(cap(x.gw || '')); if (g !== undefined) g >= 4 ? add('go', `Потерпи ${x.gq ? 'примерно ' : ''}до ${g}-й серии`, gw || 'Раскачивается не сразу.') : add('go', start(x)[1], gw);
  const f = x.fg === undefined ? null : HEROES.find(a => x.fg >= a[0]); if (f && !w.risk.some(r => /главного (героя )?нет|^Героев много/i.test(r))) add('lead', f[1], f[2]);
  const n = x.film ? 0 : x.all || x.ep || 0, h = n && x.min ? Math.round(total(x) / 60) : 0;
  if (n) add('size', pl(n, 'серия', 'серии', 'серий') + (h > 1 ? ', ' + pl(h, 'час', 'часа', 'часов') : ''), x.on ? 'И ещё выходит.' : !h ? '' : h <= 4 ? 'Хватит на вечер.' : h <= 12 ? 'Хватит на выходные.' : h >= 100 ? 'Это надолго.' : '');
  const bad = w.risk.filter(r => !/^Длинное: \d/.test(r)); if (bad.length) add('bad', bare(bad[0]), ['Это может не понравиться.', ...bad.slice(1).map(dot)].join(' ')); // сколько серий — уже сказано
  return L;
}

// Кадры тайтла: [{ u: адрес, f: вид }]. code — строка из data/frames.json («e124», «x13», «s2»), vid — ролик, из которого сняты x и s
const EP = (tt, n) => `https://episodes.metahub.space/tt${tt}/1/${n}/w780.jpg`, YT = (v, q, n) => `https://i.ytimg.com/vi/${v}/${q}${n}.jpg`;
export function stills(x, code, vid) {
  const k = code?.[0], N = [...(code || '').slice(1)]; if (k === 'e') return x.tt ? N.map(n => ({ u: EP(x.tt, n), f: 'e' })) : [];
  return vid && (k === 'x' || k === 's') ? N.map(n => ({ u: YT(vid, k === 'x' ? 'maxres' : 'sd', n), f: k })) : [];
}
// Какая картинка какой причине. Своих кадров не хватило: скриншоты из подробностей, потом большой кадр, а под «тебе нравится…» — кадр того, что нравится
export function dress(x, V, own, shots = [], liked = null) {
  const need = V.length, L = [...own, ...shots.map(u => ({ u, f: 'e' }))].slice(0, need), out = V.map((_, i) => L[i] || null); if (!out.includes(null)) return out;
  const i = V.findIndex(v => v.k === 'like'), spare = [liked && still(liked, 'medium'), still(x, 'medium')].filter(Boolean).map(u => ({ u, f: 'h' }));
  if (!L.length && i >= 0 && liked && spare.length) out[i] = spare.shift(); else if (liked && still(liked, 'medium')) spare.shift();
  const j = out.indexOf(null); if (j >= 0 && spare.length) out[j] = spare.shift(); return out;
}
// Сколько скриншотов забрали причины: в «Кадрах» их второй раз не показываем, если остаётся хотя бы три
export const taken = (V, own, n) => { const k = Math.min(n, Math.max(0, V.length - own.length)); return n - k >= 3 ? k : 0; };

// ряд, который листается вправо: заголовок, стрелки и лента от края до края
const rail = (cls, title, list) => `<section class="rl ${cls}"><h3><b>${title}</b><span><button data-act="rail" data-v="-1" aria-label="Листать назад" disabled>${ARROW}</button><button data-act="rail" data-v="1" aria-label="Листать вперёд">${ARROW}</button></span></h3>${list}</section>`;
export const strip = (V, esc) => V.length ? rail('why', V.some(v => v.k === 'like' || v.k === 'pals') ? 'Почему тебе' : 'Чего ждать', `<ul class="rlx" tabindex="0">${V.map(v => `<li class="wy" data-k="${v.k}"><p>${esc(v.h)}${v.s ? `<small>${esc(v.s)}</small>` : ''}</p></li>`).join('')}</ul>`) : '';
// L — [{ id, y, t, s: «аниме, твоя 10», on }]
export const line = (L, esc) => rail('tl', `Вся история по порядку<sup>${L.length}</sup>`, `<ol class="rlx">${L.map(p => `<li ${p.on ? 'aria-current="true"' : ''}><button data-act="title" data-v="${p.id}"><b>${p.y || 'Скоро'}</b><span>${esc(p.t)}</span><small>${esc(p.s)}</small></button></li>`).join('')}</ol>`);
const ends = e => { const [a, b] = e.parentNode.querySelectorAll('h3 span button'), max = e.scrollWidth - e.clientWidth; a.parentNode.hidden = max < 4; a.disabled = e.scrollLeft < 4; b.disabled = e.scrollLeft > max - 4; };
export const all = box => box.querySelectorAll('.rlx').forEach(ends);
export function wire(box) { box.addEventListener('scroll', e => { if (e.target.classList?.contains('rlx')) ends(e.target); }, { capture: true, passive: true }); new ResizeObserver(() => all(box)).observe(box); }
export const turn = (d, b, calm) => { const e = b.closest('.rl').querySelector('.rlx'), K = e.children, w = K.length > 1 ? K[1].offsetLeft - K[0].offsetLeft : e.clientWidth; e.scrollBy({ left: d * Math.max(1, Math.floor(e.clientWidth / w)) * w, behavior: calm ? 'auto' : 'smooth' }); };
// линия времени открывается на той части, чья это карточка; слева видно предыдущую, если для неё есть место
export const seek = box => { const e = box.querySelector('.tl .rlx'), on = e?.querySelector('[aria-current]'); if (!on) return; const g = e.children[0].offsetLeft, w = on.offsetWidth; e.scrollLeft = on.offsetLeft - g - (e.clientWidth - 2 * g >= 2 * w ? w : 0); };

// Поставить картинки под готовые причины. Не открылась — остаётся спокойный фон карточки, текст читается и так
export function paint(box, P) {
  box?.querySelectorAll('.wy').forEach((e, i) => { const p = P[i]; if (!p || e.dataset.u === p.u) return; e.dataset.u = p.u; e.querySelector('img')?.remove(); e.classList.remove('ok'); const m = new Image(); m.alt = ''; m.decoding = 'async'; m.dataset.f = p.f;
    m.onload = () => { if (m.naturalWidth < 200) return m.remove(); e.classList.add('ok'); }; m.onerror = () => m.remove(); m.src = p.u; e.prepend(m); }); // YouTube на пропавшую картинку отдаёт серую заглушку в 120 точек
}

// Создатели колонками. d.crew — [[кто, имена строкой, [[имя, номер страницы], …]], …], voice — ['Озвучили', 'AniDUB и ещё 3']
const MANY = { Режиссёр: 'Режиссёры', Создатель: 'Создатели', 'Автор оригинала': 'Авторы оригинала', Композитор: 'Композиторы', Студия: 'Студии', Сценарист: 'Сценаристы' };
// Часть имён в источнике записана как «Мур, Джон»: одной строкой через запятую они распадались на двоих. Два одиночных слова подряд — это фамилия и имя; одинокий хвост — фамилия, у которой имя обрезали
export function people(v) { const P = v.split(', '), out = []; let flip = false; for (let i = 0; i < P.length; i++) { const one = s => s && !s.includes(' '); if (one(P[i]) && one(P[i + 1])) { out.push(P[i + 1] + ' ' + P[i]); i++; flip = true; } else if (!(flip && one(P[i]) && i === P.length - 1)) out.push(P[i]); } return out; }
const who = /^(Режисс|Создат|Автор|Сценар|Композ)/;
export function crew(d, voice, esc, link) {
  const R = d?.crew || [], dir = R.find(c => c[0] === 'Режиссёр')?.[1], C = R.filter(c => c[0] !== 'Создатель' || c[1] !== dir).map(([k, v, L]) => { const N = L ? L.map(([n, h]) => h != null ? link(n, h) : esc(n)) : (who.test(k) ? people(v) : v.split(/, (?!Black and White|Inc\b|Ltd\b|LLC\b|S\.A)/)).map(n => /^(Режисс|Создат|Автор)/.test(k) ? link(n, null) : esc(n)); return [N.length > 1 && MANY[k] || k, N]; });
  if (voice) C.push([voice[0], [esc(voice[1])]]); return C.length ? `<dl class="crew">${C.map(([k, N]) => `<div><dt>${esc(k)}</dt>${N.map(n => `<dd>${n}</dd>`).join('')}</div>`).join('')}</dl>` : '';
}
