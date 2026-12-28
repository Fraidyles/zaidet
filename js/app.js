import { prep, train, TRAITS, T, PLUS, MINUS, reasons, topicOf, stories, total, firstLen, kind, kindName, watched, banned, BANS, mark } from './engine.js';
import { MOODS, TIMES, DESCRIBE, parse, rank, three, why, question, traitsFrom, sameTaste, samples, answer } from './pick.js';
import { KNOWN } from './known.js';
import { byName, words } from './name.js';
import { deep, paint, tone, still } from './color.js';
import { soon as premieres } from './soon.js';
import * as people from './people.js';
import { GROUPS, PANEL, WAYS, MOODWAYS, wayName, useful, query, label, count, slow, start, lead } from './catalog.js';
import * as card from './card.js';
import { meet } from './meet.js';
import { api, pic, WEB } from './net.js';
import * as cloud from './cloud.js';
import { club } from './club.js';

const $ = (s, r = document) => r.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('z:' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('z:' + k, JSON.stringify(v)); } catch {} } };
const pl = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m > 1 && m < 5 && (h < 12 || h > 14) ? b : c); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cat = [], byId = new Map(), S = { rev: -1, profiles: {} }, known = [], models = new Map(), own = [];
const ui = { me: ls.get('me', null), who: ls.get('who', []), moods: new Set(), types: new Set(), time: 'any', text: '', hidden: new Set(), list: 'all', find: '', q: null, qn: 0, delta: '' };

// ——— данные ———
async function loadCatalog() { const [c, u] = await Promise.all([api('/api/catalog'), api('/api/custom')]); const ids = new Set(c.map(x => x.id)); own = u.filter(x => !ids.has(x.id)); cat = [...c, ...own]; byId = prep(cat); known = KNOWN.map(t => cat.find(x => x.t === t && !x.pre)?.id).filter(Boolean); models.clear(); }
function setState(s) { S = { ...S, ...s }; models.clear(); const ids = Object.keys(S.profiles); if (!S.profiles[ui.me]) ui.me = ids[0] || null; crew(); }
// с кем смотрим: свои профили и друзья. Хотя бы один свой есть всегда
function crew() { ui.who = ui.who.filter(P); if (!ui.who.some(i => S.profiles[i])) ui.who = ui.me ? [ui.me] : []; }
const P = (id = ui.me) => S.profiles[id] || cloud.mate(id)?.prof;
const M = (id = ui.me) => { if (!models.has(id)) models.set(id, train(P(id), byId)); return models.get(id); };
// любое действие: меняем у себя сразу, сохраняем на сервере, показываем, что сдвинулось
async function save(ops, pid = ui.me) {
  const before = M(pid).weights.map(w => w.w), was = new Map(M(pid).tilts), p = P(pid);
  for (const o of ops) { p[o.c] ??= {}; if (o.v === null) delete p[o.c][o.k]; else p[o.c][o.k] = o.v; }
  models.delete(pid);
  api('/api/set', { pid, ops }).then(r => { S.rev = r.rev; if (pid === cloud.my.pid) cloud.touch(); }).catch(async () => { toast(WEB ? 'Не сохранилось: браузер не даёт хранить данные' : 'Не сохранилось: сервер на Маке не отвечает'); try { setState(await api('/api/state')); render(); } catch {} });
  const d = M(pid).weights.map((w, i) => ({ i, d: w.w - before[i] })).filter(x => Math.abs(x.d) > .045).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3);
  const now = new Map(M(pid).tilts), t = [...new Set([...was.keys(), ...now.keys()])].map(k => [k, (now.get(k) || 0) - (was.get(k) || 0)]).filter(a => Math.abs(a[1]) > .01).map(([k, v]) => (k === 'len' ? 'длинное' : k === 'old' ? 'старое' : k.slice(2)) + (v > 0 ? ' ↑' : ' ↓'));
  return [...d.map(x => TRAITS[x.i] + (x.d > 0 ? ' ↑' : ' ↓')), ...t].slice(0, 4).join(', ');
}
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 4200); };

// ——— мелочи вида ———
const pct = p => Math.round(p * 100);
const dur = m => m < 60 ? m + ' мин' : (h => h < 10 ? h.toFixed(1).replace('.0', '').replace('.', ',') : Math.round(h))(m / 60) + ' ч';
const meta = x => [kindName(x), x.y, x.film ? dur(x.min) : x.ep ? pl(x.ep, 'серия', 'серии', 'серий') + (x.all > x.ep ? ` в 1-м сезоне, всего ${x.all}` : '') + ', ' + dur(firstLen(x)) : x.all ? pl(x.all, 'серия', 'серии', 'серий') + ' всего' : ''].filter(Boolean).join(' · ') + (x.on ? ' · ещё выходит' : '');
const poster = (x, c = '', big) => `<span class="po ${c}${x.img ? '' : ' no'}" data-c="${x.id}" ${big && x.img && any(x.id) ? `style="background-image:url(${pic(x, 's')})"` : ''}><em>${esc(x.img ? x.t : x.o || x.t)}</em>${x.img ? `<img src="${any(x.id) ? esc(pic(x, big ? 'b' : 's')) : esc(x.img)}" alt="" ${big ? '' : 'loading="lazy"'} onerror="this.parentNode.classList.add('bad');this.remove()">` : ''}</span>`;
// каждому элементу с data-c — цвета его постера
const any = id => byId.get(id) || ahead.find(id), tint = (root = document) => { root.querySelectorAll('[data-c]').forEach(async e => { const x = any(e.dataset.c); if (x) paint(e, await deep(x)); }); root.querySelectorAll('[data-still]').forEach(async e => { const x = any(e.dataset.still); if (x) paint(e, await tone(x)); }); };
// картинка в половину экрана и меньше: кадр, а если его нет — постер
const scene = (x, size = 'medium') => { const p = x?.img ? esc(pic(x, 'b')) : ''; return still(x || {}, size) || p ? `<img src="${still(x, size) || p}" alt="" onerror="this.onerror=null;this.src='${p}'">` : ''; };
// Кадр: сразу маленький, поверх проступает большой. Кадра нет — вместо него постер у правого края
function frame(x) {
  const e = document.createElement('span'), im = new Image(), lo = still(x, 'small'); e.className = 'fr'; im.alt = ''; im.onload = () => im.classList.add('ok');
  const post = () => { e.classList.add('post'); if (x.img) e.style.setProperty('--ph', `url("${pic(x, 's')}")`); im.onerror = null; if (x.img) im.src = pic(x, 'b'); }; im.onerror = () => { x.still = false; post(); };
  if (lo) { e.style.backgroundImage = `url(${lo})`; im.src = still(x, 'medium'); } else post(); e.append(im); return e;
}
const TOPDUB = ['Левитация', 'AniLibria', 'Studio Band', 'Дубляжная', 'Dream Cast', 'AniDUB', 'SHIZA Project', 'AnimeVost', 'AniStar'];
function dub(x) {
  if (x.dub === 'native') return ['ok', 'Снято на русском'];
  if (x.dub === 'yes') { const d = [...x.dubs].sort((a, b) => { const i = v => { const k = TOPDUB.findIndex(t => v.startsWith(t)); return k < 0 ? 99 : k; }; return i(a) - i(b); }); return ['ok', d.length ? 'Озвучка есть: ' + d.slice(0, 2).join(', ') + (d.length > 2 ? ` и ещё ${d.length - 2}` : '') : 'Русская озвучка подтверждена']; }
  return x.dub === 'likely' ? ['mid', 'Озвучка почти наверняка есть, но я не проверял'] : x.dub === 'no' ? ['bad', 'Озвучки пока нет'] : ['bad', 'Озвучку проверь: не подтверждена'];
}
const chip = (label, on, act, v) => `<button class="w" aria-pressed="${!!on}" data-act="${act}" data-v="${esc(v ?? label)}">${esc(label)}</button>`;
// сверху отмеченное и самое вероятное: половина под жанр и раздел, половина общих; за кнопкой все причины по группам, явно лишние убраны в конец
const aspects = (x, list, set, act, open) => { const bad = list === MINUS, all = reasons(x, bad), L = all.filter(a => !a[3].hid || set.has(a[0])), H = all.filter(a => !L.includes(a));
  const label = a => a[3].topic ? (bad ? 'тема не моя' : 'сама тема') : a[0], row = l => l.map(a => chip(label(a), set.has(a[0]), act, a[0])).join('');
  const sc = a => { const k = Object.entries(a[1]), n = k.reduce((q, [, w]) => q + Math.abs(w), 0); return n ? k.reduce((q, [t, w]) => q + w * (x.v?.[T[t]] ?? 0), 0) / n * (bad ? -1 : 1) - (k.length - 1) * .04 : a[3].topic ? -9 : -.02; };
  const by = l => [...new Set(l.map(a => a[2]))].map(g => `<div><h4>${g}</h4><div class="ws">${row(l.filter(a => a[2] === g))}</div></div>`).join('');
  const groups = `<div class="all" ${open ? '' : 'hidden'}>${by(L)}${H.length ? `<button class="txt" data-act="reveal">Нет моей причины</button><div class="all" hidden>${by(H)}</div>` : ''}</div>`;
  if (open) return groups;
  const cnt = {}, best = [...L].sort((a, b) => sc(b) - sc(a)).filter(a => !set.has(a[0]) && (cnt[a[2]] = (cnt[a[2]] || 0) + 1) <= 2), on = L.filter(a => set.has(a[0])), spec = best.filter(a => a[3].spec).slice(0, 4), top = [...on, ...spec, ...best.filter(a => !a[3].spec)].slice(0, Math.max(8, on.length));
  return row(top) + `<button class="w plus" data-act="rest" data-v="${act}">Все причины: ${L.length}</button>` + groups; };
const cta = (t, act, v = '', cls = '') => `<button class="go ${cls}" data-act="${act}" data-v="${esc(v)}">${t}</button>`;

