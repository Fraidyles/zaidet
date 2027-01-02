// Подробности в карточке: трейлер, о чём, каст, кадры. Данные собирает сервер (more.py), здесь только разметка.
import { kind } from './engine.js';
import { extra as shot, face } from './net.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
const WORD = { film: 'фильм', anime: 'аниме', series: 'сериал', toon: 'мультфильм' };
// Русский трейлер бесплатные каталоги не отдают, поэтому рядом всегда есть готовый поиск на YouTube
const search = x => 'https://www.youtube.com/results?search_query=' + encodeURIComponent([x.t, x.y, WORD[kind(x)], 'трейлер на русском'].filter(Boolean).join(' '));
const more = (id, t, cls = 'txt') => `<button class="${cls}" data-act="open" data-v="${id}" aria-expanded="false">${t}</button>`;

export const waiting = `<div class="tv wait"><span>Ищу трейлер</span></div><section class="blk"><h3>О чём</h3><p class="wait">Собираю описание и каст…</p></section>`;
export const failed = x => `<section class="blk"><p>Подробности не загрузились: источник не ответил.</p><div class="acts"><button class="txt" data-act="again" data-v="${x.id}">Попробовать ещё раз</button>${link(search(x), 'Трейлер на YouTube')}${x.url ? link(x.url, 'Страница о нём') : ''}</div></section>`;

export function trailer(x, d) {
  const n = d.cast.length + d.shots.length * 2, t = d.trailer, extra = d.video.filter((v, i, L) => L.findIndex(q => q.kind === v.kind) === i).map(v => `<button class="txt" data-act="play" data-v="${v.id}"${v.kind === 'full' ? ' data-full' : ''}>${v.kind === 'op' ? 'Опенинг' : v.kind === 'ed' ? 'Эндинг' : 'Фильм целиком'}</button>`);
  const row = [link(search(x), t ? 'Трейлер на русском' : 'Найти трейлер на YouTube'), ...extra];
  return `<section class="blk vid">${t ? `<div class="tvb"><button class="tv" data-act="play" data-v="${t.id}"><img src="${shot(x, d, n)}" alt="" onerror="this.remove()"><span>${t.s ? `Трейлер, сезон ${t.s}` : 'Трейлер'}</span></button></div>${t.s > 1 ? `<p class="sub">Трейлер только к ${t.s}-му сезону, в нём могут быть спойлеры.</p>` : ''}` : `<div class="tvb" ${extra.length ? '' : 'hidden'}></div>`}<div class="acts">${row.join('')}</div></section>`;
}
export function about(x, d) {
  const src = d.src?.u ? link(d.src.u, d.src.t) : x.url ? link(x.url, 'Страница о нём') : '', long = d.full.length > 0;
  if (!d.about && !d.en) return src ? `<section class="blk"><h3>О чём</h3><p>${esc(x.p || '')}</p><div class="acts">${src}</div></section>` : '';
  return `<section class="blk"><h3>О чём</h3><p>${esc(d.about || 'Подробного описания на русском нет.')}</p><div class="acts">${long ? more('mPlot', d.spoil ? 'Весь сюжет, со спойлерами' : 'Описание целиком') : ''}${d.en ? more('mEn', 'Описание на английском') : ''}${src}</div>
    ${long ? `<div class="plot" id="mPlot" hidden>${d.full.map(a => a.h ? `<h4>${esc(a.h)}</h4>` : `<p>${esc(a.p)}</p>`).join('')}</div>` : ''}${d.en ? `<div class="plot" id="mEn" lang="en" hidden><p>${esc(d.en)}</p></div>` : ''}</section>`;
}
const initials = n => n.split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('');
// у кого есть своя страница, тот открывается по номеру, остальных ищем по имени
const link2 = (n, h, id) => h != null ? `<button data-act="person" data-v="${h}">${esc(n)}</button>` : `<button data-act="castp" data-v="${esc(n)}|${id}">${esc(n)}</button>`;
export function cast(x, d) {
  const hero = d.castT === 'Герои', one = (a, i) => `<li ${i > 11 ? 'hidden' : ''}><span class="face"><em>${esc(initials(a.n))}</em>${a.i ? `<img src="${a.f ? face(a.f) : shot(x, d, i)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>${hero ? `<b>${a.h != null ? `<button data-act="person" data-v="${a.h}" aria-label="${esc(a.n)}, голос: ${esc(a.r)}">${esc(a.n)}</button>` : esc(a.n)}</b>` : `<b>${link2(a.n, a.h, x.id)}</b>`}${a.r ? `<small>${esc(d.castS + a.r)}</small>` : ''}</li>`;
  const crew = d.crew.length ? `<p class="bill">${d.crew.map(([k, v, L]) => `<i>${esc(k.toLowerCase())}</i> ${L ? L.map(([n, h]) => h != null ? link2(n, h, x.id) : esc(n)).join(', ') : /^(Режисс|Создат|Автор)/.test(k) ? v.split(', ').map(n => link2(n, null, x.id)).join(', ') : esc(v)}`).join(' ')}</p>` : '';
  if (!d.cast.length && !crew) return '';
  return `<section class="blk"><h3>${d.cast.length ? esc(d.castT) : 'Кто делал'}</h3>${d.cast.length ? `<ul class="cast">${d.cast.map(one).join('')}</ul>${d.cast.length > 12 ? `<button class="txt" data-act="allcast">Весь каст: ${d.cast.length}</button>` : ''}` : ''}${crew}</section>`;
}
export function shots(x, d) {
  if (!d.shots.length) return ''; const n = d.cast.length;
  return `<section class="blk"><h3>Кадры</h3><div class="shots">${d.shots.map((_, i) => `<button data-act="shot" data-v="${shot(x, d, n + i * 2 + 1)}" aria-label="Кадр ${i + 1}, увеличить"><img src="${shot(x, d, n + i * 2)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></button>`).join('')}</div></section>`;
}
// Адрес страницы YouTube просит обязательно, иначе ролик не играет, поэтому у окна своё правило referrer
export const player = id => `<iframe class="tv" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&hl=ru&cc_lang_pref=ru&playsinline=1" title="Трейлер" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
