import { prep, train, TRAITS, T, PLUS, MINUS, reasons, topicOf, stories, total, firstLen, kind, kindName, watched, banned, BANS } from './engine.js';
import { MOODS, TIMES, DESCRIBE, parse, rank, three, why, question, traitsFrom, findTitle, sameTaste } from './pick.js';
import { KNOWN } from './known.js';
import { colors, paint } from './color.js';
import { GROUPS, PANEL, WAYS, MOODWAYS, wayName, useful, query, label, count, slow, start, lead } from './catalog.js';
import * as card from './card.js';
import { api, pic, WEB } from './net.js';

const $ = (s, r = document) => r.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('z:' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('z:' + k, JSON.stringify(v)); } catch {} } };
const pl = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m > 1 && m < 5 && (h < 12 || h > 14) ? b : c); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cat = [], byId = new Map(), S = { rev: -1, profiles: {} }, known = [], models = new Map();
const ui = { me: ls.get('me', null), who: ls.get('who', []), moods: new Set(), types: new Set(), time: 'any', text: '', hidden: new Set(), list: 'all', find: '', q: null, qn: 0, delta: '' };

// ——— данные ———
async function loadCatalog() { const [c, u] = await Promise.all([api('/api/catalog'), api('/api/custom')]); const ids = new Set(c.map(x => x.id)); cat = [...c, ...u.filter(x => !ids.has(x.id))]; byId = prep(cat); known = KNOWN.map(t => cat.find(x => x.t === t && !x.pre)?.id).filter(Boolean); models.clear(); }
function setState(s) { S = { ...S, ...s }; models.clear(); const ids = Object.keys(S.profiles); if (!S.profiles[ui.me]) ui.me = ids[0] || null; ui.who = ui.who.filter(i => S.profiles[i]); if (!ui.who.length && ui.me) ui.who = [ui.me]; }
const P = (id = ui.me) => S.profiles[id];
const M = (id = ui.me) => { if (!models.has(id)) models.set(id, train(P(id), byId)); return models.get(id); };
// любое действие: меняем у себя сразу, сохраняем на сервере, показываем, что сдвинулось
async function save(ops, pid = ui.me) {
  const before = M(pid).weights.map(w => w.w), was = new Map(M(pid).tilts), p = P(pid);
  for (const o of ops) { p[o.c] ??= {}; if (o.v === null) delete p[o.c][o.k]; else p[o.c][o.k] = o.v; }
  models.delete(pid);
  api('/api/set', { pid, ops }).then(r => { S.rev = r.rev; }).catch(async () => { toast(WEB ? 'Не сохранилось: браузер не даёт хранить данные' : 'Не сохранилось: сервер на Маке не отвечает'); try { setState(await api('/api/state')); render(); } catch {} });
  const d = M(pid).weights.map((w, i) => ({ i, d: w.w - before[i] })).filter(x => Math.abs(x.d) > .045).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3);
  const now = new Map(M(pid).tilts), t = [...new Set([...was.keys(), ...now.keys()])].map(k => [k, (now.get(k) || 0) - (was.get(k) || 0)]).filter(a => Math.abs(a[1]) > .01).map(([k, v]) => (k === 'len' ? 'длинное' : k === 'old' ? 'старое' : k.slice(2)) + (v > 0 ? ' ↑' : ' ↓'));
  return [...d.map(x => TRAITS[x.i] + (x.d > 0 ? ' ↑' : ' ↓')), ...t].slice(0, 4).join(', ');
}
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 4200); };