// ——— экран «Подбор» ———
function context(text = ui.text) {
  const c = parse(text, cat); for (const m of ui.moods) for (const [k, v] of Object.entries(MOODS.find(a => a[0] === m)[1])) c.need[k] = v;
  for (const t of ui.types) c.types.add(t); if (ui.time !== 'any') c.time = ui.time; return c;
}
let cur = [], at = 0, all = 0, soon;
function viewPick() {
  app.innerHTML = `<section class="stage" id="res"><div class="big" id="big"></div>
    <div class="req"><form class="ask" data-form="ask"><input id="q" name="q" value="${esc(ui.text)}" autocomplete="off" enterkeyhint="search" placeholder="Фильм, актёр, настроение" aria-label="Что ищем: настроение, название, режиссёр или актёр"><button type="button" data-act="words" id="fb" aria-expanded="${!!ui.words}"></button></form>
    <div class="words ${ui.words ? 'on' : ''}"><div class="ws" id="moods"></div><div class="ws" id="types"></div><div class="ws" id="times"></div><div class="ws" id="whos"></div></div></div>
    <div class="show" id="show" aria-live="polite"></div><div class="tabs3" id="tabs3"></div></section>`;
  new ResizeObserver(shade).observe($('#show')); drawFilters(); drawResults();
}
const qt = t => '«' + esc(t).replace(/«([^»]*)»/g, '„$1“') + '»';
// что включил и ещё не оценил: цифра у «Оценок», сам вопрос там же наверху
const waiting = () => Object.entries(P()?.watch || {}).filter(([id]) => byId.has(id)).sort((a, b) => a[1].at - b[1].at).map(a => byId.get(a[0]));
function drawFilters() {
  const n = ui.moods.size + ui.types.size + (ui.time !== 'any') + (ui.who.length > 1); $('#fb').textContent = ui.words ? 'Готово' : n ? 'Фильтры: ' + n : 'Фильтры';
  $('#moods').innerHTML = MOODS.map(m => chip(m[0], ui.moods.has(m[0]), 'mood')).join('');
  $('#types').innerHTML = [['film', 'Фильм'], ['anime', 'Аниме'], ['series', 'Сериал'], ['toon', 'Мультфильм']].map(t => chip(t[1], ui.types.has(t[0]), 'type', t[0])).join('');
  $('#times').innerHTML = TIMES.slice(1).map(t => chip(t[1], ui.time === t[0], 'time', t[0])).join('');
  const many = [...Object.values(S.profiles), ...cloud.my.friends.map(f => f.prof)]; $('#whos').innerHTML = many.length > 1 ? many.map(p => chip(p.name, ui.who.includes(p.id), 'who', p.id)).join('') : `<button class="w" data-act="newp">Смотрим вдвоём</button>`;
}
async function drawResults(scroll) {
  const c = context(); if (c.like) { const id = c.like.id; if (!kins.has(id)) { await kin8(id); if (context().like?.id !== id) return; } c.near = kins.get(id).map(i => i.slice(1)); }
  const same = x => [x.t, x.o].some(t => words(t).join(' ') === words(ui.text).join(' ')), hit = c.like ? {} : man(ui.text); ui.man = hit.who; ui.alt = hit.alt; if (ui.man) return drawMan(scroll);
  const ps = ui.who.map(P), ms = ui.who.map(i => M(i)), list = rank(cat, ms, ps, c, ui.hidden); cur = three(list, ms); at = 0; all = list.length; ui.got = c.got.join(', '); ui.named = ui.text.trim().length > 1 && !c.like ? byName(cat, ui.text, { soft: !ui.got, top: 3 }) : []; if (ui.got && ui.named.length) ui.named = ui.named.filter(same); await present(scroll);
}
// имя в запросе: «Нолан», «комедии с Керри». Показываем лучшее для тебя из его работ, остальные слова работают как обычно
const man = text => {
  if (text.trim().length < 3 || !people.ready()) return {}; const w = words(text), full = w.join(' '), T = byName(cat, text, { soft: false, top: 30 }).filter(x => [x.t, x.o, ...(x.a || [])].some(t => { const n = words(t); return w.every(q => n.some(m => m === q || (q.length > 3 && m.startsWith(q)))); })), h = people.find(text, t => parse(t, []).got.length > 0, T.length > 0); if (!h) return {};
  const title = T.some(x => [x.t, x.o].some(t => words(t).join(' ') === full)) || (!h.full && T.length && (h.all[0].i > 1500 || T.some(x => x.pop > 45))); return title ? { alt: h } : { who: h }; // «Гарри Поттер» — это фильм, а не Моника Поттер
};
async function drawMan(scroll) {
  const h = ui.man, c = context(h.rest), ids = new Set(people.works(h.all[0])), ps = ui.who.map(P), ms = ui.who.map(i => M(i)), list = rank(cat, ms, ps, c, ui.hidden).filter(q => ids.has(q.x.id)); cur = three(list, ms); at = 0; all = list.length; ui.got = c.got.join(', '); ui.named = []; await present(scroll);
}
async function present(scroll) {
  const mine = cur; await Promise.race([Promise.all(cur.map(q => tone(q.x))), new Promise(r => setTimeout(r, 900))]); if (mine !== cur || !$('#show')) return;
  drawShow(); if (scroll) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
}
const noYear = t => t.replace(/(?<=\S) \(\d{4}\)$/, ''); // год рядом, в названии он лишний
// рядом — остальные советы кадрами, последней кнопкой новые три
function drawNext() {
  $('#tabs3').innerHTML = cur.map((q, i) => i === at ? '' : `<button data-act="tab3" data-v="${i}" aria-label="${esc(q.x.t)}, ${pct(q.p)}%"><img src="${esc(still(q.x, 'small') || (q.x.img ? pic(q.x, 's') : ''))}" alt="" onerror="this.onerror=null;this.src='${esc(q.x.img ? pic(q.x, 's') : '')}'"><span class="cp"><span>${esc(noYear(q.x.t.length > 28 ? q.x.t.split(/[:,.] /)[0] : q.x.t))}</span><b>${pct(q.p)}%</b></span></button>`).join('') + (cur.length ? '<button class="nx" data-act="more">Другие</button>' : '');
}
const imdb = x => x.im ? [x.im, 'IMDb'] : x.id[0] === 'a' && x.sc ? [x.sc, 'Shikimori'] : null, num = v => v.toFixed(1).replace('.', ',');
const gist = x => { const size = x.film ? dur(x.min) : x.k !== 'anime' && x.seasons > 1 ? pl(x.seasons, 'сезон', 'сезона', 'сезонов') : x.ep || x.all ? pl(x.ep || x.all, 'серия', 'серии', 'серий') : '', g = (x.g || []).slice(0, 3).join(', ').toLowerCase(); return `<p class="gist">${g ? `<b>${esc(cap1(g))}</b>` : ''}<span>${cap1([kindName(x), x.y, size, x.dub === 'maybe' ? 'озвучку проверь' : ''].filter(Boolean).join(', '))}</span></p>`; };
const two = (n, label, x, small = '') => { const r = imdb(x); return `<div class="two"><p><b>${n}</b> <span>${label}${small ? `<small>${small}</small>` : ''}</span></p>${r ? `<p><b>${num(r[0])}</b> <span>${r[1]}</span></p>` : ''}</div>`; };
const brief = x => { const size = x.film ? dur(x.min) : x.ep || x.all ? pl(x.ep || x.all, 'серия', 'серии', 'серий') : ''; return `${kindName(x)}${size ? ', ' + size : ''}${slow(x) ? ', ' + start(x)[0] : ''}${x.dub === 'maybe' ? ', озвучку проверь' : ''}`; };
function facts(x, ps, chances) {
  const w = why(x, M(ui.who[0]), byId), [dc, dt] = dub(x), bill = [], b = (l, v) => bill.push(`<i>${l}</i> ${v}`);
  if (ps.length > 1) b('шансы', ps.map((p, j) => `${esc(p.name)} ${pct(chances[j])}%`).join(', '));
  if (w.good.length) b('близко к', w.good.map(g => esc(g.t)).join(' <i>и</i> ')); if (w.up.length) b('за тебя', w.up.join(', ')); if (dc === 'ok') { const d = dt.replace(/^Озвучка есть: /, ''); b(d === dt ? 'язык' : 'озвучили', esc(d === dt ? dt.replace('Русская озвучка подтверждена', 'есть русская озвучка') : d)); }
  return `<p class="bill">${bill.join(' ')}</p>${start(x) ? `<p><b>Начало.</b> ${start(x)[1]}${x.gw ? ': ' + esc(x.gw[0].toLowerCase() + x.gw.slice(1)) : ''}.</p>` : ''}${lead(x) ? `<p><b>Герои.</b> ${lead(x)}.</p>` : ''}${w.risk.length ? `<p><b>Риск.</b> ${esc(w.risk.join(' '))}</p>` : ''}${dc === 'ok' ? '' : `<p><b>Озвучка.</b> ${esc(dt.replace(/^Озвучка почти/, 'Почти').replace(/^Озвучку проверь: не/, 'Не'))}. <a href="https://www.google.com/search?q=${encodeURIComponent(x.t + ' ' + (x.y || '') + ' русская озвучка')}" target="_blank" rel="noopener">Проверить</a></p>`}${x.film && !(x.lo > 1) ? '' : `<p>${x.film ? '' : esc(cap1(meta(x))) + '.'}${x.lo > 1 ? ' Тайтл редкий, знаю его только по описанию, поэтому прогноз грубее.' : ''}</p>`}`;
}
const manLine = h => `<p class="got"><b>${esc(h.all[0].name)}</b>${people.role(h.all[0]) ? ', ' + people.role(h.all[0]) : ''}${ui.got ? '. Ещё понял: ' + esc(ui.got) : ''}. <button class="txt" data-act="person" data-v="${h.all[0].i}">Все работы: ${h.all[0].n}</button>${h.all.slice(1, 3).map(p => ` <button class="txt" data-act="whoq" data-v="${p.i}">${esc(p.name)}</button>`).join('')}</p>`;
const picking = () => { const e = $('#res'); e?.classList.toggle('fil', !!ui.words && cur.length > 0); e?.classList.toggle('dim', !!ui.words || (ui.text && ui.named?.length > 0) || !cur.length); }; // пока выбирают фильтры, описание не мешает: внизу видно, что нашлось
async function drawShow() {
  picking();
  const q = cur[at], box = $('#show'), pals = ui.who.filter(i => i !== ui.me).map(i => P(i).name), got = (pals.length ? `<p class="got duo"><b>Вместе: ты и ${esc(pals.join(', '))}.</b> <button class="txt" data-act="solo">Только для меня</button></p>` : '') + (ui.man ? manLine(ui.man) : ui.text ? (ui.named.length ? `<div class="named"><p>${ui.named.length > 1 ? 'Нашёл по названию:' : 'Вот он:'}${ui.alt ? ' ' + ui.alt.all.slice(0, 2).map(p => `<button class="txt" data-act="person" data-v="${p.i}">${esc(p.name)}</button>`).join(' ') : ''}</p><div class="nms">${ui.named.map(x => { const r = P().ratings[x.id]?.s; return `<button class="nm" data-act="title" data-v="${x.id}" data-still="${x.id}">${scene(x, 'small')}<span><b>${esc(noYear(x.t))}</b><small>${[x.y, kindName(x), r ? 'твоя оценка ' + mark(r) : watched(P(), x.id) ? 'ты смотрел' : ''].filter(Boolean).join(', ')}</small></span></button>`; }).join('')}</div></div>` : '') + `<p class="got">${ui.named.length && !ui.got ? 'А по твоему вкусу:' : ui.got ? 'Понял так: ' + esc(ui.got) : 'Не разобрал запрос, показываю по твоему вкусу. Попробуй словами: умное, без романтики, как «Наруто».'}</p>` : '');
  if (!q && ui.man) { box.innerHTML = `${got}<h1 class="lock" id="lock">Нового нет</h1><p class="pt">${ui.got ? 'Под такие условия у этого человека ничего не нашлось.' : 'Остальное ты уже видел или это продолжения. Весь список по кнопке выше.'}</p>`; $('#big').innerHTML = ''; $('#tabs3').innerHTML = ''; paint(document.body, { f: '#111', i: '#fff', p: '#fff' }); return lockup(); }
  if (!q) { box.innerHTML = `${got}<h1 class="lock" id="lock">Пусто</h1><p class="pt">Под такой запрос ничего нет${ui.hidden.size ? ', либо всё уже показал' : ''}.</p><div class="acts">${cta('Сбросить условия', 'reset')}</div>`; $('#big').innerHTML = ''; $('#tabs3').innerHTML = ''; paint(document.body, { f: '#111', i: '#fff', p: '#fff' }); return lockup(); }
  const x = q.x, ps = ui.who.map(P), w = why(x, M(ui.who[0]), byId), long = x.t.length > 34 && x.t.includes(': '), main = long ? x.t.slice(0, x.t.indexOf(': ')) : noYear(x.t), c = await tone(x); if (q !== cur[at] || !$('#show')) return;
  paint(document.body, c); $('#res').style.setProperty('--k', c.k); $('meta[name="theme-color"]').content = c.f;
  const big = main.length > 26 ? 'l3' : main.length > 13 ? 'l2' : '';
  box.innerHTML = `${got}<div class="ttl">${SLOT.includes(q.slot) ? `<p class="slot">${q.slot}</p>` : ''}<h1 class="lock ${big}" id="lock" aria-label="${esc(x.t)}">${esc(main)}</h1>${long ? `<p class="subt">${esc(x.t.slice(main.length + 2))}</p>` : ''}</div>
    ${gist(x)}<p class="pt"><span>${esc(x.p || x.d)}&ensp;</span><button class="tvl" data-act="title" data-v="${x.id}">Трейлер и каст</button></p>
    <div class="bot">${two(pct(q.p) + '%', ps.length > 2 ? 'зайдёт всем' : ps.length > 1 ? 'зайдёт обоим' : 'зайдёт тебе', x, ps.length > 1 ? ps.map((p, j) => `${p.id === ui.me ? 'ты' : esc(p.name)} ${pct(q.ps[j])}%`).join(', ') : '')}
    <div class="acts">${cta('Буду смотреть', 'watch', x.id)}${cta('Уже смотрел', 'seen', x.id, 'alt')}<button class="txt" data-act="fold" data-v="nope" aria-expanded="false">Не подходит</button></div></div>
    <div class="ws fold" id="nope" hidden>${[['Не сегодня', 'later'], ['Не моё', 'no'], ['Мрачно', 'D'], ['Медленно', 'P'], ['Длинно', 'long'], ['Нет озвучки', 'dub']].map(a => chip(a[0], false, 'skip', x.id + '|' + a[1])).join('')}</div>`;
  screen(x); drawNext(); clearTimeout(soon); soon = setTimeout(() => { if (q === cur[at]) info(x.id).catch(() => {}); cur.forEach(o => { const u = still(o.x, 'medium'); if (u) new Image().src = u; }); }, 900); // карточка и соседние кадры откроются сразу
  tint(box); lockup();
}
// новый кадр ложится поверх старого, старый потом убираем
function screen(x) {
  const b = $('#big'); if (b.dataset.id === x.id && b.firstChild) return; b.dataset.id = x.id;
  const e = document.createElement('button'); e.className = 'fr'; e.dataset.act = 'title'; e.dataset.v = x.id; e.setAttribute('aria-label', x.t + ': трейлер, сюжет, каст'); e.tabIndex = -1; e.append(frame(x)); b.append(e); setTimeout(() => { while (b.firstChild && b.lastChild === e && b.firstChild !== e) b.firstChild.remove(); }, 600);
}
const SLOT = ['Попробовать новое', 'Покороче, на вечер-два'];
const cap1 = t => t[0].toUpperCase() + t.slice(1);
// Длинное название или низкое окно: сначала прячем описание, потом мельчим название, чтобы кнопки остались на экране
const shade = () => { const r = $('#res'), s = $('#show'); if (r && s) r.style.setProperty('--t', Math.round(r.getBoundingClientRect().bottom - s.getBoundingClientRect().top) + 'px'); };
async function lockup() {
  const e = $('#lock'), box = $('#show'); if (!e || !e.clientWidth) return; try { await document.fonts.load('700 60px Jost', 'Яй'); } catch {} if (!e.isConnected) return;
  const nope = $('#nope'), over = () => document.documentElement.scrollHeight - innerHeight - (nope && !nope.hidden ? nope.offsetHeight : 0) > 1; box.classList.remove('tight'); e.style.fontSize = '';
  let s = parseFloat(getComputedStyle(e).fontSize); const s0 = s, cut = k => { while ((over() || e.scrollWidth > box.clientWidth) && s > s0 * k && s > 25) e.style.fontSize = (s *= .94) + 'px'; }; if (ui.words) return;
  cut(.74); if (over()) { box.classList.add('tight'); cut(.5); }
  shade();
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(lockup, 120); });
const step = d => { if (cur.length) { at = (at + d + cur.length) % cur.length; drawShow(); } };
addEventListener('keydown', e => { if (view() === 'pick' && !sheet.open && !e.target.matches('input')) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); } });
let sx = null, sy; addEventListener('touchstart', e => { sx = e.target.closest('#res') && !e.target.closest('.req, .ws, .nm') ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true }); addEventListener('touchend', e => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50 && Math.abs(e.changedTouches[0].clientY - sy) < 60) step(d < 0 ? 1 : -1); });

