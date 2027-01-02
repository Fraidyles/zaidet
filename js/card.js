// Подробности в карточке: трейлер, о чём, каст, кадры. Данные собирает сервер (more.py), здесь только разметка.
import { kind } from './engine.js';
import { cover, extra as shot, face } from './net.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
const WORD = { film: 'фильм', anime: 'аниме', series: 'сериал', toon: 'мультфильм' };
// Русский трейлер бесплатные каталоги не отдают, поэтому рядом всегда есть готовый поиск на YouTube
const search = x => 'https://www.youtube.com/results?search_query=' + encodeURIComponent([x.t, x.y, WORD[kind(x)], 'трейлер на русском'].filter(Boolean).join(' '));
const more = (id, t, cls = 'txt') => `<button class="${cls}" data-act="open" data-v="${id}" aria-expanded="false">${t}</button>`;

export const waiting = `<div class="tv wait"><span>Ищу трейлер</span></div><section class="blk"><h3>О чём</h3><p class="wait">Собираю описание и каст…</p></section>`;
export const failed = x => `<section class="blk"><p>Подробности не загрузились: источник не ответил.</p><div class="acts"><button class="txt" data-act="again" data-v="${x.id}">Попробовать ещё раз</button>${link(search(x), 'Трейлер на YouTube')}${x.url ? link(x.url, 'Страница о нём') : ''}</div></section>`;