// ——— мелочи вида ———
const pct = p => Math.round(p * 100);
const dur = m => m < 60 ? m + ' мин' : (h => h < 10 ? h.toFixed(1).replace('.0', '').replace('.', ',') : Math.round(h))(m / 60) + ' ч';
const meta = x => [kindName(x), x.y, x.film ? dur(x.min) : x.ep ? pl(x.ep, 'серия', 'серии', 'серий') + (x.all > x.ep ? ` в 1-м сезоне, всего ${x.all}` : '') + ', ' + dur(firstLen(x)) : x.all ? pl(x.all, 'серия', 'серии', 'серий') + ' всего' : ''].filter(Boolean).join(' · ') + (x.on ? ' · ещё выходит' : '');
const poster = (x, c = '', big) => `<span class="po ${c}" data-c="${x.id}" ${big && x.img && byId.has(x.id) ? `style="background-image:url(${pic(x, 's')})"` : ''}><em>${esc(x.t)}</em>${x.img ? `<img src="${byId.has(x.id) ? esc(pic(x, big ? 'b' : 's')) : esc(x.img)}" alt="" ${big ? '' : 'loading="lazy"'} onerror="this.parentNode.classList.add('bad');this.remove()">` : ''}</span>`;
// каждому элементу с data-c — цвета его постера
const tint = (root = document) => root.querySelectorAll('[data-c]').forEach(async e => { const x = byId.get(e.dataset.c); if (x) paint(e, await colors(x)); });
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
function context() {
  const c = parse(ui.text, cat); for (const m of ui.moods) for (const [k, v] of Object.entries(MOODS.find(a => a[0] === m)[1])) c.need[k] = v;
  for (const t of ui.types) c.types.add(t); if (ui.time !== 'any') c.time = ui.time; return c;
}
let cur = [], at = 0, all = 0, soon;
function viewPick() {
  const p = P(), pend = Object.entries(p.watch).filter(([id]) => byId.has(id)).sort((a, b) => a[1].at - b[1].at)[0];
  app.innerHTML = `${pend ? pending(byId.get(pend[0]), pend[1]) : ''}<section class="stage" id="res"><div class="side">
    <div class="req"><form class="ask" data-form="ask"><input id="q" name="q" value="${esc(ui.text)}" autocomplete="off" enterkeyhint="search" placeholder="${innerWidth < 861 ? 'Чего хочется?' : 'Лёгкое, с сильным героем, серий на 12'}" aria-label="Чего хочется"><button type="button" data-act="words" id="fb" aria-expanded="${!!ui.words}"></button></form>
    <div class="words ${ui.words ? 'on' : ''}"><div class="ws" id="moods"></div><div class="ws" id="types"></div><div class="ws" id="times"></div><div class="ws" id="whos"></div></div></div>
    <div class="show" id="show" aria-live="polite"></div></div><div class="big" id="big"></div><div class="tabs3" id="tabs3"></div></section>`;
  fit(); drawFilters(); drawResults();
}
const fit = () => { const t = $('.top'); app.style.setProperty('--pend', ($('.pend')?.offsetHeight || 0) + 'px'); app.style.setProperty('--top', (getComputedStyle(t).position === 'static' ? t.offsetHeight : 0) + 'px'); const q = $('#q'); if (q) q.placeholder = innerWidth < 861 ? 'Чего хочется?' : 'Лёгкое, с сильным героем, серий на 12'; }; addEventListener('resize', fit); // вопрос сверху не выталкивает кнопки за экран
const qt = t => '«' + esc(t).replace(/«([^»]*)»/g, '„$1“') + '»';
const pending = (x, w) => { const d = Math.round((Date.now() - w.at) / 864e5); return `<section class="pend" data-c="${x.id}"><p><b>Ну как ${qt(x.t)}?</b> <small>Ты включал ${d < 1 ? 'сегодня' : d < 2 ? 'вчера' : pl(d, 'день', 'дня', 'дней') + ' назад'}, прогноз был ${pct(w.p)}%.</small></p>${cta('Оценить', 'rate', x.id)}<button class="txt" data-act="unwatch" data-v="${x.id}">Не включал</button></section>`; };
function drawFilters() {
  const n = ui.moods.size + ui.types.size + (ui.time !== 'any') + (ui.who.length > 1); $('#fb').textContent = ui.words ? 'Готово' : n ? 'Фильтры: ' + n : 'Фильтры';
  $('#moods').innerHTML = MOODS.map(m => chip(m[0], ui.moods.has(m[0]), 'mood')).join('');
  $('#types').innerHTML = [['film', 'Фильм'], ['anime', 'Аниме'], ['series', 'Сериал'], ['toon', 'Мультфильм']].map(t => chip(t[1], ui.types.has(t[0]), 'type', t[0])).join('');
  $('#times').innerHTML = TIMES.slice(1).map(t => chip(t[1], ui.time === t[0], 'time', t[0])).join('');
  const many = Object.values(S.profiles); $('#whos').innerHTML = many.length > 1 ? many.map(p => chip(p.name, ui.who.includes(p.id), 'who', p.id)).join('') : `<button class="w" data-act="newp">Смотрим вдвоём</button>`;
}
async function drawResults(scroll) {
  const c = context(), ps = ui.who.map(P), ms = ui.who.map(i => M(i)), list = rank(cat, ms, ps, c, ui.hidden); cur = three(list, ms); at = 0; all = list.length; ui.got = c.got.join(', ');
  const mine = cur; await Promise.race([Promise.all(cur.map(q => colors(q.x))), new Promise(r => setTimeout(r, 900))]); if (mine !== cur || !$('#show')) return;
  $('#tabs3').innerHTML = cur.map((q, i) => `<button data-act="tab3" data-v="${i}" data-c="${q.x.id}" aria-label="${esc(q.x.t)}, ${pct(q.p)}%"><b>${pct(q.p)}%</b><span>${esc(q.x.t.length > 24 ? q.x.t.split(/[:,.] /)[0] : q.x.t)}</span></button>`).join('') + (cur.length ? `<button class="nx" data-act="more"><span>Другие</span></button>` : ''); tint($('#tabs3'));
  drawShow(); if (scroll && innerWidth < 861) $('#big').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
}
const brief = x => { const size = x.film ? dur(x.min) : x.ep || x.all ? pl(x.ep || x.all, 'серия', 'серии', 'серий') : ''; return `${kindName(x)}${size ? ', ' + size : ''}${slow(x) ? ', ' + start(x)[0] : ''}${x.dub === 'maybe' ? ', озвучку проверь' : ''}`; };
function facts(x, ps, chances) {
  const w = why(x, M(ui.who[0]), byId), [dc, dt] = dub(x), bill = [], b = (l, v) => bill.push(`<i>${l}</i> ${v}`);
  if (ps.length > 1) b('шансы', ps.map((p, j) => `${esc(p.name)} ${pct(chances[j])}%`).join(', '));
  if (w.good.length) b('близко к', w.good.map(g => esc(g.t)).join(' <i>и</i> ')); if (w.up.length) b('за тебя', w.up.join(', ')); if (dc === 'ok') { const d = dt.replace(/^Озвучка есть: /, ''); b(d === dt ? 'язык' : 'озвучили', esc(d === dt ? dt.replace('Русская озвучка подтверждена', 'есть русская озвучка') : d)); }
  return `<p class="bill">${bill.join(' ')}</p>${start(x) ? `<p><b>Начало.</b> ${start(x)[1]}${x.gw ? ': ' + esc(x.gw[0].toLowerCase() + x.gw.slice(1)) : ''}.</p>` : ''}${lead(x) ? `<p><b>Герои.</b> ${lead(x)}.</p>` : ''}${w.risk.length ? `<p><b>Риск.</b> ${esc(w.risk.join(' '))}</p>` : ''}${dc === 'ok' ? '' : `<p><b>Озвучка.</b> ${esc(dt.replace(/^Озвучка почти/, 'Почти').replace(/^Озвучку проверь: не/, 'Не'))}. <a href="https://www.google.com/search?q=${encodeURIComponent(x.t + ' ' + (x.y || '') + ' русская озвучка')}" target="_blank" rel="noopener">Проверить</a></p>`}${x.film && !(x.lo > 1) ? '' : `<p>${x.film ? '' : esc(cap1(meta(x))) + '.'}${x.lo > 1 ? ' Тайтл редкий, знаю его только по описанию, поэтому прогноз грубее.' : ''}</p>`}`;
}
async function drawShow() {
  const q = cur[at], box = $('#show'), got = ui.text ? `<p class="got">${ui.got ? 'Понял так: ' + esc(ui.got) : 'Не разобрал запрос, показываю по твоему вкусу. Попробуй словами: умное, без романтики, как «Наруто».'}</p>` : '';
  if (!q) { box.innerHTML = `${got}<h1 class="lock" id="lock" data-t="Пусто"></h1><p class="pt">Под такой запрос ничего нет${ui.hidden.size ? ', либо всё уже показал' : ''}.</p><div class="acts">${cta('Сбросить условия', 'reset')}</div>`; $('#big').innerHTML = ''; paint(document.body, { f: '#fff', i: '#000', p: '#000' }); return lockup(); }
  const x = q.x, ps = ui.who.map(P), w = why(x, M(ui.who[0]), byId), long = x.t.length > 34 && x.t.includes(': '), main = long ? x.t.slice(0, x.t.indexOf(': ')) : x.t, c = await colors(x); if (q !== cur[at] || !$('#show')) return;
  paint(document.body, c);
  box.innerHTML = `${got}<div><p class="slot">${q.slot}</p><h1 class="lock" id="lock" data-t="${esc(main)}" aria-label="${esc(x.t)}"></h1></div>${long ? `<p class="subt">${esc(x.t.slice(main.length + 2))}</p>` : ''}
    <p class="pt">${esc(x.p || x.d)}</p><p class="odds"><b>${pct(q.p)}%</b> что зайдёт <span>${brief(x)}</span></p>
    <div class="acts">${cta('Буду смотреть', 'watch', x.id)}${cta('Уже смотрел', 'seen', x.id, 'alt')}<button class="txt" data-act="title" data-v="${x.id}">Трейлер и каст</button><button class="txt" data-act="fold" data-v="nope" aria-expanded="false">Не подходит</button></div>
    <div class="ws fold" id="nope" hidden>${[['Не сегодня', 'later'], ['Не моё', 'no'], ['Мрачно', 'D'], ['Медленно', 'P'], ['Длинно', 'long'], ['Нет озвучки', 'dub']].map(a => chip(a[0], false, 'skip', x.id + '|' + a[1])).join('')}</div>`;
  $('#big').innerHTML = `<button class="open" data-act="title" data-v="${x.id}" aria-label="${esc(x.t)}: трейлер, сюжет, каст">${poster(x, 'full', true)}</button>`; clearTimeout(soon); soon = setTimeout(() => { if (q === cur[at]) info(x.id).catch(() => {}); }, 900); // карточка откроется сразу
  tint($('#big')); document.querySelectorAll('#tabs3 [data-act="tab3"]').forEach((e, i) => e.setAttribute('aria-pressed', i === at)); lockup();
}
const cap1 = t => t[0].toUpperCase() + t.slice(1);
// Название как на афише: строки одной ширины, кегль каждой подобран под колонку
const FD = '"Sofia Sans Extra Condensed"', cv = document.createElement('canvas').getContext('2d');
async function lockup() {
  const e = $('#lock'); if (!e) return; try { await document.fonts.load(`900 100px ${FD}`, 'Яй'); } catch {} if (!e.isConnected) return; fit();
  const wd = e.dataset.t.toUpperCase().split(/\s+/), W = e.clientWidth, H = Math.max(innerWidth > 860 ? 140 : innerHeight < 600 ? 60 : 96, Math.min(innerWidth < 861 ? innerHeight * .2 : (innerHeight - 100 - 1.15 * ($('.pend')?.offsetHeight || 0)) * (ui.words ? .28 : .42), 420)); cv.font = `900 100px ${FD}`; const w = t => cv.measureText(t).width; let best = null; const n0 = wd.length;
  const cut = (i, n, acc) => { if (n === 1) { const L = [...acc, wd.slice(i).join(' ')], z = L.map(t => Math.min(W / w(t) * 100, H)), hgt = L.reduce((a, t, k) => a + z[k] * (/[ЙЁ]/.test(t) ? .9 : .76) + (/[ДЦЩ]/.test(t) && k < L.length - 1 ? z[k] * .1 : 0), 0), k = Math.min(1, H / hgt), v = Math.min(...z) * k + .25 * Math.max(...z) * k - (L.slice(0, -1).some(t => /(^|\s)\S{1,2}$/.test(t)) ? 14 : 0) - (n0 > 1 && L.some(t => t.length < 3) ? 90 : 0); if (!best || v > best.v) best = { v, L, z: z.map(q => q * k) }; return; } for (let j = i + 1; j <= wd.length - n + 1; j++) cut(j, n - 1, [...acc, wd.slice(i, j).join(' ')]); };
  for (let n = 1; n <= Math.min(4, wd.length); n++) cut(0, n, []);
  e.innerHTML = best.L.map((t, i) => `<span style="font-size:${best.z[i].toFixed(1)}px${/[ЙЁ]/.test(t) ? ';padding-top:.14em' : ''}${/[ДЦЩ]/.test(t) && i < best.L.length - 1 ? ';padding-bottom:.1em' : ''}">${esc(t)}</span>`).join('');
  const b = $('#big'), nope = $('#nope'); b.classList.remove('off'); // длинное название ужимаем, чтобы процент и кнопки остались на экране
  const box = $('#show'), over = () => ui.words ? 0 : document.documentElement.scrollHeight - innerHeight - (nope && !nope.hidden ? nope.offsetHeight + 14 : 0); box.classList.remove('tight');
  if (over() > e.offsetHeight * .3) box.classList.add('tight');
  if (over() > 0) { const k = Math.min(1, Math.max(.45, 24 / Math.min(...best.z), 1 - (over() + 2) / e.offsetHeight)); for (const s of e.children) s.style.fontSize = parseFloat(s.style.fontSize) * k + 'px'; }
  b.classList.toggle('off', innerWidth < 861 && b.offsetHeight < 60); // полоска вместо постера никому не нужна
}
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(lockup, 120); });
const step = d => { if (cur.length) { at = (at + d + cur.length) % cur.length; drawShow(); } };
addEventListener('keydown', e => { if (view() === 'pick' && !sheet.open && !e.target.matches('input')) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); } });
let sx = null, sy; addEventListener('touchstart', e => { sx = e.target.closest('#big') ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true }); addEventListener('touchend', e => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50 && Math.abs(e.changedTouches[0].clientY - sy) < 60) step(d < 0 ? 1 : -1); });