// ——— экран «Каталог» ———
const CAT0 = () => ({ q: '', on: { mine: { new: 1 } }, sort: [['p', -1]] });
ui.cat = { ...CAT0(), ...(ls.get('cat2', null) || (t => t ? { on: { mine: { new: 1 }, type: t } } : {})(ls.get('cat', {}).on?.type)), q: '' }; let found = [], shown = 0;
const joint = ps => ps.length > 1 ? .7 * Math.min(...ps) + .3 * ps.reduce((a, b) => a + b) / ps.length : ps[0];
const ctx = asked => { const ms = ui.who.map(i => M(i)), ps = ui.who.map(P); ms.forEach(m => m.warm(cat)); const st = stories(cat, ps); return { told: x => st.has(x.fam), ban: x => banned(x, ps, asked), now: new Date().getFullYear(), p: x => joint(ms.map(m => m.predict(x).p)), sd: x => ms[0].predict(x).sd, seen: x => ps.some(p => watched(p, x.id)), watch: x => ps.some(p => p.watch[x.id]), skip: x => ps.some(p => p.skip[x.id] && p.skip[x.id].why !== 'seen'), mine: x => P().ratings[x.id]?.s || null }; };
function viewCat() {
  ui.so = null;
  app.innerHTML = `<section class="page cat"><form class="ask find" data-form="cat"><input id="cq" value="${esc(ui.cat.q)}" autocomplete="off" enterkeyhint="search" placeholder="Название, режиссёр или актёр" aria-label="Поиск по названию, режиссёру или актёру"></form>
    <div class="ws secs" id="secs"></div><div class="ctls" id="ctls"></div><div class="spick" id="spick" hidden></div><div class="filters" id="filters" hidden></div><div class="foundbar" id="fbar"></div><div class="shelf" id="wall"></div><div id="end"></div></section>`;
  drawCat(true); new IntersectionObserver(e => { if (e.some(q => q.isIntersecting)) moreCat(); }, { rootMargin: '900px' }).observe($('#end'));
}
// «Сначала …»: одно нажатие — и готово. Второе условие есть, но спрятано внутрь
function drawPick() {
  const e = $('#spick'), i = ui.so ?? null, st = ui.cat.sort; e.hidden = i === null; if (e.hidden) { e.innerHTML = ''; return; }
  const row = L => `<div class="ws">${L.filter(w => !i || w[1] !== st[0][0]).map(w => chip(w[0], st[i]?.[0] === w[1] && st[i][1] === w[2], 'spick', w[1] + '|' + w[2])).join('')}</div>`;
  e.innerHTML = `<h3>${i ? 'Потом' : 'Сначала'}</h3>${row(WAYS)}<h3>По настроению</h3>${row(MOODWAYS)}<div class="acts">${i ? `${st[1] ? '<button class="txt" data-act="sdel">Убрать второе условие</button>' : ''}` : `<button class="txt" data-act="sopen" data-v="1">${st[1] ? 'Второе условие: ' + wayName(st[1]) : 'Добавить второе условие'}</button>`}<button class="txt" data-act="sopen" data-v="${i}">Закрыть</button></div>`;
}
const NOUN = { film: ['фильм', 'фильма', 'фильмов'], anime: ['аниме', 'аниме', 'аниме'], series: ['сериал', 'сериала', 'сериалов'], toon: ['мультфильм', 'мультфильма', 'мультфильмов'], '': ['вариант', 'варианта', 'вариантов'] };
const MINE = { new: n => n % 10 === 1 && n % 100 !== 11 ? ', который ты не смотрел' : ', которые ты не смотрел', seen: () => ' из просмотренного', more: () => ' из продолжений виденного', watch: () => ' — смотришь сейчас', skip: () => ' из отложенного' };
function drawCat(controls) {
  const st = ui.cat, c = ctx(new Set(Object.keys(st.on.type || {}))); const { who, alt } = man(st.q);
  if (who) { const ids = new Set(people.works(who.all[0])), l = query(cat.filter(x => ids.has(x.id)), { ...st, q: '', on: { ...st.on, mine: {} } }, { ...c, ban: null }); found = [...l.filter(x => !c.seen(x)), ...l.filter(c.seen)]; } else found = query(cat, st, c);
  const wide = !!st.q.trim(); shown = 0; ls.set('cat2', { on: st.on, sort: st.sort });
  const ty = Object.entries(st.on.type || {}).filter(e => e[1]), type = ty.length === 1 && ty[0][1] > 0 ? ty[0][0] : '', mine = Object.keys(st.on.mine || {}).find(k => st.on.mine[k] > 0), n = count({ ...st.on, type: {}, mine: {} }), num = k => k.toLocaleString('ru');
  if (controls) {
    $('#secs').innerHTML = [['', 'Всё'], ...GROUPS[0].o].map(o => chip(o[1], type === o[0], 'sec', o[0])).join('');
    $('#ctls').innerHTML = `<button class="ctl" id="sortb" data-act="sopen" data-v="0" aria-expanded="${ui.so != null}" aria-controls="spick"><span>Сначала</span> ${wayName(st.sort[0])}${st.sort[1] ? `, <span>потом</span> ${wayName(st.sort[1])}` : ''}</button><button class="ctl" data-act="cfil" aria-expanded="${!!ui.cfil}" aria-controls="filters">Фильтры${n ? ': ' + n : ''}</button>`; drawPick();
    const ok = useful(cat, type, c), e = $('#filters'); e.hidden = !ui.cfil;
    const grp = g => { const o = g.r.filter(([k, q]) => ok.has(k + '|' + q[0]) || st.on[k]?.[q[0]]); return o.length < 2 && !o.some(([k, q]) => st.on[k]?.[q[0]]) ? '' : `<div class="fg"><h3>${g.t}</h3><div class="ws">${o.map(([k, q]) => { const v = st.on[k]?.[q[0]]; return chip(q[1], g.minus ? v < 0 : v > 0, 'cf', `${k}|${q[0]}${g.minus ? '|-' : ''}`); }).join('')}</div></div>`; };
    e.innerHTML = ui.cfil ? PANEL.filter(g => !g.fine).map(grp).join('') + `<button class="txt fine" data-act="cfine" aria-expanded="${!!ui.fine}">${ui.fine ? 'Свернуть тонкую настройку' : 'Тонкая настройка: ощущения, герои, озвучка, чего не надо'}</button>` + (ui.fine ? PANEL.filter(g => g.fine).map(grp).join('') : '') + '<div class="cshow"><button class="go" data-act="cfil" id="cshow"></button></div>' : '';
  }
  if ($('#cshow')) $('#cshow').textContent = found.length ? 'Показать ' + num(found.length) : 'Ничего нет';
  const on = GROUPS.flatMap(g => g.id === 'type' || g.id === 'mine' ? [] : g.o.filter(o => st.on[g.id]?.[o[0]]).map(o => `<button class="tag" data-act="cfx" data-v="${g.id}|${o[0]}" aria-label="Убрать условие ${esc(o[1])}">${st.on[g.id][o[0]] < 0 ? 'без: ' : ''}${o[1].toLowerCase()} ×</button>`)).join(''), w = NOUN[type], k = found.length;
  $('#fbar').innerHTML = who ? `<p><b class="nmb">${esc(who.all[0].name)}</b> ${[people.role(who.all[0]), pl(k, 'работа', 'работы', 'работ')].filter(Boolean).join(', ')}</p>${who.all.slice(1, 4).map(p => `<button class="txt" data-act="catq" data-v="${p.i}">${esc(p.name)}</button>`).join('')}` : wide ? k ? `<p><b>${num(k)}</b> по названию, во всей базе</p>${(alt?.all || []).slice(0, 2).map(p => `<button class="txt" data-act="person" data-v="${p.i}">${esc(p.name)}</button>`).join('')}` : '' : `<p><b>${num(k)}</b> ${pl(k, ...w).replace(/^\d+ /, '')}${mine ? MINE[mine](k) : ''}</p>${on}${k > 1 ? '<button class="txt" data-act="lucky">Выбери за меня</button>' : ''}${n || st.sort.length > 1 || mine !== 'new' ? '<button class="txt" data-act="creset">Сбросить</button>' : ''}`;
  $('#wall').innerHTML = found.length ? '' : `<p class="none">${st.q.trim() ? 'Ни названия, ни человека с таким именем в базе нет. Фильм или сериал можно добавить на экране «Оценки».' : 'Под такое сочетание ничего нет. Убери одно из условий.'}</p>`; moreCat();
}
function moreCat() {
  const w = $('#wall'); if (!w || shown >= found.length) return; const c = ctx(), part = found.slice(shown, shown += 48), t = document.createElement('template');
  t.innerHTML = part.map(x => won(x, c, label(ui.cat, x, c))).join(''); tint(t.content); w.append(t.content);
}
function won(x, c, more = '') { const l = c.mine(x) ? 'твоя оценка' : c.seen(x) ? 'ты смотрел' : more; return `<button class="tile" data-act="title" data-v="${x.id}" data-c="${x.id}">${poster(x)}<span class="tx"><b>${mark(c.mine(x)) || pct(c.p(x)) + '<i>%</i>'}</b><span>${esc(x.t)}<small>${esc([x.y, brief(x).split(',')[0], l].filter(Boolean).join(', '))}</small></span></span></button>`; }
// все работы человека: сначала то, что ты не видел, и что скорее зайдёт
function openPerson(p) {
  const c = ctx(), back = behind(); open = '@' + p.i; ed = null; const L = [['dir', 'Режиссёр'], ['own', 'Автор'], ['cast', 'Роли']].map(([k, t]) => [t, people.works(p, k).filter(i => byId.has(i) && !(k === 'own' && people.works(p, 'dir').includes(i))).map(i => byId.get(i)).sort((a, b) => c.seen(a) - c.seen(b) || (c.seen(a) ? (c.mine(b) || 0) - (c.mine(a) || 0) : c.p(b) - c.p(a)))]).filter(a => a[1].length);
  sheet.innerHTML = `<div class="sh man"><div class="hd">${back}<button class="x" data-act="close">Закрыть</button></div><h2>${esc(p.name)}</h2>${L.map(([t, l]) => `<section class="blk"><h3>${t}: ${l.length}</h3><div class="shelf">${l.map(x => won(x, c)).join('')}</div></section>`).join('')}</div>`; tint(sheet); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
const behind = () => { const b = trail.at(-1); return !b ? '' : `<button class="txt" data-act="back">${b[0] === '@' ? 'Назад: ' + esc(people.byI(+b.slice(1)).name) : 'Назад к ' + qt(byId.get(b).t)}</button>`; };
const step2 = id => { if (sheet.open && open && open !== id) trail.push(open); else if (!sheet.open) trail = []; };
// С чего начинать историю: идём по предыдущим частям до самой первой
const first = x => { for (let i = 0; i < 40 && byId.has(x.pre); i++) x = byId.get(x.pre); return x; };
const INFO = new Map(), info = id => { if (!INFO.has(id)) { const j = api('/api/more/' + id); INFO.set(id, j); j.then(d => { if (d.err.length) INFO.delete(id); }, () => INFO.delete(id)); } return INFO.get(id); };
let open = null, trail = [];
// части одной истории по порядку и то, что стоит рядом по ощущениям и зрителям
const parts = x => x.fam ? cat.filter(y => y.fam === x.fam && !y.rec).sort((a, b) => (a.y || 9999) - (b.y || 9999) || a.id.localeCompare(b.id)) : [];
// «Похожее» посчитано заранее (tools/like.mjs): первая буква — чем похоже, дальше номер тайтла
const WHYL = { r: 'тот же автор', t: 'похожая тема', v: 'любят те же зрители', m: 'то же настроение', g: 'тот же жанр' };
const kins = new Map(), kin8 = async id => { if (!kins.has(id)) kins.set(id, await api('/api/like/' + id).catch(() => [])); return kins.get(id); };
const alike = async x => { const c = ctx(new Set([kind(x)])), ok = y => y && y.id !== x.id && !y.pre && !y.rec && !(x.fam && y.fam === x.fam) && !c.ban(y), g = new Set(x.g || []), l = (await kin8(x.id)).map(i => [byId.get(i.slice(1)), i[0] === 'r' && x.film ? 'тот же режиссёр' : WHYL[i[0]]]).filter(a => ok(a[0]));
  return (l.length > 3 ? l : cat.filter(y => ok(y) && kind(y) === kind(x)).map(y => [y, 1.6 * sameTaste(x, y) + (g.size ? 1.8 * (y.g || []).filter(q => g.has(q)).length / Math.max(g.size, (y.g || []).length) : 0) + .004 * (y.pop ?? 0)]).sort((a, b) => b[1] - a[1]).map(a => [a[0], ''])).slice(0, 6); };
function openTitle(id) {
  const x = byId.get(id), c = ctx(), ps = ui.who.map(P), r = P().ratings[id], seen = watched(P(), id), kin = x.fam && Object.entries(P().ratings).map(([i, q]) => ({ id: i, s: q.s, t: byId.get(i)?.t, f: byId.get(i)?.fam })).find(q => q.f === x.fam && q.s && q.id !== id), head = first(x), L = parts(x); ed = null; open = id;
  const back = behind();
  sheet.innerHTML = `<div class="sh film" data-still="${x.id}"><div class="hero" id="hero"><div class="hd">${back}<button class="x" data-act="close">Закрыть</button></div><div><h2>${esc(noYear(x.t))}</h2>${gist(x)}</div></div><div class="shb"><p class="pt">${esc(x.p || x.d)}</p>${x.rec ? '<p>Это нарезка сериала, лучше смотреть сам сериал.</p>' : ''}${!seen && kin ? `<p>Это та же история, что ${qt(kin.t)}, у тебя ${mark(kin.s)}. Если уже смотрел, отметь.</p>` : x.pre === 'нет' ? '<p>Это продолжение, начала истории в базе нет.</p>' : ''}${!kin && head !== x ? `<p>Это продолжение, начинать с <button class="txt" data-act="title" data-v="${head.id}">${qt(head.t)}</button></p>` : ''}${r?.s ? two(mark(r.s), 'твоя оценка', x) : seen ? two('✓', 'смотрел, без оценки', x) : two(pct(c.p(x)) + '%', ps.length > 2 ? 'зайдёт всем' : ps.length > 1 ? 'зайдёт обоим' : 'зайдёт тебе', x)}
    <div class="acts">${r?.s ? cta('Изменить оценку', 'rate', id) : seen ? `${cta('Поставить оценку', 'rate', id)}<button class="txt" data-act="unseen" data-v="${id}">Не смотрел</button>` : `${cta('Буду смотреть', 'watch', id)}${cta('Уже смотрел', 'seen', id, 'alt')}<button class="txt" data-act="skip" data-v="${id}|no">Не моё</button>`}${mates.button(id)}</div><div id="adv" class="adv" hidden></div>${mates.extra(id)}
    <div id="mTop" class="mblk">${card.waiting}</div>
    <section class="blk det"><h3>Почему тебе</h3>${facts(x, ps, ps.map((_, i) => M(ui.who[i]).predict(x).p))}</section>
    <div id="mCast" class="mblk"></div>
    ${L.length > 1 ? `<section class="blk"><h3>Вся история по порядку</h3><ol class="parts">${L.map((y, i) => `<li ${i > 5 && y !== x ? 'hidden' : ''} ${y === x ? 'aria-current="true"' : ''}><button data-act="title" data-v="${y.id}">${esc(y.t)}</button><small>${[y.y, kindName(y), P().ratings[y.id]?.s ? 'твоя ' + mark(P().ratings[y.id].s) : watched(P(), y.id) ? 'смотрел' : ''].filter(Boolean).join(', ')}</small></li>`).join('')}</ol>${L.length > 6 ? '<button class="txt" data-act="allparts">Все части: ' + L.length + '</button>' : ''}</section>` : ''}
    <section class="blk"><h3>Похожее</h3><div class="shelf six" id="mLike"></div></section></div></div>`;
  $('#hero').prepend(frame(x)); tone(x).then(c => { if (open === x.id) $('#hero')?.style.setProperty('--k', c.k); }); tint(sheet); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; fill(x); alike(x).then(l => { const e = $('#mLike'); if (open !== x.id || !e) return; e.innerHTML = l.map(([y, why]) => tile(y, P().ratings[y.id], 'title', y.id, why)).join(''); tint(e); });
}
async function fill(x) {
  let d = null; try { d = await info(x.id); } catch {} if (open !== x.id || !$('#mTop')) return; // пока ждали, открыли другое
  $('#mTop').innerHTML = d ? card.trailer(x, d) + card.about(x, d) : card.failed(x); $('#mCast').innerHTML = d ? card.cast(x, d) + card.shots(x, d) : '';
}

// ——— экран «Вкус» ———
function viewTaste() {
  const m = M(), p = P(), sw = Object.keys(S.profiles).length > 1 ? `<div class="ws">${Object.values(S.profiles).map(q => chip(q.name, q.id === ui.me, 'me', q.id)).join('')}</div>` : '';
  app.innerHTML = `<section class="page">${sw ? `<div class="ph">${sw}</div>` : ''}
    ${m.n < 5 ? `<div class="start"><p>Пока оценок мало. Отметь, что видел, и подбор заработает.</p>${cta('Отметить виденное', 'grid')}</div>` : ''}
    <div class="deck" id="deck"></div>
    <div class="sum"><h1 id="say"></h1><div class="ban"><h3>Не предлагать</h3><div class="ws">${BANS.map(b => chip(b[1], P().meta[b[0]], 'ban', b[0])).join('')}</div></div><div class="acts"><button class="txt" data-act="fold" data-v="knobs" aria-expanded="false">Подправить руками</button><button class="txt" data-act="fold" data-v="acc" aria-expanded="false">Насколько ты меня знаешь</button></div>
    <section class="fold" id="knobs" hidden></section><section class="fold acc" id="acc" hidden></section></div></section>`;
  drawDeck(true); drawKnobs(); drawAcc();
}
function drawDeck(fresh) {
  if (fresh || !ui.q) ui.q = question(M(), P(), cat, byId, ui.qn, known);
  const q = ui.q, d = $('#deck'), foot = `<span>${ui.delta ? 'Сдвинулось: ' + esc(ui.delta) : 'Каждый ответ сразу меняет подбор'}</span><button class="txt" data-act="qskip">${ui.q?.kind === 'detail' ? 'Ничего из этого' : 'Пропустить'}</button>`;
  if (!q) { d.innerHTML = '<h2>Вопросы кончились</h2><p>Дальше вкус уточняют оценки.</p>'; return; }
  const pan = (v, x, t, cap) => `<button class="pan" data-act="ans" data-v="${v}" ${x ? `data-still="${x.id}"` : ''}>${scene(x)}<span><b>${t}</b>${cap ? `<small>${cap}</small>` : ''}</span></button>`;
  d.removeAttribute('data-c'); d.removeAttribute('style');
  if (q.kind === 'duel') { const [A, B] = samples(q, cat, k => !P().meta['no:' + k]); d.innerHTML = `<h2>Что тебе ближе?</h2><div class="pans">${pan(1, A, esc(q.ta), 'например, ' + esc(A.t))}${pan(-1, B, esc(q.tb), 'например, ' + esc(B.t))}</div><div class="df"><button class="txt" data-act="ans" data-v="0">Одинаково</button><button class="txt" data-act="ans" data-v="none">Ничего из этого</button>${foot}</div>`; }
  else if (q.kind === 'pair') d.innerHTML = `<h2>Что включил бы раньше?</h2><div class="pans">${[[1, q.a], [-1, q.b]].map(([v, x]) => pan(v, x, esc(x.t), esc(x.p || meta(x)))).join('')}</div><div class="df"><button class="txt" data-act="ans" data-v="0">Одинаково</button><button class="txt" data-act="ans" data-v="none">Ничего из этого</button>${foot}</div>`;
  else { const x = q.x, seen = q.kind === 'seen', off = !seen && Math.abs(q.y - q.m) > .9, hi = q.y >= 7, L = (id, t) => `<div class="ws" id="${id}">${aspects(x, t, new Set(), 'dchip')}</div>`; d.dataset.c = x.id;
    d.innerHTML = `<div class="one">${poster(x, '', true)}<div>${seen ? `<h2>Смотрел ${qt(x.t)}?</h2><p>${esc(x.p || meta(x))}</p><div class="verd">${[[10, 'Огонь'], [8, 'Зашло'], [6, 'Так себе'], [4, 'Не зашло'], [0, 'Не видел']].map(a => `<button data-act="ans" data-v="${a[0]}">${a[1]}</button>`).join('')}</div>`
      : `<h2>${qt(x.t)} — ${mark(q.y)}. ${hi ? 'Что зацепило?' : 'Что не так?'}</h2><p>${off ? `По остальным оценкам я ждал ${q.m.toFixed(1).replace('.', ',')}, то есть ${q.y > q.m ? 'недооценил' : 'переоценил'}. Подскажи, в чём дело.` : 'Одного-двух пунктов хватит.'}</p>${L('dp', hi ? PLUS : MINUS)}<button class="txt" data-act="reveal">${hi ? 'А что не понравилось?' : 'Что всё-таки понравилось?'}</button>${L('dm', hi ? MINUS : PLUS).replace('class="ws"', 'class="ws" hidden')}${cta('Готово', 'ans', 'detail')}`}</div></div><div class="df">${foot}</div>`; }
  tint(d.parentElement);
}
function verdict(you) {
  const m = M();
  const o = m.weights.map((w, i) => [TRAITS[i], w.w]).sort((a, b) => b[1] - a[1]), up = o.slice(0, 3).filter(a => a[1] > .1), dn = o.slice(-2).reverse().filter(a => a[1] < -.1), many = !you && Object.keys(S.profiles).length > 1 ? P().name + ' любит' : 'Ты любишь', acc = t => ({ интрига: 'интригу', романтика: 'романтику', мрачность: 'мрачность', постановка: 'красивую постановку', крючок: 'крючок с первой серии', странность: 'странное', 'герой в центре': 'когда всё держится на одном герое' })[t] || t;
  const up2 = up.map(a => acc(a[0])).sort((a, b) => a.startsWith('когда') - b.startsWith('когда')).join(', '); return up.length ? `${many}${up2.startsWith('когда') ? ',' : ''} ${up2}.${dn.length ? ` ${dn.length > 1 ? 'Мешают' : 'Мешает'} ${dn.map(a => a[0]).join(' и ')}.` : ''}` : 'Пока не знаю, что тебе заходит.';
}
function drawKnobs() {
  const m = M(), t = P().traits; $('#say').textContent = verdict();
  $('#knobs').innerHTML = '<p class="sub">Чем крупнее слово, тем сильнее цепляет. Зачёркнутое мешает.</p>' + TRAITS.map((n, i) => ({ n, i, w: m.weights[i].w })).sort((a, b) => b.w - a.w).map(({ n, i, w }) => `<div class="knob ${w < -.15 ? 'neg' : ''}"><label for="k${i}" style="--w:${Math.max(0, Math.min(1, (w + .3) / 1.6)).toFixed(2)}">${n}</label><input id="k${i}" type="range" min="-2" max="2" step="0.1" value="${Math.max(-2, Math.min(2, w)).toFixed(1)}" data-knob="${i}" style="--v:${(Math.max(-2, Math.min(2, w)) + 2) / 4}" aria-valuetext="${w > .15 ? 'нравится' : w < -.15 ? 'мешает' : 'всё равно'}">${t[i] !== undefined ? `<button class="txt" data-act="auto" data-v="${i}">вернуть</button>` : `<span>${w > .45 ? 'очень да' : w > .15 ? 'да' : w < -.45 ? 'очень нет' : w < -.15 ? 'нет' : 'всё равно'}</span>`}</div>`).join('');
}
function drawAcc() {
  const m = M(), p = P(), l = m.n > 4 ? m.loo() : [], mae = l.length ? l.reduce((a, o) => a + Math.abs(o.y - o.m), 0) / l.length : 0, det = Object.values(p.ratings).filter(r => r.plus?.length || r.minus?.length).length, c = m.cal;
  const j = Object.entries(p.ratings).filter(([id, r]) => r.pred && byId.has(id)).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 8);
  $('#acc').innerHTML = `<h2>Насколько я тебя знаю</h2>${l.length ? `<p class="mae">±${mae.toFixed(1).replace('.', ',')}<small>балла — средний промах, когда я прячу твою оценку и угадываю её по остальным</small></p>` : '<p>Нужно хотя бы пять оценок, тогда смогу себя проверить.</p>'}
    <ul class="nums"><li><b>${m.n}</b> ${pl(m.n, 'оценка', 'оценки', 'оценок').replace(/^\d+ /, '')}</li><li><b>${det}</b> с деталями</li><li><b>${Object.keys(p.pairs).length}</b> ${pl(Object.keys(p.pairs).length, 'ответ', 'ответа', 'ответов').replace(/^\d+ /, '')}</li></ul>
    <h3>Прогнозы и жизнь</h3>${c.n ? `<p>Угадал «зайдёт или нет» ${c.hit} из ${c.n}.${Math.abs(c.bias) > .25 ? ` Я ${c.bias > 0 ? 'занижал' : 'завышал'} и уже поправился.` : ''}</p><ul class="log">${j.map(([id, r]) => `<li><span>${esc(byId.get(id).t)}</span><em>ждал ${r.pred.m.toFixed(1).replace('.', ',')}</em><b class="${Math.abs(r.s - r.pred.m) < 1.2 ? 'ok' : 'miss'}">${mark(r.s)}</b></li>`).join('')}</ul>` : '<p>Здесь появится, что я обещал и что ты поставил на деле. Каждый промах поправляет следующие прогнозы.</p>'}`;
}