// Ролик из собранных заранее (data/clips.json): номер, через двоеточие пометка — к какому он сезону (цифра), не к началу истории (p), заставка (i), опенинг (o)
export const clip = s => { const [id, m = ''] = (s || '').split(':'); return id ? { id, t: '', ...(/^\d+$/.test(m) ? { s: +m } : m ? { m } : {}) } : null; };
// Чистый трейлер из собранных важнее найденного на ходу, запасной — только если на ходу не нашлось ничего
export const choose = (d, s) => { const c = clip(s); return c && !c.s && !c.m ? c : d || c; };
export const named = t => t.s > 1 ? `Трейлер, сезон ${t.s}` : { p: 'Трейлер', i: 'Ролик', o: 'Опенинг' }[t.m] || 'Трейлер';
const warn = t => t.s > 1 ? `Трейлер только к ${t.s}-му сезону, в нём могут быть спойлеры.` : t.m === 'p' ? 'Трейлер не к началу истории, в нём могут быть спойлеры.' : '';
const note = t => t.s > 1 ? `сезон ${t.s}, возможны спойлеры` : { p: 'возможны спойлеры', i: 'не трейлер, короткий ролик', o: 'опенинг' }[t.m] || '';
// Кнопка на весь большой кадр карточки: значок виден при наведении, на телефоне — всегда
export const spot = t => `<button class="htv" data-act="trail" data-v="${esc(t.id)}" aria-label="Включить: ${named(t).toLowerCase()}"><i></i>${note(t) ? `<small>${note(t)}</small>` : ''}</button>`;
export function trailer(x, d) {
  const t = d.trailer, extra = d.video.filter((v, i, L) => v.id !== t?.id && L.findIndex(q => q.kind === v.kind) === i).map(v => `<button class="txt" data-act="play" data-v="${v.id}"${v.kind === 'full' ? ' data-full' : ''}>${v.kind === 'op' ? 'Опенинг' : v.kind === 'ed' ? 'Эндинг' : 'Фильм целиком'}</button>`);
  const row = [link(search(x), t ? 'Трейлер на русском' : 'Найти трейлер на YouTube'), ...extra];
  return `<section class="blk vid">${t ? `<div class="tvb"><button class="tv" data-act="play" data-v="${t.id}"><img src="${cover(t.id)}" alt="" onload="if(this.naturalWidth<200)this.src='https://i.ytimg.com/vi/${esc(t.id)}/hqdefault.jpg'" onerror="this.remove()"><span>${named(t)}</span></button></div>${warn(t) ? `<p class="sub">${warn(t)}</p>` : ''}` : `<div class="tvb" ${extra.length ? '' : 'hidden'}></div>`}<div class="acts">${row.join('')}</div></section>`;
}
export function about(x, d) {
  const src = d.src?.u ? link(d.src.u, d.src.t) : x.url ? link(x.url, 'Страница о нём') : '', long = d.full.length > 0;
  if (!d.about && !d.en) return src ? `<section class="blk"><h3>О чём</h3><p>${esc(x.p || '')}</p><div class="acts">${src}</div></section>` : '';
  return `<section class="blk"><h3>О чём</h3><p>${esc(d.about || 'Подробного описания на русском нет.')}</p><div class="acts">${long ? more('mPlot', d.spoil ? 'Весь сюжет, со спойлерами' : 'Описание целиком') : ''}${d.en ? more('mEn', 'Описание на английском') : ''}${src}</div>
    ${long ? `<div class="plot" id="mPlot" hidden>${d.full.map(a => a.h ? `<h4>${esc(a.h)}</h4>` : `<p>${esc(a.p)}</p>`).join('')}</div>` : ''}${d.en ? `<div class="plot" id="mEn" lang="en" hidden><p>${esc(d.en)}</p></div>` : ''}</section>`;
}
const initials = n => n.split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('');
// у кого есть своя страница, тот открывается по номеру, остальных ищем по имени
export const link2 = (n, h, id) => h != null ? `<button data-act="person" data-v="${h}">${esc(n)}</button>` : `<button data-act="castp" data-v="${esc(n)}|${id}">${esc(n)}</button>`;
export function cast(x, d) {
  const hero = d.castT === 'Герои', one = (a, i) => `<li ${i > 11 ? 'hidden' : ''}><span class="face"><em>${esc(initials(a.n))}</em>${a.i ? `<img src="${a.f ? face(a.f) : shot(x, d, i)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>${hero ? `<b>${a.h != null ? `<button data-act="person" data-v="${a.h}" aria-label="${esc(a.n)}, голос: ${esc(a.r)}">${esc(a.n)}</button>` : esc(a.n)}</b>` : `<b>${link2(a.n, a.h, x.id)}</b>`}${a.r ? `<small>${esc(d.castS + a.r)}</small>` : ''}</li>`;
  if (!d.cast.length) return '';
  return `<section class="blk"><h3>${esc(d.castT)}</h3><ul class="cast">${d.cast.map(one).join('')}</ul>${d.cast.length > 12 ? `<button class="txt" data-act="allcast">Весь каст: ${d.cast.length}</button>` : ''}</section>`;
}
export const frames = (x, d) => d.shots.map((_, i) => shot(x, d, d.cast.length + i * 2 + 1)); // адреса скриншотов, крупные
// last — сколько последних кадров уже стоит под причинами
export function shots(x, d, last = 0) {
  if (!d.shots.length) return ''; const n = d.cast.length;
  return `<section class="blk"><h3>Кадры</h3><div class="shots">${d.shots.slice(0, d.shots.length - last).map((_, i) => `<button data-act="shot" data-v="${shot(x, d, n + i * 2 + 1)}" aria-label="Кадр ${i + 1}, увеличить"><img src="${shot(x, d, n + i * 2)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></button>`).join('')}</div></section>`;
}
// Адрес страницы YouTube просит обязательно, иначе ролик не играет, поэтому у окна своё правило referrer
export const player = id => `<iframe class="tv" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&hl=ru&cc_lang_pref=ru&playsinline=1" title="Трейлер" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
// Тот же плеер, но с обратной связью: слышно, что ролик кончился или его закрыли для показа. Кто слушает — решает вызывающий
const YT = 'https://www.youtube-nocookie.com';
export function tube(id, mute) {
  const t = document.createElement('template'); t.innerHTML = player(id); const f = t.content.firstElementChild, u = new URL(f.src); u.searchParams.set('enablejsapi', 1); u.searchParams.set('origin', location.origin); if (mute) u.searchParams.set('mute', 1);
  f.src = u; f.onload = () => f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), YT); return f;
}
export function heard(e, f) { // 'bad' — не открылся, 'end' — кончился
  if (e.origin !== YT || !f || e.source !== f.contentWindow) return ''; let d; try { d = JSON.parse(e.data); } catch { return ''; }
  return d.event === 'onError' ? 'bad' : d.info?.playerState === 0 || d.event === 'onStateChange' && d.info === 0 ? 'end' : '';
}