// ——— экран «Каталог» ———
const CAT0 = () => ({ q: '', on: { mine: { new: 1 } }, sort: [['p', -1]] });
ui.cat = { ...CAT0(), ...(ls.get('cat2', null) || (t => t ? { on: { mine: { new: 1 }, type: t } } : {})(ls.get('cat', {}).on?.type)), q: '' }; let found = [], shown = 0;
const joint = ps => ps.length > 1 ? .7 * Math.min(...ps) + .3 * ps.reduce((a, b) => a + b) / ps.length : ps[0];
const ctx = () => { const ms = ui.who.map(i => M(i)), ps = ui.who.map(P); ms.forEach(m => m.warm(cat)); const st = stories(cat, ps); return { told: x => st.has(x.fam), ban: x => banned(x, ps), now: new Date().getFullYear(), p: x => joint(ms.map(m => m.predict(x).p)), sd: x => ms[0].predict(x).sd, seen: x => ps.some(p => watched(p, x.id)), watch: x => ps.some(p => p.watch[x.id]), skip: x => ps.some(p => p.skip[x.id] && p.skip[x.id].why !== 'seen'), mine: x => P().ratings[x.id]?.s || null }; };
function viewCat() {
  ui.so = null;
  app.innerHTML = `<section class="page cat"><form class="ask find" data-form="cat"><input id="cq" value="${esc(ui.cat.q)}" autocomplete="off" enterkeyhint="search" placeholder="Найти по названию" aria-label="Поиск по названию"></form>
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
  const st = ui.cat, c = ctx(); found = query(cat, st, c); const wide = !found.length && st.q.trim() ? query(cat, { ...st, on: {} }, c) : []; if (wide.length) found = wide; shown = 0; ls.set('cat2', { on: st.on, sort: st.sort });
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
  $('#fbar').innerHTML = wide.length ? `<p><b>${num(k)}</b> по всей базе: с фильтрами такого нет</p>` : `<p><b>${num(k)}</b> ${pl(k, ...w).replace(/^\d+ /, '')}${mine ? MINE[mine](k) : ''}</p>${on}${k > 1 ? '<button class="txt" data-act="lucky">Выбери за меня</button>' : ''}${n || st.sort.length > 1 || mine !== 'new' ? '<button class="txt" data-act="creset">Сбросить</button>' : ''}`;
  $('#wall').innerHTML = found.length ? '' : `<p class="none">${st.q.trim() ? 'Такого названия в базе нет. Его можно добавить на экране «Оценки».' : 'Под такое сочетание ничего нет. Убери одно из условий.'}</p>`; moreCat();
}
function moreCat() {
  const w = $('#wall'); if (!w || shown >= found.length) return; const c = ctx(), part = found.slice(shown, shown += 48), t = document.createElement('template');
  t.innerHTML = part.map(x => { const l = label(ui.cat, x, c); return `<button class="tile" data-act="title" data-v="${x.id}" data-c="${x.id}">${poster(x)}<span class="tx"><b>${pct(c.p(x))}<i>%</i></b><span>${esc(x.t)}<small>${esc([x.y, brief(x).split(',')[0], l].filter(Boolean).join(', '))}</small></span></span></button>`; }).join(''); tint(t.content); w.append(t.content);
}
// С чего начинать историю: идём по предыдущим частям до самой первой
const first = x => { for (let i = 0; i < 40 && byId.has(x.pre); i++) x = byId.get(x.pre); return x; };
const INFO = new Map(), info = id => { if (!INFO.has(id)) { const j = api('/api/more/' + id); INFO.set(id, j); j.then(d => { if (d.err.length) INFO.delete(id); }, () => INFO.delete(id)); } return INFO.get(id); };
let open = null, trail = [];
// части одной истории по порядку и то, что стоит рядом по ощущениям и зрителям
const parts = x => x.fam ? cat.filter(y => y.fam === x.fam && !y.rec).sort((a, b) => (a.y || 9999) - (b.y || 9999) || a.id.localeCompare(b.id)) : [];
const alike = x => { const c = ctx(), g = new Set(x.g || []); return cat.filter(y => y.id !== x.id && kind(y) === kind(x) && !y.pre && !y.rec && !(x.fam && y.fam === x.fam) && !c.ban(y)).map(y => [y, 2.4 * sameTaste(x, y) + (x.nb.has(y.id) ? .9 : 0) + (y.nb.has(x.id) ? .5 : 0) + (g.size ? .9 * (y.g || []).filter(q => g.has(q)).length / Math.max(g.size, (y.g || []).length) : 0) + .004 * (y.pop ?? 0)]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(a => a[0]); };
function openTitle(id) {
  const x = byId.get(id), c = ctx(), ps = ui.who.map(P), r = P().ratings[id], seen = watched(P(), id), kin = x.fam && Object.entries(P().ratings).map(([i, q]) => ({ id: i, s: q.s, t: byId.get(i)?.t, f: byId.get(i)?.fam })).find(q => q.f === x.fam && q.s && q.id !== id), head = first(x), L = parts(x); ed = null; open = id;
  const back = trail.length && byId.get(trail.at(-1));
  sheet.innerHTML = `<div class="sh split" data-c="${x.id}">${poster(x, '', true)}<div class="shb"><div class="hd">${back ? `<button class="txt" data-act="back">Назад к ${qt(back.t)}</button>` : ''}<button class="x" data-act="close">Закрыть</button></div><h2>${esc(x.t)}</h2><p class="pt">${esc(x.p || x.d)}</p>${x.rec ? '<p>Это нарезка сериала, лучше смотреть сам сериал.</p>' : ''}${!seen && kin ? `<p>Это та же история, что ${qt(kin.t)}, у тебя ${kin.s}. Если уже смотрел, отметь.</p>` : x.pre === 'нет' ? '<p>Это продолжение, начала истории в базе нет.</p>' : ''}${!kin && head !== x ? `<p>Это продолжение, начинать с <button class="txt" data-act="title" data-v="${head.id}">${qt(head.t)}</button></p>` : ''}<p class="odds">${r?.s ? `<b>${r.s}</b> твоя оценка` : seen ? '<b>✓</b> смотрел, без оценки' : `<b>${pct(c.p(x))}%</b> что зайдёт`} <span>${brief(x)}, ${x.y || ''}</span></p>
    <div class="acts">${r?.s ? cta('Изменить оценку', 'rate', id) : seen ? `${cta('Поставить оценку', 'rate', id)}<button class="txt" data-act="unseen" data-v="${id}">Не смотрел</button>` : `${cta('Буду смотреть', 'watch', id)}${cta('Уже смотрел', 'seen', id, 'alt')}<button class="txt" data-act="skip" data-v="${id}|no">Не моё</button>`}</div>
    <div id="mTop" class="mblk">${card.waiting}</div>
    <section class="blk det"><h3>Почему тебе</h3>${facts(x, ps, ps.map((_, i) => M(ui.who[i]).predict(x).p))}</section>
    <div id="mCast" class="mblk"></div>
    ${L.length > 1 ? `<section class="blk"><h3>Вся история по порядку</h3><ol class="parts">${L.map((y, i) => `<li ${i > 5 && y !== x ? 'hidden' : ''} ${y === x ? 'aria-current="true"' : ''}><button data-act="title" data-v="${y.id}">${esc(y.t)}</button><small>${[y.y, kindName(y), P().ratings[y.id]?.s ? 'твоя ' + P().ratings[y.id].s : watched(P(), y.id) ? 'смотрел' : ''].filter(Boolean).join(', ')}</small></li>`).join('')}</ol>${L.length > 6 ? '<button class="txt" data-act="allparts">Все части: ' + L.length + '</button>' : ''}</section>` : ''}
    <section class="blk"><h3>Похожее</h3><div class="shelf six">${alike(x).map(y => tile(y, P().ratings[y.id], 'title')).join('')}</div></section></div></div>`;
  tint(sheet); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; fill(x);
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
  const q = ui.q, d = $('#deck'), foot = `<span>${ui.delta ? 'Сдвинулось: ' + esc(ui.delta) : 'Каждый ответ сразу меняет подбор'}</span><button class="txt" data-act="qskip">Пропустить</button>`;
  if (!q) { d.innerHTML = '<h2>Вопросы кончились</h2><p>Дальше вкус уточняют оценки.</p>'; return; }
  const pan = (v, x, t, cap) => `<button class="pan" data-act="ans" data-v="${v}" ${x ? `data-c="${x.id}"` : ''}>${x?.img ? `<img src="${esc(pic(x, 'b'))}" alt="">` : ''}<span><b>${t}</b>${cap ? `<small>${cap}</small>` : ''}</span></button>`;
  const ex = (a, b, not) => Object.entries(P().ratings).filter(r => r[1].s >= 7).map(r => byId.get(r[0])).concat(known.map(i => byId.get(i))).filter(x => x?.img && x !== not).sort((u, v) => (v.f[a] - v.f[b]) - (u.f[a] - u.f[b]))[0];
  d.removeAttribute('data-c'); d.removeAttribute('style');
  if (q.kind === 'duel') { const A = ex(q.a, q.b), B = ex(q.b, q.a, A); d.innerHTML = `<h2>Что тебе ближе?</h2><div class="pans">${pan(1, A, esc(q.ta), 'например, ' + esc(A.t))}${pan(-1, B, esc(q.tb), 'например, ' + esc(B.t))}</div><div class="df"><button class="txt" data-act="ans" data-v="0">Одинаково</button>${foot}</div>`; }
  else if (q.kind === 'pair') d.innerHTML = `<h2>Что включил бы раньше?</h2><div class="pans">${[[1, q.a], [-1, q.b]].map(([v, x]) => pan(v, x, esc(x.t), esc(x.p || meta(x)))).join('')}</div><div class="df"><button class="txt" data-act="ans" data-v="0">Одинаково</button>${foot}</div>`;
  else { const x = q.x, seen = q.kind === 'seen', off = !seen && Math.abs(q.y - q.m) > .9, hi = q.y >= 7, L = (id, t) => `<div class="ws" id="${id}">${aspects(x, t, new Set(), 'dchip')}</div>`; d.dataset.c = x.id;
    d.innerHTML = `<div class="one">${poster(x, '', true)}<div>${seen ? `<h2>Смотрел ${qt(x.t)}?</h2><p>${esc(x.p || meta(x))}</p><div class="verd">${[[10, 'Огонь'], [8, 'Зашло'], [6, 'Так себе'], [4, 'Не зашло'], [0, 'Не видел']].map(a => `<button data-act="ans" data-v="${a[0]}">${a[1]}</button>`).join('')}</div>`
      : `<h2>${qt(x.t)} — ${q.y}. ${hi ? 'Что зацепило?' : 'Что не так?'}</h2><p>${off ? `По остальным оценкам я ждал ${q.m.toFixed(1).replace('.', ',')}, то есть ${q.y > q.m ? 'недооценил' : 'переоценил'}. Подскажи, в чём дело.` : 'Одного-двух пунктов хватит.'}</p>${L('dp', hi ? PLUS : MINUS)}<button class="txt" data-act="reveal">${hi ? 'А что не понравилось?' : 'Что всё-таки понравилось?'}</button>${L('dm', hi ? MINUS : PLUS).replace('class="ws"', 'class="ws" hidden')}${cta('Готово', 'ans', 'detail')}`}</div></div><div class="df">${foot}</div>`; }
  tint(d.parentElement);
}
function drawKnobs() {
  const m = M(), t = P().traits;
  const o = m.weights.map((w, i) => [TRAITS[i], w.w]).sort((a, b) => b[1] - a[1]), up = o.slice(0, 3).filter(a => a[1] > .1), dn = o.slice(-2).reverse().filter(a => a[1] < -.1), many = Object.keys(S.profiles).length > 1 ? P().name + ' любит' : 'Ты любишь', acc = t => ({ интрига: 'интригу', романтика: 'романтику', мрачность: 'мрачность', постановка: 'красивую постановку', крючок: 'крючок с первой серии', странность: 'странное', 'герой в центре': 'когда всё держится на одном герое' })[t] || t;
  $('#say').textContent = up.length ? `${many} ${up.map(a => acc(a[0])).join(', ')}.${dn.length ? ` ${dn.length > 1 ? 'Мешают' : 'Мешает'} ${dn.map(a => a[0]).join(' и ')}.` : ''}` : 'Пока не знаю, что тебе заходит.';
  $('#knobs').innerHTML = '<p class="sub">Чем крупнее слово, тем сильнее цепляет. Зачёркнутое мешает.</p>' + TRAITS.map((n, i) => ({ n, i, w: m.weights[i].w })).sort((a, b) => b.w - a.w).map(({ n, i, w }) => `<div class="knob ${w < -.15 ? 'neg' : ''}"><label for="k${i}" style="--w:${Math.max(0, Math.min(1, (w + .3) / 1.6)).toFixed(2)}">${n}</label><input id="k${i}" type="range" min="-2" max="2" step="0.1" value="${Math.max(-2, Math.min(2, w)).toFixed(1)}" data-knob="${i}" style="--v:${(Math.max(-2, Math.min(2, w)) + 2) / 4}" aria-valuetext="${w > .15 ? 'нравится' : w < -.15 ? 'мешает' : 'всё равно'}">${t[i] !== undefined ? `<button class="txt" data-act="auto" data-v="${i}">вернуть</button>` : `<span>${w > .45 ? 'очень да' : w > .15 ? 'да' : w < -.45 ? 'очень нет' : w < -.15 ? 'нет' : 'всё равно'}</span>`}</div>`).join('');
}
function drawAcc() {
  const m = M(), p = P(), l = m.n > 4 ? m.loo() : [], mae = l.length ? l.reduce((a, o) => a + Math.abs(o.y - o.m), 0) / l.length : 0, det = Object.values(p.ratings).filter(r => r.plus?.length || r.minus?.length).length, c = m.cal;
  const j = Object.entries(p.ratings).filter(([id, r]) => r.pred && byId.has(id)).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, 8);
  $('#acc').innerHTML = `<h2>Насколько я тебя знаю</h2>${l.length ? `<p class="mae">±${mae.toFixed(1).replace('.', ',')}<small>балла — средний промах, когда я прячу твою оценку и угадываю её по остальным</small></p>` : '<p>Нужно хотя бы пять оценок, тогда смогу себя проверить.</p>'}
    <ul class="nums"><li><b>${m.n}</b> ${pl(m.n, 'оценка', 'оценки', 'оценок').replace(/^\d+ /, '')}</li><li><b>${det}</b> с деталями</li><li><b>${Object.keys(p.pairs).length}</b> ${pl(Object.keys(p.pairs).length, 'ответ', 'ответа', 'ответов').replace(/^\d+ /, '')}</li></ul>
    <h3>Прогнозы и жизнь</h3>${c.n ? `<p>Угадал «зайдёт или нет» ${c.hit} из ${c.n}.${Math.abs(c.bias) > .25 ? ` Я ${c.bias > 0 ? 'занижал' : 'завышал'} и уже поправился.` : ''}</p><ul class="log">${j.map(([id, r]) => `<li><span>${esc(byId.get(id).t)}</span><em>ждал ${r.pred.m.toFixed(1).replace('.', ',')}</em><b class="${Math.abs(r.s - r.pred.m) < 1.2 ? 'ok' : 'miss'}">${r.s}</b></li>`).join('')}</ul>` : '<p>Здесь появится, что я обещал и что ты поставил на деле. Каждый промах поправляет следующие прогнозы.</p>'}`;
}

// ——— экран «Оценки» ———
const bare = () => Object.entries(P().skip).filter(([id, k]) => k.why === 'seen' && !P().ratings[id] && byId.has(id)).sort((a, b) => b[1].at - a[1].at).map(a => a[0]);
function viewRated() {
  if (ui.list === 'bare' && !bare().length) ui.list = 'all';
  const p = P(); app.innerHTML = `<section class="page rated"><form class="find ask" data-form="find"><input id="f" value="${esc(ui.find)}" autocomplete="off" enterkeyhint="search" placeholder="Что оценим? Аниме, сериал, фильм" aria-label="Поиск тайтла"></form><div id="found"></div>
    <div class="ws tabs">${[['all', 'Все'], ['film', 'Фильмы'], ['anime', 'Аниме'], ['series', 'Сериалы'], ['toon', 'Мультфильмы'], ...(bare().length ? [['bare', 'Без оценки']] : [])].map(t => chip(t[1], ui.list === t[0], 'tab', t[0])).join('')}</div><button class="txt mark" data-act="grid">Отметить сразу много</button><div class="shelf" id="shelf"></div></section>`;
  drawShelf(); drawFound();
}
function tile(x, r, act = 'rate', v = x.id) { return `<button class="tile" data-act="${act}" data-v="${esc(v)}" data-c="${x.id}">${poster(x)}<span class="tx">${r?.s ? `<b>${r.s}</b>` : ''}<span>${esc(x.t)}<small>${r ? (r.plus?.length || r.minus?.length ? esc([...(r.plus || []).map(a => '+ ' + (topicOf(a) || a)), ...(r.minus || []).map(a => '− ' + (topicOf(a) || a))].slice(0, 3).join(', ')) : r.est ? 'балл примерный, поправь' : '') : esc([x.k === 'anime' ? 'аниме' : x.film ? 'фильм' : 'сериал', x.y].filter(Boolean).join(', '))}</small></span></span></button>`; }
function drawShelf() {
  const p = P(), L = Object.entries(p.ratings).map(([id, r]) => [byId.get(id), r]).filter(([x, r]) => x && (ui.list === 'all' || (ui.list === 'raw' ? !(r.plus?.length || r.minus?.length) : kind(x) === ui.list))).sort((a, b) => (b[1].at || 0) - (a[1].at || 0) || b[1].s - a[1].s);
  if (ui.list === 'bare') { $('#shelf').innerHTML = bare().map(i => tile(byId.get(i))).join(''); return tint($('#shelf')); }
  $('#shelf').innerHTML = L.length ? L.map(([x, r]) => tile(x, r)).join('') : '<p>Здесь пока пусто. Найди тайтл в поиске выше и поставь балл.</p>'; tint($('#shelf'));
}
let far = null;
function drawFound() {
  const box = $('#found'), q = ui.find.trim().toLowerCase().replace(/ё/g, 'е'); if (q.length < 2) { box.innerHTML = ''; return; }
  const n = s => (s || '').toLowerCase().replace(/ё/g, 'е'), loc = cat.filter(x => n(x.t).includes(q) || n(x.o).includes(q)).map(x => { const h = [n(x.t), n(x.o)]; return [h.some(t => t === q) ? 3 : h.some(t => t.startsWith(q)) ? 2 : h.some(t => t.includes(' ' + q)) ? 1 : 0, x.pop ?? 50, x]; }).sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, 12).map(r => r[2]);
  if (!loc.length) { const g = findTitle(ui.find, cat, true); if (g) loc.push(g); }
  const web = far?.q === ui.find.trim() ? far.items.filter(x => !byId.has(x.id)) : null;
  box.innerHTML = `${loc.length ? `<div class="shelf">${loc.map(x => tile(x, P().ratings[x.id])).join('')}</div>` : `<p>В базе такого нет.</p>`}${web ? (web.length ? `<h3>Нашёл в сети</h3><div class="shelf">${web.map((x, i) => tile(x, null, 'addweb', i)).join('')}</div>` : `<p>${far.errors.length ? 'Поиск в сети не ответил, попробуй ещё раз.' : 'И в сети не нашёл. Проверь название.'}</p>`) + (far.errors.length && web.length ? '<p class="sub">Один из источников не ответил, список может быть неполным.</p>' : '') : `<button class="go" data-act="far">Искать в сети</button>`}`; tint(box);
}

// ——— окно оценки ———
let ed = null;
function openRate(id) { const x = byId.get(id), r = P().ratings[id] || {}; ed = { x, s: r.s || 0, plus: new Set(r.plus), minus: new Set(r.minus), drop: r.drop || 0, was: !!r.s, old: r }; drawRate(); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
const CAP = ['', 'мимо', 'мимо', 'плохо', 'не зашло', 'слабо', 'так себе', 'нормально', 'зашло', 'очень зашло', 'шедевр'];
function drawRate() {
  const { x } = ed; sheet.innerHTML = `<div class="sh split" data-c="${x.id}">${poster(x, '', true)}<div class="shb"><button class="x" data-act="close">Закрыть</button><h2>${esc(x.t)}</h2>
    <div class="stars" role="group" aria-label="Оценка">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button data-act="score" data-v="${n}" aria-pressed="${ed.s === n}">${n}</button>`).join('')}</div><p class="cap">${ed.s ? CAP[ed.s] : 'Насколько зашло?'}</p>
    ${ed.s ? (() => { const hi = ed.s >= 7, A = ['Что понравилось', PLUS, ed.plus, 'plus'], B = ['Что не понравилось', MINUS, ed.minus, 'minus'], [f, g] = hi ? [A, B] : [B, A], L = q => `<div class="ws">${aspects(x, q[1], q[2], q[3], ed.open?.has(q[3]))}</div>`;
      return `<h3>${f[0]}</h3>${L(f)}${g[2].size || ed.more ? `<h3>${g[0]}</h3>${L(g)}` : `<button class="txt" data-act="moreasp">${g[0]}?</button>`}${x.film || (hi && !ed.drop) ? '' : `<label class="drop">Бросил на серии <input type="number" id="drop" min="1" max="999" inputmode="numeric" value="${ed.drop || ''}"></label>`}`; })() : ''}
    <div class="acts">${ed.s ? cta('Сохранить', 'saverate') : ''}${!ed.was && P().skip[x.id]?.why === 'seen' ? `${ed.s ? '' : '<button class="txt" data-act="close">Оставить без оценки</button>'}<button class="txt" data-act="unseen" data-v="${x.id}">На самом деле не смотрел</button>` : ''}${ed.was ? `<button class="txt" data-act="unrate" data-v="${x.id}">Убрать оценку</button>` : ''}</div></div></div>`; tint(sheet);
}
async function saveRate() {
  if (!ed.s) return toast('Сначала поставь балл');
  const { x, old } = ed, pr = old.pred || (old.s ? null : (w => w ? { m: w.m, p: w.p } : (q => ({ m: +q.m.toFixed(2), p: +q.p.toFixed(3) }))(M().predict(x)))(P().watch[x.id]));
  const r = { s: ed.s, at: Date.now() }; if (ed.plus.size) r.plus = [...ed.plus]; if (ed.minus.size) r.minus = [...ed.minus]; if (ed.drop) r.drop = ed.drop; if (pr) r.pred = pr;
  ed.seen = false; const d = await save([{ c: 'ratings', k: x.id, v: r }, { c: 'watch', k: x.id, v: null }, ...(P().skip[x.id]?.why === 'seen' ? [{ c: 'skip', k: x.id, v: null }] : [])]); sheet.close();
  toast((pr && !old.s ? `Ждал ${pr.m.toFixed(1).replace('.', ',')}, ты поставил ${ed.s}. ` : 'Сохранил. ') + (d ? 'Сдвинулось: ' + d : '')); ui.delta = d; render(true);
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
const ST = [[0, ''], [10, 'огонь'], [8, 'зашло'], [6, 'так себе'], [4, 'не зашло']];
function openGrid() {
  const p = P(); ed = { grid: new Map() }; const told = stories(cat, [p]), left = known.filter(i => !p.ratings[i] && !told.has(byId.get(i).fam)), sec = i => kind(byId.get(i));
  const take = { film: 18, series: 18, toon: 8, anime: 6 }, need = Object.keys(take); // больше фильмов и сериалов: про них сайт знает меньше всего
  const rows = need.map(k => { const a = left.filter(i => sec(i) === k), s = new Set(a), f = new Set(a.map(i => byId.get(i).fam)); for (const x of cat.filter(x => kind(x) === k && !s.has(x.id) && !p.ratings[x.id] && x.img && !x.rec && !x.pre && !told.has(x.fam) && x.y >= 1994).sort((u, v) => v.pop - u.pop)) { if (a.length >= take[k]) break; if (x.fam && f.has(x.fam)) continue; f.add(x.fam); a.push(x.id); } return a.slice(0, take[k]); });
  const ids = []; for (let i = 0; i < 20; i++) for (const r of rows) if (r[i]) ids.push(r[i]);
  sheet.innerHTML = `<div class="sh wide"><button class="x" data-act="close">Закрыть</button><h2>Что из этого видел?</h2><p class="sub">Нажимай на постер: огонь → зашло → так себе → не зашло. Десяти хватит.</p><div class="grid">${ids.map(i => `<button class="gt" data-act="cyc" data-v="${i}" data-st="0">${poster(byId.get(i))}<em></em></button>`).join('')}</div><div class="acts stick">${cta('Готово', 'dogrid')}</div></div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}

// ——— маршруты и действия ———
const NAV = [['pick', 'Подбор'], ['cat', 'Каталог'], ['taste', 'Вкус'], ['rated', 'Оценки']];
const view = () => NAV.some(n => n[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'pick';
function render(keep) {
  const y = scrollY, v = view(); $('#nav').innerHTML = NAV.map(n => `<a href="#${n[0]}" ${n[0] === v ? 'aria-current="page"' : ''}>${n[1]}</a>`).join('');
  if (!ui.me) { app.innerHTML = `<section class="page hi"><h1>Кто смотрит?</h1><p>Назовись, отметь десяток знакомых фильмов, и сайт подберёт, что тебе зайдёт.</p><form class="newp" data-form="newp"><input name="name" maxlength="24" placeholder="Твоё имя" aria-label="Имя" required><button class="go">Начать</button></form></section>`; return; }
  $('#me').textContent = P().name; document.body.dataset.v = v; if (v !== 'pick') ['f', 'i', 'p'].forEach(k => document.body.style.removeProperty('--' + k));
  ({ pick: viewPick, cat: viewCat, taste: viewTaste, rated: viewRated })[v](); if (keep) scrollTo(0, y); else scrollTo(0, 0);
}
const tog = (set, v) => set.has(v) ? set.delete(v) : set.add(v);
const act = {
  mood: v => { tog(ui.moods, v); ui.hidden.clear(); drawFilters(); drawResults(); }, type: v => { tog(ui.types, v); ui.hidden.clear(); drawFilters(); drawResults(); }, time: v => { ui.time = ui.time === v ? 'any' : v; ui.hidden.clear(); drawFilters(); drawResults(); },
  who: v => { const i = ui.who.indexOf(v); if (i < 0) ui.who.push(v); else if (ui.who.length > 1) ui.who.splice(i, 1); else return toast('Кто-то же должен смотреть'); if (!ui.who.includes(ui.me)) { ui.me = ui.who[0]; ls.set('me', ui.me); $('#me').textContent = P().name; } ls.set('who', ui.who); ui.hidden.clear(); drawFilters(); drawResults(); },
  me: v => { ui.me = v; ui.who = [v]; ls.set('me', v); ls.set('who', ui.who); ui.q = null; ui.delta = ''; if (sheet.open) sheet.close(); render(); },
  more: () => { cur.forEach(r => ui.hidden.add(r.x.id)); drawResults(true); }, reset: () => { ui.moods.clear(); ui.types.clear(); ui.time = 'any'; ui.text = ''; ui.hidden.clear(); $('#q').value = ''; drawFilters(); drawResults(); },
  watch: async v => { for (const w of ui.who) { const q = M(w).predict(byId.get(v)); await save([{ c: 'watch', k: v, v: { at: Date.now(), p: +q.p.toFixed(3), m: +q.m.toFixed(2) } }], w); } if (sheet.open) sheet.close(); toast('Приятного! Потом спрошу, как оно.'); render(true); },
  unwatch: async v => { await save([{ c: 'watch', k: v, v: null }]); render(true); },
  tab3: v => { at = +v; drawShow(); }, words: (v, b) => { ui.words = !ui.words; $('.words').classList.toggle('on', ui.words); b.setAttribute('aria-expanded', ui.words); drawFilters(); lockup(); },
  fold: (v, b) => { const e = document.getElementById(v), on = e.hidden; app.querySelectorAll('.fold').forEach(q => { if (q !== e && q.parentElement === e.parentElement) q.hidden = true; }); e.hidden = !on; document.querySelectorAll('[data-act="fold"]').forEach(q => { const t = document.getElementById(q.dataset.v); if (t) q.setAttribute('aria-expanded', !t.hidden); }); lockup(); if (on) e.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); },
  skip: async v => { const [id, w] = v.split('|'), ops = w === 'dub' ? [{ c: 'nodub', k: id, v: 1 }] : [{ c: 'skip', k: id, v: { why: w === 'no' ? 'no' : 'later', r: w, at: Date.now() } }]; const d = await save(ops); if (w === 'long') ui.time = ui.time === 'any' ? 'few' : ui.time; toast(d ? 'Учёл. Сдвинулось: ' + d : w === 'dub' ? 'Больше не покажу' : w === 'long' ? 'Показываю покороче' : 'Убрал'); if (sheet.open) sheet.close(); if (view() === 'pick') { drawFilters(); drawResults(); } else render(true); },
  title: v => { if (sheet.open && open && open !== v) trail.push(open); else if (!sheet.open) trail = []; openTitle(v); }, back: () => openTitle(trail.pop()), again: v => { $('#mTop').innerHTML = card.waiting; fill(byId.get(v)); },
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
  rate: v => openRate(v), close: () => sheet.close(), score: v => { ed.s = +v; const y = sheet.scrollTop; drawRate(); sheet.scrollTop = y; $(`.stars [data-v="${v}"]`).focus(); },
  plus: (v, b) => { tog(ed.plus, v); b.setAttribute('aria-pressed', ed.plus.has(v)); }, minus: (v, b) => { tog(ed.minus, v); b.setAttribute('aria-pressed', ed.minus.has(v)); }, word: (v, b) => { tog(ed.words, v); b.setAttribute('aria-pressed', ed.words.has(v)); },
  saverate: () => saveRate(), unrate: async v => { await save([{ c: 'ratings', k: v, v: null }]); sheet.close(); toast('Оценку убрал'); render(true); },
  moreasp: () => { ed.more = true; drawRate(); }, reveal: (v, b) => { b.nextElementSibling.hidden = false; b.remove(); },
  rest: (v, b) => { const w = b.parentElement, all = w.querySelector('.all'), on = new Set([...w.querySelectorAll(':scope > [aria-pressed="true"]')].map(c => c.dataset.v)); if (v !== 'dchip') (ed.open ??= new Set()).add(v);
    [...w.children].forEach(c => c !== all && c.remove()); all.hidden = false; const C = [...all.querySelectorAll('.w')]; C.forEach(c => c.setAttribute('aria-pressed', on.has(c.dataset.v))); C[0]?.focus({ preventScroll: true }); },
  dchip: (v, b) => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'),
  ans: async v => {
    const q = ui.q; let ops;
    if (q.kind === 'duel') ops = [{ c: 'pairs', k: q.key, v: { tr: 1, a: q.a, b: q.b, win: +v } }]; else if (q.kind === 'pair') ops = [{ c: 'pairs', k: q.key, v: { a: q.a.id, b: q.b.id, win: +v } }];
    else if (q.kind === 'seen') { const pr = M().predict(q.x); ops = +v ? [{ c: 'ratings', k: q.x.id, v: { s: +v, at: Date.now(), pred: { m: +pr.m.toFixed(2), p: +pr.p.toFixed(3) } } }] : [{ c: 'meta', k: 'u:' + q.x.id, v: 1 }]; }
    else { const on = s => [...document.querySelectorAll(s + ' [aria-pressed="true"]')].map(b => b.dataset.v), a = on('#dp'), b = on('#dm'); if (!a.length && !b.length) return toast('Отметь хотя бы один пункт'); ops = [{ c: 'ratings', k: q.x.id, v: { ...P().ratings[q.x.id], plus: q.y >= 7 ? a : b, minus: q.y >= 7 ? b : a } }]; }
    ui.delta = await save(ops); ui.qn++; drawDeck(true); drawKnobs(); drawAcc();
  },
  qskip: async () => { const q = ui.q; if (q.kind === 'detail') await save([{ c: 'meta', k: 'd:' + q.x.id, v: 1 }]); else if (q.kind === 'seen') await save([{ c: 'meta', k: 'u:' + q.x.id, v: 1 }]); else await save([{ c: 'pairs', k: q.key, v: q.kind === 'duel' ? { tr: 1, a: q.a, b: q.b, win: 0 } : { a: q.a.id, b: q.b.id, win: 0 } }]); ui.delta = ''; ui.qn++; drawDeck(true); },
  auto: async v => { await save([{ c: 'traits', k: v, v: null }]); drawKnobs(); }, tab: v => { ui.list = v; viewRated(); },
  far: async (v, b) => { const q = ui.find.trim(); b.disabled = true; b.textContent = 'Ищу…'; try { far = { q, ...await api('/api/find?q=' + encodeURIComponent(q)) }; } catch { far = { q, items: [], errors: ['сервер'] }; } drawFound(); },
  addweb: v => openAdd(far.items.filter(x => !byId.has(x.id))[+v]),
  doadd: async () => { const x = { sim: [], seasons: 0, p: '', r: '', ...ed.add, f: traitsFrom(ed.add.g, [...ed.words]) }; try { const r = await api('/api/custom', x); S.customRev = r.customRev; } catch { return toast('Не добавилось: сервер не отвечает'); } await loadCatalog(); openRate(x.id); },
  dump: async () => { const { dump } = await import('./net.js'), a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([dump()], { type: 'application/json' })), download: 'Зайдёт — мой вкус.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Копия сохранена в загрузки'); },
  people: openPeople, newp: openPeople, grid: openGrid,
  cyc: (v, b) => { const n = (+b.dataset.st + 1) % 5; b.dataset.st = n; b.querySelector(':scope > em').textContent = ST[n][1]; if (n) ed.grid.set(v, ST[n][0]); else ed.grid.delete(v); },
  dogrid: () => sheet.close()
};
// «Готово», «Закрыть», Esc или щелчок мимо — отметки с экрана «Что из этого видел?» сохраняются в любом случае
sheet.addEventListener('close', async () => { open = null; trail = []; sheet.querySelectorAll('iframe').forEach(f => f.remove()); if (ed?.seen) { ed = null; toast('Отметил, что смотрел. Больше не предложу.'); return render(true); } const g = ed?.grid; if (!g?.size) return; ed = null; await save([...g].map(([k, s]) => ({ c: 'ratings', k, v: { s, at: Date.now() } }))); toast('Записал ' + pl(g.size, 'оценку', 'оценки', 'оценок')); render(true); });
document.addEventListener('click', e => { if (e.target === sheet) return sheet.close(); const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) { if (b.closest('form')) e.preventDefault(); act[b.dataset.act](b.dataset.v, b); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target.dataset.form;
  if (f === 'cat') { $('#cq').blur(); drawCat(); } else if (f === 'ask') { ui.text = $('#q').value; ui.hidden.clear(); $('#q').blur(); drawResults(true); } else if (f === 'find') act.far('', $('[data-act="far"]') || {});
  else if (f === 'newp') { const name = new FormData(e.target).get('name').trim(); if (!name) return; try { const r = await api('/api/profile', { name }); setState(await api('/api/state')); ui.q = null; act.me(r.pid); openGrid(); } catch { toast('Не создалось: сервер не отвечает'); } }
});
let deb; document.addEventListener('input', e => {
  if (e.target.id === 'cq') { ui.cat.q = e.target.value; clearTimeout(deb); deb = setTimeout(() => drawCat(), 160); return; }
  if (e.target.id === 'q') { ui.text = e.target.value; clearTimeout(deb); deb = setTimeout(() => { ui.hidden.clear(); drawResults(); }, 350); } else if (e.target.id === 'f') { ui.find = e.target.value; drawFound(); } else if (e.target.id === 'drop') ed.drop = +e.target.value || 0;
  else if (e.target.dataset.knob) e.target.style.setProperty('--v', (+e.target.value + 2) / 4);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.open && ui.so != null && $('#spick')) act.sopen(ui.so); });
document.addEventListener('change', async e => { if (e.target.id === 'rest' && e.target.files[0]) { try { const { restore } = await import('./net.js'); restore(await e.target.files[0].text()); await loadCatalog(); setState(await api('/api/state')); sheet.close(); render(); toast('Вкус загружен'); } catch { toast('Это не копия вкуса'); } return; }  if (e.target.dataset.knob) { const d = await save([{ c: 'traits', k: e.target.dataset.knob, v: +e.target.value }]); drawKnobs(); drawAcc(); if (d) toast('Подбор пересчитан'); } });
addEventListener('hashchange', () => { if (sheet.open) sheet.close(); render(); });
// телефон и Мак видят правки друг друга
async function sync() { if (document.hidden || sheet.open || document.activeElement?.matches('input')) return; try { const s = await api('/api/state'); if (s.rev !== S.rev || s.customRev !== S.customRev) { if (s.customRev !== S.customRev) await loadCatalog(); setState(s); render(true); } } catch {} }
setInterval(sync, 12000); document.addEventListener('visibilitychange', sync);

try { const [, s] = await Promise.all([loadCatalog(), api('/api/state')]); setState(s); render(); }
catch (e) { app.innerHTML = `<section class="page"><h1>Не открылось</h1><p>${esc(e.message)}. ${WEB ? 'Проверь интернет и обнови страницу.' : 'Запусти «Открыть сайт.command» ещё раз.'}</p></section>`; console.error(e); }