// ——— экран «Оценки» ———
const bare = () => Object.entries(P().skip).filter(([id, k]) => k.why === 'seen' && !P().ratings[id] && byId.has(id)).sort((a, b) => b[1].at - a[1].at).map(a => a[0]);
function viewRated() {
  if (ui.list === 'bare' && !bare().length) ui.list = 'all';
  const p = P(); app.innerHTML = `<section class="page rated"><form class="find ask" data-form="find"><input id="f" value="${esc(ui.find)}" autocomplete="off" enterkeyhint="search" placeholder="Что оценим? Аниме, сериал, фильм" aria-label="Поиск тайтла"></form><div id="found"></div>${waiting().length ? `<section class="how"><h2>Ну как?</h2><ul>${waiting().map(x => `<li data-c="${x.id}">${poster(x)}<div><b>${esc(noYear(x.t))}</b><div class="acts"><button class="txt" data-act="rate" data-v="${x.id}">Оценить</button><button class="txt" data-act="unwatch" data-v="${x.id}">Не включал</button></div></div></li>`).join('')}</ul></section>` : ''}
    <div class="ws tabs">${[['all', 'Все'], ['film', 'Фильмы'], ['anime', 'Аниме'], ['series', 'Сериалы'], ['toon', 'Мультфильмы'], ...(bare().length ? [['bare', 'Без оценки']] : [])].map(t => chip(t[1], ui.list === t[0], 'tab', t[0])).join('')}</div><button class="txt mark" data-act="grid">Отметить сразу много</button><div class="shelf" id="shelf"></div></section>`;
  tint(app); drawShelf(); drawFound();
}
function tile(x, r, act = 'rate', v = x.id, why = '') { return `<button class="tile" data-act="${act}" data-v="${esc(v)}" data-c="${x.id}">${poster(x)}<span class="tx">${r?.s ? `<b>${mark(r.s)}</b>` : ''}<span>${esc(x.t)}<small>${why ? why + (x.y ? ', ' + x.y : '') : r ? (r.plus?.length || r.minus?.length ? esc([...(r.plus || []).map(a => '+ ' + (topicOf(a) || a)), ...(r.minus || []).map(a => '− ' + (topicOf(a) || a))].slice(0, 3).join(', ')) : r.est ? 'балл примерный, поправь' : '') : esc([x.k === 'anime' ? 'аниме' : x.film ? 'фильм' : 'сериал', x.y].filter(Boolean).join(', '))}</small></span></span></button>`; }
function drawShelf() {
  const p = P(), L = Object.entries(p.ratings).map(([id, r]) => [byId.get(id), r]).filter(([x, r]) => x && (ui.list === 'all' || (ui.list === 'raw' ? !(r.plus?.length || r.minus?.length) : kind(x) === ui.list))).sort((a, b) => (b[1].at || 0) - (a[1].at || 0) || b[1].s - a[1].s);
  if (ui.list === 'bare') { $('#shelf').innerHTML = bare().map(i => tile(byId.get(i))).join(''); return tint($('#shelf')); }
  $('#shelf').innerHTML = L.length ? L.map(([x, r]) => tile(x, r)).join('') : '<p>Здесь пока пусто. Найди тайтл в поиске выше и поставь балл.</p>'; tint($('#shelf'));
}
let far = null;
function drawFound() {
  const box = $('#found'), q = ui.find.trim().toLowerCase().replace(/ё/g, 'е'); if (q.length < 2) { box.innerHTML = ''; return; }
  const by = man(q).who, loc = by ? people.works(by.all[0]).map(i => byId.get(i)).filter(Boolean).sort((a, b) => !!P().ratings[a.id] - !!P().ratings[b.id] || b.pop - a.pop).slice(0, 36) : byName(cat, q, { top: 12 });
  const web = far?.q === ui.find.trim() ? far.items.filter(x => !byId.has(x.id)) : null;
  box.innerHTML = `${by ? `<p><b>${esc(by.all[0].name)}</b>, ${people.role(by.all[0])}. Отметь, что видел.</p>` : ''}${loc.length ? `<div class="shelf">${loc.map(x => tile(x, P().ratings[x.id])).join('')}</div>` : `<p>В базе такого нет.</p>`}${web ? (web.length ? `<h3>Нашёл в сети</h3><div class="shelf">${web.map((x, i) => tile(x, null, 'addweb', i)).join('')}</div>` : `<p>${far.errors.length ? 'Поиск в сети не ответил, попробуй ещё раз.' : 'И в сети не нашёл. Проверь название.'}</p>`) + (far.errors.length && web.length ? '<p class="sub">Один из источников не ответил, список может быть неполным.</p>' : '') : `<button class="go" data-act="far">Искать в сети</button>`}`; tint(box);
}

// ——— окно оценки ———
let ed = null;
function openRate(id) { const x = byId.get(id), r = P().ratings[id] || {}; ed = { x, s: r.s || 0, plus: new Set(r.plus), minus: new Set(r.minus), drop: r.drop || 0, was: !!r.s, old: r }; drawRate(); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
// балл целиком в один тап, десятые рядом для тех, кому семёрки мало
const whole = () => Math.floor(ed.s + .001), tenth = () => Math.round((ed.s - whole()) * 10);
const CAP = ['', 'мимо', 'мимо', 'плохо', 'не зашло', 'слабо', 'так себе', 'нормально', 'зашло', 'очень зашло', 'шедевр'];
function drawRate() {
  const { x } = ed; sheet.innerHTML = `<div class="sh split" data-c="${x.id}">${poster(x, '', true)}<div class="shb"><button class="x" data-act="close">Закрыть</button><h2>${esc(x.t)}</h2>
    <div class="stars" role="group" aria-label="Оценка">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button data-act="score" data-v="${n}" aria-pressed="${whole() === n}">${n}</button>`).join('')}</div>${ed.s && ed.s < 10 ? `<div class="tenths" role="group" aria-label="Точнее, до десятых">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="tenth" data-v="${n}" aria-pressed="${tenth() === n}">${whole()},${n}</button>`).join('')}</div>` : ''}<p class="cap">${ed.s ? `<b>${mark(ed.s)}</b> ${CAP[whole()]}` : 'Насколько зашло?'}</p>
    ${ed.s ? (() => { const hi = ed.s >= 7, A = ['Что понравилось', PLUS, ed.plus, 'plus'], B = ['Что не понравилось', MINUS, ed.minus, 'minus'], [f, g] = hi ? [A, B] : [B, A], L = q => `<div class="ws">${aspects(x, q[1], q[2], q[3], ed.open?.has(q[3]))}</div>`;
      return `<h3>${f[0]}</h3>${L(f)}${g[2].size || ed.more ? `<h3>${g[0]}</h3>${L(g)}` : `<button class="txt" data-act="moreasp">${g[0]}?</button>`}${x.film || (hi && !ed.drop) ? '' : `<label class="drop">Бросил на серии <input type="number" id="drop" min="1" max="999" inputmode="numeric" value="${ed.drop || ''}"></label>`}`; })() : ''}
    <div class="acts">${ed.s ? cta('Сохранить', 'saverate') : ''}${!ed.was && P().skip[x.id]?.why === 'seen' ? `${ed.s ? '' : '<button class="txt" data-act="close">Оставить без оценки</button>'}<button class="txt" data-act="unseen" data-v="${x.id}">На самом деле не смотрел</button>` : ''}${ed.was ? `<button class="txt" data-act="unrate" data-v="${x.id}">Убрать оценку</button>` : ''}</div></div></div>`; tint(sheet);
}
async function saveRate() {
  if (!ed.s) return toast('Сначала поставь балл');
  const { x, old } = ed, pr = old.pred || (old.s ? null : (w => w ? { m: w.m, p: w.p } : (q => ({ m: +q.m.toFixed(2), p: +q.p.toFixed(3) }))(M().predict(x)))(P().watch[x.id]));
  const r = { s: ed.s, at: Date.now() }; if (ed.plus.size) r.plus = [...ed.plus]; if (ed.minus.size) r.minus = [...ed.minus]; if (ed.drop) r.drop = ed.drop; if (pr) r.pred = pr;
  ed.seen = false; const d = await save([{ c: 'ratings', k: x.id, v: r }, { c: 'watch', k: x.id, v: null }, ...(P().skip[x.id]?.why === 'seen' ? [{ c: 'skip', k: x.id, v: null }] : [])]); sheet.close();
  toast((pr && !old.s ? `Ждал ${pr.m.toFixed(1).replace('.', ',')}, ты поставил ${mark(ed.s)}. ` : 'Сохранил. ') + (d ? 'Сдвинулось: ' + d : '')); ui.delta = d; render(true);
}
// новый тайтл из сети: признаки прикидываем по жанрам, человек уточняет словами
function openAdd(x) {
  ed = { add: x, words: new Set() }; const guess = x.g.length > 0;
  sheet.innerHTML = `<div class="sh split">${poster(x)}<div class="shb"><button class="x" data-act="close">Закрыть</button><h2>${esc(x.t)}</h2><p class="mt">${esc(meta(x))}</p><p class="ds">${esc(x.d)}</p>
    <h3>Какое оно?</h3><p class="sub">${guess ? 'По жанрам я уже прикинул, но твои слова точнее.' : 'Отметь пару слов, чтобы оценка чему-то меня научила.'}</p><div class="ws">${DESCRIBE.map(a => chip(a[0], false, 'word', a[1])).join('')}</div><div class="acts">${cta('Добавить и оценить', 'doadd')}</div></div></div>`;
  sheet.showModal();
}

// ——— люди, телефон, знакомство ———
async function openPeople() {
  sheet.innerHTML = `<div class="sh"><button class="x" data-act="close">Закрыть</button><h2>Чей вкус открыт</h2><div class="ws">${Object.values(S.profiles).map(p => chip(p.name, p.id === ui.me, 'me', p.id)).join('')}</div>
    <form class="newp" data-form="newp"><input name="name" maxlength="24" placeholder="Имя нового человека" aria-label="Имя" required><button class="go">Добавить</button></form>
    ${WEB ? '<h3>Перенести или сохранить</h3><p class="sub">Оценки хранятся только в этом браузере. Сохрани копию, чтобы не потерять их или открыть на другом устройстве.</p><div class="acts"><button class="txt" data-act="dump">Сохранить копию</button><label class="txt">Загрузить копию<input type="file" id="rest" accept=".json,application/json" class="off"></label></div><p class="sub">Описания: Википедия (CC BY-SA), Shikimori, TVmaze. Трейлеры: YouTube.</p>' : '<h3>На телефоне</h3><div id="net"><p>Ищу адрес…</p></div>'}</div>`; if (!sheet.open) sheet.showModal(); if (WEB) return;
  try { const n = await api('/api/net'), e = $('#net'); if (e) e.innerHTML = n.url ? `<div class="qr">${n.qr ? `<img src="/api/qr.png?${Date.now()}" alt="QR-код с адресом сайта">` : ''}<p>Наведи камеру. Телефон должен быть в том же Wi-Fi, а Мак включён.<br><b>${esc(n.url)}</b></p></div>` : '<p>Мак не в сети. Подключись к Wi-Fi и открой это окно снова.</p>'; } catch { const e = $('#net'); if (e) e.innerHTML = '<p>Сервер не ответил.</p>'; }
}
const top3 = () => { const c = { need: {}, types: new Set(), kor: false, like: null, epMax: 0, minMax: 0, time: '' }; const l = rank(cat, [M()], [P()], c, new Set()), out = []; for (const q of l) { if (out.length > 2 || q.p < l[0].p - .12) break; if (!out.some(o => sameTaste(o.x, q.x) > .9)) out.push(q); } return out.length > 2 ? out : l.slice(0, 3); };
const greet = meet({ sheet, P, M, save, cat: () => cat, byId: () => byId, known: () => known, poster, scene, esc, qt, cta, chip, aspects, meta, tint, toast, say: () => verdict(true), top: top3, pct, done: () => { ui.q = null; ui.delta = ''; if (view() === 'pick') render(); else location.hash = 'pick'; } });

// ——— маршруты и действия ———
const ahead = premieres({ app, sheet, P, M, byId: () => byId, cat: () => cat, esc, qt, cta, chip, poster, scene, frame, gist, tint, tone, toast, save, pl, live: () => !!P() && view() === 'soon' });
const NAV = [['pick', 'Подбор'], ['cat', 'Каталог'], ['soon', 'Скоро'], ['taste', 'Вкус'], ['rated', 'Оценки']];
const view = () => { const h = location.hash.slice(1); return h === 'me' || NAV.some(n => n[0] === h) ? h : /^u=\w+$/.test(h) ? 'u' : 'pick'; };
const mates = club({ app, sheet, P, M, byId: () => byId, cat: () => cat, esc, qt, chip, cta, poster, tile, tint, toast, pct, pl, kind, render: k => render(k), own: id => own.some(x => x.id === id), open: id => { trail = []; openTitle(id); }, hello: () => greet.open(),
  dress: async x => { const v = location.hash; if (!x) return; const c = await tone(x); if (location.hash === v && ['me', 'u'].includes(view())) paint(document.body, c); }, // страница в цвет любимого
  duo: (me, id) => { ui.me = me; ui.who = [me, id]; ls.set('me', me); ls.set('who', ui.who); act.reset0(); location.hash = 'pick'; } });
const door = () => { const m = /^#f=([\w-]+)$/.exec(location.hash); if (m) { cloud.invited(m[1]); history.replaceState(null, '', '#me'); } return !!m; }; // пришли по приглашению
cloud.connect({ prof: id => S.profiles[id], me: () => S.profiles[ui.me], has: id => byId.has(id), custom: () => Object.fromEntries(own.map(x => [x.id, x])),
  use: id => { if (ui.me !== id) { ui.me = id; ui.who = [id]; ls.set('me', id); ls.set('who', ui.who); } }, create: async name => { const r = await api('/api/profile', { name }); setState(await api('/api/state')); return r.pid; },
  apply: async (pid, ops) => { // правки с других устройств
    const add = ops.filter(o => o.c === 'custom' && o.v), set = ops.filter(o => o.c !== 'custom'); for (const o of add) await api('/api/custom', o.v); if (add.length) { S.customRev = undefined; await loadCatalog(); }
    for (let i = 0, part = [], size = 0; i <= set.length; i++) { const n = i < set.length ? JSON.stringify(set[i]).length * 2 : 0; if (part.length && (i === set.length || size + n > 5e4)) { await api('/api/set', { pid, ops: part }); part = []; size = 0; } if (i < set.length) { part.push(set[i]); size += n; } }
    const s = await api('/api/state'); setState(s); if (quiet()) render(true); },
  changed: () => { for (const k of models.keys()) if (k.startsWith('u:')) models.delete(k); const was = ui.who.join(); crew(); face(); if (ui.who.join() !== was) { ls.set('who', ui.who); if (['pick', 'cat'].includes(view()) && quiet()) render(true); } if (['me', 'u'].includes(view()) && !sheet.open && (cloud.my.state !== 'out' || !app.contains(document.activeElement) || !document.activeElement.matches('input'))) render(true); } });
const quiet = () => !sheet.open && !document.activeElement?.matches('input');
const face = () => { const n = mates.badge(), e = $('#me'); e.innerHTML = `<span${P() ? ` data-s="Я"` : ''}>${esc(P()?.name || (cloud.ON ? 'Войти' : ''))}</span>${n ? `<i aria-label="Новых советов: ${n}">${n}</i>` : ''}`; e.toggleAttribute('data-on', view() === 'me' || view() === 'u'); };
function render(keep) {
  const y = scrollY, v = view(), w = waiting().length; $('#nav').innerHTML = NAV.map(n => `<a href="#${n[0]}" ${n[0] === v ? 'aria-current="page"' : ''}>${n[1]}${n[0] === 'rated' && w ? `<sup aria-label="ждут оценки: ${w}">${w}</sup>` : ''}</a>`).join('');
  face(); document.body.dataset.v = v; if (v !== 'pick') ['f', 'i', 'p'].forEach(k => document.body.style.removeProperty('--' + k));
  if (v === 'me') { mates.view(); return keep ? scrollTo(0, y) : scrollTo(0, 0); }
  if (!ui.me) { app.innerHTML = `<section class="page hi"><h1>Кто смотрит?</h1><p>Назовись и ответь на несколько вопросов. Это пара минут, зато дальше советы будут под тебя.</p><form class="newp" data-form="newp"><input name="name" maxlength="24" placeholder="Твоё имя" aria-label="Имя" required><button class="go">Начать</button></form>${cloud.ON ? '<p>Уже есть кабинет? <button class="txt" data-act="cab">Войти</button></p>' : ''}</section>`; return; }
  ({ pick: viewPick, cat: viewCat, soon: () => ahead.view(), taste: viewTaste, rated: viewRated, u: () => mates.friend(location.hash.slice(3)) })[v](); if (keep) scrollTo(0, y); else scrollTo(0, 0);
}
const tog = (set, v) => set.has(v) ? set.delete(v) : set.add(v);
const act = {
  mood: v => { tog(ui.moods, v); ui.hidden.clear(); drawFilters(); drawResults(); }, type: v => { tog(ui.types, v); ui.hidden.clear(); drawFilters(); drawResults(); }, time: v => { ui.time = ui.time === v ? 'any' : v; ui.hidden.clear(); drawFilters(); drawResults(); },
  who: v => { const i = ui.who.indexOf(v); if (i < 0) ui.who.push(v); else if (ui.who.length > 1) ui.who.splice(i, 1); else return toast('Кто-то же должен смотреть'); if (!ui.who.some(k => S.profiles[k])) { ui.who.push(v); return toast('Без тебя подбирать не для кого'); } if (!ui.who.includes(ui.me)) { ui.me = ui.who.find(k => S.profiles[k]); ls.set('me', ui.me); face(); } ui.who.sort((a, b) => (b === ui.me) - (a === ui.me)); ls.set('who', ui.who); ui.hidden.clear(); drawFilters(); drawResults(); },
  me: v => { ui.me = v; ui.who = [v]; ls.set('me', v); ls.set('who', ui.who); ui.q = null; ui.delta = ''; if (sheet.open) sheet.close(); render(); },
  solo: () => { ui.who = [ui.me]; ls.set('who', ui.who); ui.hidden.clear(); drawFilters(); drawResults(); }, reset0: () => { ui.moods.clear(); ui.types.clear(); ui.time = 'any'; ui.text = ''; ui.hidden.clear(); },
  more: () => { cur.forEach(r => ui.hidden.add(r.x.id)); drawResults(true); }, reset: () => { ui.moods.clear(); ui.types.clear(); ui.time = 'any'; ui.text = ''; ui.hidden.clear(); $('#q').value = ''; drawFilters(); drawResults(); },
  watch: async v => { for (const w of ui.who.filter(i => S.profiles[i])) { const q = M(w).predict(byId.get(v)); await save([{ c: 'watch', k: v, v: { at: Date.now(), p: +q.p.toFixed(3), m: +q.m.toFixed(2) } }], w); } cloud.mark(v, 'watch'); if (sheet.open) sheet.close(); toast('Приятного! Потом отметь в «Оценках», как оно.'); render(true); },
  unwatch: async v => { await save([{ c: 'watch', k: v, v: null }]); render(true); },
  tab3: v => { at = +v; drawShow(); }, words: (v, b) => { ui.words = !ui.words; $('.words').classList.toggle('on', ui.words); b.setAttribute('aria-expanded', ui.words); drawFilters(); picking(); lockup(); },
  fold: (v, b) => { const e = document.getElementById(v), on = e.hidden; app.querySelectorAll('.fold').forEach(q => { if (q !== e && q.parentElement === e.parentElement) q.hidden = true; }); e.hidden = !on; document.querySelectorAll('[data-act="fold"]').forEach(q => { const t = document.getElementById(q.dataset.v); if (t) q.setAttribute('aria-expanded', !t.hidden); }); lockup(); if (on) e.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); },
  skip: async v => { const [id, w] = v.split('|'), ops = w === 'dub' ? [{ c: 'nodub', k: id, v: 1 }] : [{ c: 'skip', k: id, v: { why: w === 'no' ? 'no' : 'later', r: w, at: Date.now() } }]; const d = await save(ops); if (w === 'no') cloud.mark(id, 'no'); if (w === 'long') ui.time = ui.time === 'any' ? 'few' : ui.time; toast(d ? 'Учёл. Сдвинулось: ' + d : w === 'dub' ? 'Больше не покажу' : w === 'long' ? 'Показываю покороче' : 'Убрал'); if (sheet.open) sheet.close(); if (view() === 'pick') { drawFilters(); drawResults(); } else render(true); },
  title: v => { step2(v); openTitle(v); }, back: () => { const v = trail.pop(); v[0] === '@' ? openPerson(people.byI(+v.slice(1))) : openTitle(v); },
  person: v => { step2('@' + v); openPerson(people.byI(+v)); }, castp: async v => { const [name, id] = v.split('|'), was = open; await people.load(); if (open !== was) return; const p = people.at(name, id); p && p.n > 1 ? act.person(p.i) : toast('Других работ этого человека в базе нет'); },
  whoq: v => { ui.text = $('#q').value = people.byI(+v).name; ui.hidden.clear(); drawResults(); }, catq: v => { ui.cat.q = $('#cq').value = people.byI(+v).name; drawCat(); }, again: v => { $('#mTop').innerHTML = card.waiting; fill(byId.get(v)); },
  play: v => { const b = $('.tvb', sheet); b.hidden = false; b.innerHTML = card.player(v); b.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); },
  open: (v, b) => { const e = document.getElementById(v); e.hidden = !e.hidden; b.setAttribute('aria-expanded', !e.hidden); }, allcast: (v, b) => { b.previousElementSibling.querySelectorAll('[hidden]').forEach(e => e.hidden = false); b.remove(); }, allparts: (v, b) => act.allcast(v, b),
  shot: (v, b) => { const on = b.classList.toggle('on'); if (on) b.firstElementChild.src = v; b.scrollIntoView({ block: 'nearest', inline: 'start', behavior: calm ? 'auto' : 'smooth' }); },
  seen: async v => { await save([{ c: 'skip', k: v, v: { why: 'seen', r: 'seen', at: Date.now() } }, { c: 'watch', k: v, v: null }]); openRate(v); ed.seen = true; }, unseen: async v => { ed = null; await save([{ c: 'skip', k: v, v: null }]); sheet.close(); toast('Вернул: ты это не смотрел'); render(true); },
  ban: async (v, b) => { const on = b.getAttribute('aria-pressed') !== 'true'; await save([{ c: 'meta', k: v, v: on ? 1 : null }]); b.setAttribute('aria-pressed', on); toast(on ? 'Больше не предлагаю' : 'Снова предлагаю'); },
  cfil: () => { ui.cfil = !ui.cfil; ui.so = null; drawCat(true); if (!ui.cfil && $('#fbar').getBoundingClientRect().top < 0) $('#fbar').scrollIntoView(); }, cfine: () => { ui.fine = !ui.fine; drawCat(true); $('[data-act="cfine"]')?.focus({ preventScroll: true }); },
  // одно нажатие ставит условие, второе снимает; «что показывать» — всегда что-то одно
  cf: (v, b) => { const [g, k, m] = v.split('|'), o = ui.cat.on[g] ??= {}, w = m ? -1 : 1, off = o[k] === w; if (g === 'mine') ui.cat.on.mine = {}; if (off) delete ui.cat.on[g][k]; else ui.cat.on[g][k] = w; drawCat(true); $(`[data-act="cf"][data-v="${v}"]`)?.focus({ preventScroll: true }); }, cfx: v => { const [g, k] = v.split('|'); delete ui.cat.on[g][k]; drawCat(true); },
  sopen: v => { const i = +v; ui.so = ui.so === i ? null : i; ui.cfil = false; drawCat(true); (ui.so === null ? $('#sortb') : $('#spick [aria-pressed="true"]') || $('#spick .w'))?.focus({ preventScroll: true }); },
  spick: v => { const [k, d] = v.split('|'); ui.cat.sort[ui.so] = [k, +d]; if (!ui.so && ui.cat.sort[1]?.[0] === k) ui.cat.sort.length = 1; if (k === 'mine') ui.cat.on.mine = { seen: 1 }; ui.so = null; drawCat(true); $('#sortb')?.focus({ preventScroll: true }); },
  sdel: () => { ui.cat.sort.length = 1; ui.so = null; drawCat(true); $('#sortb')?.focus({ preventScroll: true }); }, creset: () => { const type = ui.cat.on.type; ui.cat = CAT0(); if (type) ui.cat.on.type = type; viewCat(); },
  sec: v => { if (v) ui.cat.on.type = { [v]: 1 }; else delete ui.cat.on.type; const ok = useful(cat, v, ctx()); for (const [g, o] of Object.entries(ui.cat.on)) if (g !== 'type' && g !== 'mine') for (const k of Object.keys(o)) if (!ok.has(g + '|' + k)) delete o[k]; drawCat(true); $(`[data-act="sec"][data-v="${v}"]`)?.focus(); },
  lucky: () => act.title(found[Math.floor(Math.random() * Math.min(found.length, 200))].id),
  rate: v => openRate(v), close: () => sheet.close(), score: v => { ed.s = +v; const y = sheet.scrollTop; drawRate(); sheet.scrollTop = y; $(`.stars [data-v="${v}"]`).focus(); }, tenth: v => { const y = sheet.scrollTop; ed.s = tenth() === +v ? whole() : +(whole() + v / 10).toFixed(1); drawRate(); sheet.scrollTop = y; $(`.tenths [data-v="${v}"]`).focus(); },
  plus: (v, b) => { tog(ed.plus, v); b.setAttribute('aria-pressed', ed.plus.has(v)); }, minus: (v, b) => { tog(ed.minus, v); b.setAttribute('aria-pressed', ed.minus.has(v)); }, word: (v, b) => { tog(ed.words, v); b.setAttribute('aria-pressed', ed.words.has(v)); },
  saverate: () => saveRate(), unrate: async v => { await save([{ c: 'ratings', k: v, v: null }]); sheet.close(); toast('Оценку убрал'); render(true); },
  moreasp: () => { ed.more = true; drawRate(); }, reveal: (v, b) => { b.nextElementSibling.hidden = false; b.remove(); },
  rest: (v, b) => { const w = b.parentElement, all = w.querySelector('.all'), on = new Set([...w.querySelectorAll(':scope > [aria-pressed="true"]')].map(c => c.dataset.v)); if (v !== 'dchip') (ed.open ??= new Set()).add(v);
    [...w.children].forEach(c => c !== all && c.remove()); all.hidden = false; const C = [...all.querySelectorAll('.w')]; C.forEach(c => c.setAttribute('aria-pressed', on.has(c.dataset.v))); C[0]?.focus({ preventScroll: true }); },
  dchip: (v, b) => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'),
  ans: async v => {
    const q = ui.q; let ops;
    if (q.kind === 'duel' || q.kind === 'pair') ops = answer(q, v);
    else if (q.kind === 'seen') { const pr = M().predict(q.x); ops = +v ? [{ c: 'ratings', k: q.x.id, v: { s: +v, at: Date.now(), pred: { m: +pr.m.toFixed(2), p: +pr.p.toFixed(3) } } }] : [{ c: 'meta', k: 'u:' + q.x.id, v: 1 }]; }
    else { const on = s => [...document.querySelectorAll(s + ' [aria-pressed="true"]')].map(b => b.dataset.v), a = on('#dp'), b = on('#dm'); if (!a.length && !b.length) return toast('Отметь хотя бы один пункт'); ops = [{ c: 'ratings', k: q.x.id, v: { ...P().ratings[q.x.id], plus: q.y >= 7 ? a : b, minus: q.y >= 7 ? b : a } }]; }
    ui.delta = await save(ops); ui.qn++; drawDeck(true); drawKnobs(); drawAcc();
  },
  qskip: async () => { const q = ui.q; if (q.kind === 'detail') await save([{ c: 'meta', k: 'd:' + q.x.id, v: 1 }]); else if (q.kind === 'seen') await save([{ c: 'meta', k: 'u:' + q.x.id, v: 1 }]); else await save(answer(q, 0)); ui.delta = ''; ui.qn++; drawDeck(true); },
  auto: async v => { await save([{ c: 'traits', k: v, v: null }]); drawKnobs(); }, tab: v => { ui.list = v; viewRated(); },
  far: async (v, b) => { const q = ui.find.trim(); b.disabled = true; b.textContent = 'Ищу…'; try { far = { q, ...await api('/api/find?q=' + encodeURIComponent(q)) }; } catch { far = { q, items: [], errors: ['сервер'] }; } drawFound(); },
  addweb: v => openAdd(far.items.filter(x => !byId.has(x.id))[+v]),
  doadd: async () => { const x = { sim: [], seasons: 0, p: '', r: '', ...ed.add, f: traitsFrom(ed.add.g, [...ed.words]) }; try { const r = await api('/api/custom', x); S.customRev = r.customRev; } catch { return toast('Не добавилось: сервер не отвечает'); } await loadCatalog(); openRate(x.id); },
  dump: async () => { const { dump } = await import('./net.js'), a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([dump()], { type: 'application/json' })), download: 'Зайдёт — мой вкус.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Копия сохранена в загрузки'); },
  people: openPeople, newp: openPeople, grid: () => greet.open('seen'), ...greet.act, ...mates.act, ...ahead.act
};
// «Закрыть», Esc или щелчок мимо — всё отмеченное в знакомстве сохраняется в любом случае
sheet.addEventListener('close', async () => { if (sheet.open) return; if (greet.on()) return greet.end(); open = null; trail = []; sheet.querySelectorAll('iframe').forEach(f => f.remove()); if (ed?.seen) { ed = null; toast('Отметил, что смотрел. Больше не предложу.'); return render(true); } });
document.addEventListener('click', e => { if (e.target === sheet) return sheet.close(); const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) { if (b.closest('form')) e.preventDefault(); act[b.dataset.act](b.dataset.v, b); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target.dataset.form; if (await mates.form(f, e)) return;
  if (f === 'cat') { $('#cq').blur(); drawCat(); } else if (f === 'ask') { ui.text = $('#q').value; ui.hidden.clear(); $('#q').blur(); drawResults(true); } else if (f === 'find') act.far('', $('[data-act="far"]') || {});
  else if (f === 'newp') { const name = new FormData(e.target).get('name').trim(); if (!name) return; try { const r = await api('/api/profile', { name }); setState(await api('/api/state')); ui.q = null; act.me(r.pid); greet.open(); } catch { toast('Не создалось: сервер не отвечает'); } }
});
// список людей большой, поэтому грузим его, когда человек собрался искать
const wake = async () => { if (people.ready() || !(await people.load())) return; if (view() === 'pick' && ui.text.trim().length > 2) drawResults(); else if (view() === 'cat' && ui.cat.q.trim().length > 2) drawCat(); else if (view() === 'rated' && ui.find?.trim().length > 2) drawFound(); };
document.addEventListener('focusin', e => { if (['q', 'cq', 'f'].includes(e.target.id)) wake(); });
let deb; document.addEventListener('input', e => {
  if (['q', 'cq', 'f'].includes(e.target.id)) wake();
  if (e.target.id === 'cq') { ui.cat.q = e.target.value; clearTimeout(deb); deb = setTimeout(() => drawCat(), 160); return; }
  if (e.target.id === 'q') { ui.text = e.target.value; clearTimeout(deb); deb = setTimeout(() => { ui.hidden.clear(); drawResults(); }, 350); } else if (e.target.id === 'f') { ui.find = e.target.value; drawFound(); } else if (e.target.id === 'drop') ed.drop = +e.target.value || 0;
  else if (e.target.dataset.knob) e.target.style.setProperty('--v', (+e.target.value + 2) / 4);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.open && ui.so != null && $('#spick')) act.sopen(ui.so); });
document.addEventListener('change', async e => { if (e.target.id === 'rest' && e.target.files[0]) { try { const { restore } = await import('./net.js'); restore(await e.target.files[0].text()); await loadCatalog(); setState(await api('/api/state')); sheet.close(); render(); toast('Вкус загружен'); } catch { toast('Это не копия вкуса'); } return; }  if (e.target.dataset.knob) { const d = await save([{ c: 'traits', k: e.target.dataset.knob, v: +e.target.value }]); drawKnobs(); drawAcc(); if (d) toast('Подбор пересчитан'); } });
addEventListener('hashchange', () => { if (sheet.open) sheet.close(); if (door()) cloud.wake(); render(); if (['me', 'u'].includes(view())) mates.seen(); });
// телефон и Мак видят правки друг друга
async function sync() { if (document.hidden || sheet.open || document.activeElement?.matches('input')) return; try { const s = await api('/api/state'); if (s.rev !== S.rev || s.customRev !== S.customRev) { if (s.customRev !== S.customRev) await loadCatalog(); setState(s); render(true); cloud.touch(); } } catch {} cloud.pulse(); }
setInterval(sync, 12000); document.addEventListener('visibilitychange', sync);

try { const [, s] = await Promise.all([loadCatalog(), api('/api/state')]); setState(s); door() || cloud.recall(); render(); cloud.wake(); }
catch (e) { app.innerHTML = `<section class="page"><h1>Не открылось</h1><p>${esc(e.message)}. ${WEB ? 'Проверь интернет и обнови страницу.' : 'Запусти «Открыть сайт.command» ещё раз.'}</p></section>`; console.error(e); }
