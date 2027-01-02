import { prep, spoken, train, TRAITS, T, PLUS, MINUS, reasons, topicOf, stories, total, firstLen, kind, kindName, watched, watching, banned, BANS, mark } from './engine.js';
import { MOODS, DESCRIBE, parse, rank, able, fit, three, why, question, traitsFrom, sameTaste, samples, answer } from './pick.js';
import { KNOWN } from './known.js';
import { byName, words } from './name.js';
import { deep, paint, tone, still } from './color.js';
import { soon as premieres, ARROW } from './soon.js';
import { man as folk1 } from './man.js';
import { year as yearly } from './year.js';
import { plots } from './plot.js';
import { clips as reel } from './clips.js';
import { week as weekend, near as restday } from './week.js';
import { now as viewing, safe } from './now.js';
import * as people from './people.js';
import { GROUPS, NOTS, WAYS, MOODWAYS, wayName, useful, pass, query, label, slow, start, lead, mute } from './catalog.js';
import { box, group, minus, person, choice, folk, chosen, needPeople } from './filter.js';
import * as card from './card.js';
import * as whys from './why.js';
import { WANTS, nearly, offers } from './but.js';
import * as eps from './epscore.js';
import * as remind from './remind.js';
import { fresh, back as sameSpot } from './fresh.js';
import { meet } from './meet.js';
import { api, pic, WEB, know } from './net.js';
import { unpack, fill as retell } from './base.js';
import * as cloud from './cloud.js';
import { club } from './club.js';
import { sources, rescue, also } from './play/store.js';
import { resume, clock, epName, same as sameEp } from './play/time.js';

const $ = (s, r = document) => r.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('z:' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('z:' + k, JSON.stringify(v)); } catch {} } };
const pl = (n, a, b, c) => { const m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : m > 1 && m < 5 && (h < 12 || h > 14) ? b : c); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cat = [], byId = new Map(), S = { rev: -1, profiles: {} }, known = [], models = new Map(), own = [];
const ui = { me: ls.get('me', null), who: ls.get('who', []), moods: new Set(), on: {}, text: '', hidden: new Set(), list: 'all', find: '', q: null, qn: 0, delta: '', raw: ls.get('raw', false) };

// ——— данные ———
// База приходит частями: сначала озвученное, из него советы, следом описания и ссылки. told — описания пришли
// Остальное, неозвученное, догружается фоном: оно нужно поиску по названию и старым отметкам. tail.need() дожидается его, done — уже здесь
let told = Promise.resolve(), tail = { done: false, need: async () => true };
async function loadCatalog() {
  const again = tail.done, [b, u] = await Promise.all([api('/api/base'), api('/api/custom')]); await breath(); const c = unpack(b); await breath(); told = words2(c, b.v); know(c, told); const ids = new Set(c.map(x => x.id)); own = u.filter(x => !ids.has(x.id)); cat = [...c, ...own]; byId = prep(cat); known = KNOWN.map(t => cat.find(x => x.t === t && !x.pre)?.id).filter(Boolean); models.clear(); past.clear(); grow(extra);
  pocket = new Set(); const me = tail = { v: b.v, done: !b.more, job: null, need: () => me.done ? Promise.resolve(true) : me.job ||= pull(me, b.v).finally(() => { me.job = null; }) }; if (again) await me.need();
}
async function pull(me, v) {
  for (let k = 0; k < 4; k++) { try { const r = await api('/api/rest' + (k ? '?again' : '')); if (me !== tail) return false; if (r.v === v) { await breath(); const L = unpack(r); await breath(); join(L); me.done = true; told = told.then(() => words2(L, v, '/api/tail')); know(L, told, true); return true; } } catch {} await new Promise(r => setTimeout(r, 1500 * 2 ** k)); } return false;
}
// добавленное руками могло оказаться в этой части: остаётся то, что в базе
let pocket = new Set(); // тайтлы из второй части, которые есть в оценках и сравнениях: храним их в браузере, чтобы не ждать всю часть при каждом открытии
function join(L) { const mine = new Set(Object.values(S.profiles).flatMap(refs)), few = L.filter(x => mine.has(x.id)); 
  const ids = new Set(L.map(x => x.id)), gone = [...mine].filter(i => !ids.has(i) && !byId.has(i)); ls.set('pocket', few.length < 300 ? { v: tail.v, L: few.map(x => ({ ...x })), gone } : null); const ours = x => !ids.has(x.id); own = own.filter(ours); extra = extra.filter(ours); if (cat.some(x => ids.has(x.id))) cat = cat.filter(ours); for (const [id, x] of prep(L)) byId.set(id, x); for (const x of L) cat.push(x); for (const i of [...models.keys()]) if (refs(P(i)).some(k => ids.has(k) && !pocket.has(k))) { models.delete(i); past.delete(i); } }
// в профиле есть то, чего в первой части нет: вкус без него посчитался бы неверно, поэтому ждём всё сразу
const refs = p => p ? [...Object.keys(p.ratings || {}), ...Object.keys(p.watch || {}), ...Object.keys(p.skip || {}), ...Object.values(p.pairs || {}).filter(v => !v.tr).flatMap(v => [v.a, v.b]), ...Object.keys(p.meta || {}).filter(k => /^[ew]:/.test(k)).map(k => k.slice(2))].filter(Boolean) : [];
function strays() {
  const k = ls.get('pocket', null), good = !tail.done && k?.v === tail.v, gone = new Set(good ? k.gone : []), miss = () => Object.values(S.profiles).some(p => refs(p).some(i => !byId.has(i) && !gone.has(i)));
  if (good && miss()) { for (const [i, x] of prep(k.L)) if (!byId.has(i)) { byId.set(i, x); cat.push(x); pocket.add(i); } models.clear(); } return miss();
}
let late = null; const backfill = () => tail.done ? null : late ||= tail.need().then(async ok => { late = null; if (!ok) return; if (ui.raw) await heat(); face(); if (sheet.open) { if (/^@/.test(open)) openPerson(+open.slice(1)); return; } const v = view(); if (v === 'pick' && ui.text) drawResults(); else if (v === 'cat' && scrollY < 200) drawCat(); else if ((v === 'me' || v === 'u') && quiet()) render(true); else if (v === 'rated' && ui.find) drawFound(); });
async function words2(c, v, from = '/api/text') { for (let k = 0; k < 4; k++) { try { const t = await api(from + (k ? '?again' : '')); if (t.v === v) { retell(c, t); return tell(); } } catch {} await new Promise(r => setTimeout(r, 1500 * 2 ** k)); } } // часть от другой сборки не подмешиваем: спросим ещё раз
// описания пришли, когда экран уже нарисован: вписываем их на место
function tell() { document.querySelectorAll('[data-p]').forEach(e => { const x = byId.get(e.dataset.p); if (x) e.textContent = x.p || x.d || ''; }); const d = $('.det', sheet), x = open && byId.get(open); if (d && x) d.innerHTML = det(x); }
// Прогноз для всей базы считаем порциями, чтобы страница не замирала
const breath = () => globalThis.scheduler?.yield ? scheduler.yield() : new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const pool = () => ui.raw ? cat : spoken(cat), heat = async () => { for (const i of ui.who) if (P(i)) await M(i).heat(pool(), breath); };
// Произведения, которые администратор добавил к источникам: их находит поиск и открывает карточка. В подбор и каталог не попадают, советы считаются только по размеченной базе
let extra = []; const shelf = () => extra.length ? [...cat, ...extra] : cat;
function grow(L) { for (const x of extra) if (byId.get(x.id) === x) byId.delete(x.id); extra = L.filter(x => x?.id && !byId.has(x.id)); for (const [id, x] of prep(extra)) byId.set(id, x); if (!extra.some(x => Object.values(S.profiles).some(p => p.ratings[x.id]))) return false; models.clear(); return true; } // оценённое учитываем, как и раньше у добавленных руками
function setState(s) { S = { ...S, ...s }; models.clear(); const ids = Object.keys(S.profiles); if (!S.profiles[ui.me]) ui.me = ids[0] || null; crew(); }
// с кем смотрим: свои профили и друзья. Хотя бы один свой есть всегда
function crew() { ui.who = ui.who.filter(P); if (!ui.who.some(i => S.profiles[i])) ui.who = ui.me ? [ui.me] : []; }
const P = (id = ui.me) => S.profiles[id] || cloud.mate(id)?.prof;
const past = new Map(); // прошлый расчёт: отметил «буду смотреть», а вкус не изменился — берём готовый
const M = (id = ui.me) => { if (!models.has(id)) { const m = train(P(id), byId), o = past.get(id), n = o?.sig === m.sig ? o : m; models.set(id, n); past.set(id, n); } return models.get(id); };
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
// место в фильме и отметку серии сохраняем мимо save(): вкус от них не зависит, пересчитывать подбор незачем
const jot = (pid, c, k, v, far) => { const p = S.profiles[pid]; if (!p) return; p[c] ??= {}; if (v === null) delete p[c][k]; else p[c][k] = v; return api('/api/set', { pid, ops: [{ c, k, v }] }).then(r => { if (r.rev === S.rev + 1) S.rev = r.rev; if (far && pid === cloud.my.pid) cloud.touch(); }).catch(() => { if (c === 'meta') toast(WEB ? 'Не сохранилось: браузер не даёт хранить данные' : 'Не сохранилось: сервер на Маке не отвечает'); }); };
const keep = (pid, k, v, far) => { jot(pid, 'play', k, v, far); };
let tt; const toast = (t, undo) => { const e = $('#toast'); e.textContent = t; if (undo) { const b = document.createElement('button'); b.textContent = 'Отменить'; b.onclick = () => { e.classList.remove('on'); undo(); }; e.append(b); } e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 4200); };

// ——— мелочи вида ———
const pct = p => Math.round(p * 100);
const dur = m => m < 60 ? m + ' мин' : (h => h < 10 ? h.toFixed(1).replace('.0', '').replace('.', ',') : Math.round(h))(m / 60) + ' ч';
const meta = x => [kindName(x), x.y, x.film ? dur(x.min) : x.ep ? pl(x.ep, 'серия', 'серии', 'серий') + (x.all > x.ep ? ` в 1-м сезоне, всего ${x.all}` : '') + ', ' + dur(firstLen(x)) : x.all ? pl(x.all, 'серия', 'серии', 'серий') + ' всего' : ''].filter(Boolean).join(' · ') + (x.on ? ' · ещё выходит' : '');
const poster = (x, c = '', big) => `<span class="po ${c}${x.img ? '' : ' no'}" data-c="${x.id}" ${big && x.img && any(x.id) ? `style="background-image:url(${pic(x, 's')})"` : ''}><em>${esc(x.img ? x.t : x.o || x.t)}</em>${x.img ? `<img src="${any(x.id) ? esc(pic(x, big ? 'b' : 's')) : esc(x.img)}" alt="" ${big ? '' : 'loading="lazy"'} onerror="${!big && x.big && any(x.id) ? `this.onerror=()=>{this.parentNode.classList.add('bad');this.remove()};this.src='${esc(pic(x, 'b'))}'` : `this.parentNode.classList.add('bad');this.remove()`}">` : ''}</span>`;
// каждому элементу с data-c — цвета его постера
const any = id => byId.get(id) || ahead.find(id), tint = (root = document) => { root.querySelectorAll('[data-c]').forEach(async e => { const x = any(e.dataset.c); if (x) paint(e, await deep(x)); }); root.querySelectorAll('[data-still]').forEach(async e => { const x = any(e.dataset.still); if (x) paint(e, await tone(x)); }); };
// картинка в половину экрана и меньше: кадр, а если его нет — постер
const scene = (x, size = 'medium') => { const p = x?.img ? esc(pic(x, 'b')) : ''; return still(x || {}, size) || p ? `<img src="${still(x, size) || p}" alt="" onerror="${p ? `this.onerror=()=>this.remove();this.src='${p}'` : 'this.remove()'}">` : ''; };
// Кадр: сразу маленький, поверх проступает большой. Кадра нет — вместо него постер у правого края
function frame(x) {
  const e = document.createElement('span'), im = new Image(), lo = still(x, 'small'); e.className = 'fr'; im.alt = ''; im.onload = () => im.classList.add('ok');
  const post = () => { e.classList.add('post'); if (x.img) e.style.setProperty('--ph', `url("${pic(x, 's')}")`); im.onerror = null; if (x.img) im.src = pic(x, 'b'); }; im.onerror = () => { x.still = false; post(); };
  if (lo) { e.style.backgroundImage = `url(${lo})`; im.src = still(x, 'medium'); } else post(); e.append(im); return e;
}
const TOPDUB = ['Левитация', 'AniLibria', 'Studio Band', 'Дубляжная', 'Dream Cast', 'AniDUB', 'SHIZA Project', 'AnimeVost', 'AniStar'];
const RAN = { к: 'Был в российском прокате', т: 'Показывали в России по телевизору', о: 'Был в российских онлайн-кинотеатрах' }; // откуда знаем: tools/dub.py
function dub(x) {
  if (x.dub === 'native') return ['ok', 'Снято на русском'];
  if (x.dub === 'yes') { const d = [...x.dubs].sort((a, b) => { const i = v => { const k = TOPDUB.findIndex(t => v.startsWith(t)); return k < 0 ? 99 : k; }; return i(a) - i(b); }); return ['ok', d.length ? 'Озвучка есть: ' + d.slice(0, 2).join(', ') + (d.length > 2 ? ` и ещё ${d.length - 2}` : '') : 'Русская озвучка подтверждена']; }
  return x.dub === 'likely' ? ['mid', x.dw ? RAN[x.dw] + ', озвучка должна быть' : 'Озвучка почти наверняка есть, но я не проверял'] : x.dub === 'no' ? ['bad', 'Озвучки пока нет'] : ['bad', 'Озвучку проверь: не подтверждена'];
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
// Без подтверждённой озвучки советуем, только если человек сам это включил или выбрал в поле «Озвучка»
const loud = (on, skip) => ui.raw || skip === 'dub' || Object.values(on.dub || {}).some(Boolean);
const onlyRu = (on, skip) => !loud(on, skip) && !folk(on) && !Object.entries(on.mine || {}).some(([k, v]) => k !== 'new' && v > 0); // в каталоге: своё и работы актёра показываем целиком
function context(text = ui.text, skip = '') { // skip — какое поле не учитывать: нужно, чтобы посчитать его варианты
  const c = parse(text, cat), on = skip ? { ...ui.on, [skip]: undefined } : ui.on, who = folk(on), k = { now: new Date().getFullYear() }; for (const m of ui.moods) Object.assign(c.need, mood(m));
  for (const t of Object.keys(on.type || {})) c.types.add(t); c.ok = x => pass(x, on, k) && (!who || who(x)); c.raw = loud(on, skip); return c;
}
const mood = m => MOODS.find(a => a[0] === m)[1];
// люди из того, что понравилось: ими начинается список в полях «Актёр» и «Режиссёр»
const fans = new Map(), liked = role => { if (!people.ready()) return []; const k = role + S.rev + ui.me; if (!fans.has(k)) { fans.clear(); const T = new Set(Object.entries(P().ratings).filter(e => e[1].s >= 8).map(e => e[0])), n = p => people.works(p, role).concat(role === 'dir' ? people.works(p, 'own') : []).filter(i => T.has(i)).length; fans.set(k, people.all().map(p => [p, n(p)]).filter(a => a[1] > 1).sort((a, b) => b[1] - a[1] || a[0].i - b[0].i).map(a => a[0]).slice(0, 20)); } return fans.get(k); };
const pickEnv = { on: () => ui.on, ctx: () => ({ now: new Date().getFullYear() }), liked, byId: () => byId, pool: skip => cat.filter(able(cat, ui.who.map(P), context(ui.text, skip), ui.hidden)) };
const pickBox = box({ id: 'p', esc, host: () => $('#words'), change: k => { if (k === 'pals') return; ui.hidden.clear(); drawFilters(); drawResults(); }, fields: () => { const E = pickEnv, many = [...Object.values(S.profiles), ...cloud.my.friends.map(f => f.prof)]; return [
  group(E, 'type', 'Что', { any: 'Всё подряд' }), group(E, 'genre', 'Жанр', { any: 'Любой' }),
  choice('mood', 'Настроение', () => MOODS.map(m => [m[0], m[0], ui.moods.has(m[0])]), v => tog(ui.moods, v), { any: 'Любое', clear: () => ui.moods.clear(), counts: () => { const L = E.pool(''), need = context().need; return m => { const q = { ...need, ...mood(m) }; return L.reduce((n, x) => n + (fit(x, q) >= .5 && !(q.K > 0 && slow(x))), 0); }; } }),
  person(E, 'cast', 'Актёр'), person(E, 'dir', 'Режиссёр'), group(E, 'year', 'Год', { any: 'Любой' }),
  choice('pals', 'С кем смотрим', () => many.length > 1 ? many.map(p => [p.id, p.name, ui.who.includes(p.id)]) : [['+', 'Добавить человека', false]], v => v === '+' ? openPeople() : act.who(v), { always: true, value: () => ui.who.length > 1 ? ui.who.map(i => i === ui.me ? 'Я' : P(i).name).join(', ') : 'Только я' }),
  group(E, 'from', 'Страна', { any: 'Любая', fine: 1 }), group(E, 'len', 'Длина', { any: 'Любая', fine: 1, only: ['eve', 'm100', 'm130', 'm150', 's13', 's50', 'long', 'done'] }), group(E, 'rate', 'Оценка зрителей', { any: 'Любая', one: 1, fine: 1 }), group(E, 'go', 'Когда цепляет', { fine: 1 }), group(E, 'who', 'Герои', { fine: 1 }), group(E, 'fame', 'Известность', { fine: 1 }), group(E, 'dub', 'Озвучка', { any: 'Любая', fine: 1 }), minus(E, 'no', 'Чего не надо', NOTS, { fine: 1 })]; } });
let cur = [], at = 0, all = 0, soon;
function viewPick() {
  app.innerHTML = `<section class="stage" id="res"><div class="big" id="big"></div>
    <div class="req"><form class="ask" data-form="ask"><input id="q" name="q" value="${esc(ui.text)}" autocomplete="off" enterkeyhint="search" placeholder="Название, актёр или сюжет" aria-label="Что ищем: название, актёр, режиссёр, сюжет своими словами или настроение"><button type="button" data-act="words" id="fb" aria-expanded="${!!ui.words}"></button><div class="dd hint" hidden></div></form>
    <div class="words ${ui.words ? 'on' : ''}" id="words"></div></div>
    <div class="show" id="show" aria-live="polite"></div><div class="tabs3" id="tabs3"></div></section>${contRow()}`; if ($('#cont')) { tint($('#cont')); contEnds(); }
  new ResizeObserver(shade).observe($('#show')); drawFilters(); drawResults();
}
// «Сейчас смотрю»: полоса внизу главной, есть только когда что-то начато (now.js)
const contRow = () => series.strip();
const contEnds = () => { const e = $('.cts'); if (!e) return; const [a, b] = document.querySelectorAll('.cm button'), max = e.scrollWidth - e.clientWidth; a.parentNode.hidden = max < 4 && e.scrollLeft < 4; a.disabled = e.scrollLeft < 4; b.disabled = e.scrollLeft > max - 4; };
app.addEventListener('scroll', e => { if (e.target.matches?.('.cts')) contEnds(); }, { capture: true, passive: true }); addEventListener('resize', contEnds);
function drawCont() { const e = $('#cont'), t = contRow(); if (e) e.outerHTML = t; else if (t) app.insertAdjacentHTML('beforeend', t); if (t) { tint($('#cont')); contEnds(); } lockup(); }
const qt2 = t => '«' + String(t).replace(/«([^»]*)»/g, '„$1“') + '»';
const qt = t => '«' + esc(t).replace(/«([^»]*)»/g, '„$1“') + '»';
// что включил и ещё не оценил: цифра у «Оценок», сам вопрос там же наверху
// «Избранное»: сердечко (h) и «Буду смотреть» лежат в одном списке, но «Ну как?» спрашиваем только про то, что человек собирался включить
const wished = () => Object.entries(P()?.watch || {}).filter(([id]) => byId.has(id) && !watched(P(), id) && !watching(P(), id)).sort((a, b) => b[1].at - a[1].at).map(a => byId.get(a[0]));
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.4 4.500 13C2.300 10.800 2.300 7.500 4.400 5.500c2.100-2 5.300-1.800 7.200.4l.4.5.4-.5c1.900-2.200 5.100-2.400 7.200-.4 2.100 2 2.100 5.300-.1 7.500z"/></svg>';
const heart = x => x.soon || !byId.has(x.id) || watched(P(), x.id) ? '' : `<button class="hrt" data-act="heart" data-v="${x.id}" aria-pressed="${!!P().watch[x.id]}" aria-label="${esc('В избранное: ' + x.t)}">${HEART}</button>`;
const waiting = () => Object.entries(P()?.watch || {}).filter(([id, w]) => !w.h && byId.has(id) && !watching(P(), id)).sort((a, b) => a[1].at - b[1].at).map(a => byId.get(a[0])); // смотрит по сериям — спрашивать рано
function drawFilters() {
  const n = pickBox.count() + (ui.who.length > 1); $('#fb').textContent = ui.words ? 'Готово' : n ? 'Фильтры: ' + n : 'Фильтры'; pickBox.draw();
}
// пересказ вместо названия: «мальчик видит мёртвых». Указатель слов страница берёт кусками, не ответил — ищем как раньше
const saga = plots(n => api('/api/plot/' + n), i => byId.get(i)?.pop || 0), tale = (text, top, least, ok = () => true) => saga.find(text, { top, least, ok: i => byId.has(i) && ok(i) }).then(L => L.map(r => Object.assign([byId.get(r.id)], r)), () => []);
const byTale = q => saga.told(q) && !byName(shelf(), q, { full: true, top: 1 }).length;
const mini = x => { const r = P().ratings[x.id]?.s; return `<button class="nm" data-act="title" data-v="${x.id}" data-still="${x.id}">${scene(x, 'small')}<span><b>${esc(noYear(x.t))}</b><small>${[x.y, kindName(x), r ? 'твоя оценка ' + mark(r) : watched(P(), x.id) ? 'ты смотрел' : ''].filter(Boolean).join(', ')}</small></span></button>`; };
const told8 = L => L.length ? `<div class="named"><p>${L.length < 2 || L[0].v > L[1].v * 1.5 ? 'Кажется, это оно:' : 'По сюжету похоже на это:'}</p><div class="nms">${L.map(a => mini(a[0])).join('')}</div></div>` : '';
async function drawResults(scroll) {
  if (ui.text) backfill();
  const c = context(); if (c.like) { const id = c.like.id; if (!kins.has(id)) { await kin8(id); if (context().like?.id !== id) return; } c.near = kins.get(id).map(i => i.slice(1)); }
  const same = x => [x.t, x.o].some(t => words(t).join(' ') === words(ui.text).join(' ')), hit = c.like ? {} : man(ui.text); ui.man = hit.who; ui.alt = hit.alt; ui.tale = []; if (ui.man) return drawMan(scroll);
  const text = ui.text; if (!c.like && byTale(text)) { const L = await tale(text, 8, c.got.length ? .7 : undefined); if (text !== ui.text || view() !== 'pick') return; ui.tale = L; }
  const ps = ui.who.map(P), ms = ui.who.map(i => M(i)), list = rank(cat, ms, ps, c, ui.text || pickBox.count() ? ui.hidden : new Set([...ui.hidden, ...free.kept()])); cur = three(list, ms); at = 0; all = list.length; ui.got = c.got.join(', '); ui.named = ui.text.trim().length > 1 && !c.like && !ui.tale.length ? byName(shelf(), ui.text, { soft: !ui.got, top: 3 }) : []; if (ui.got && ui.named.length) ui.named = ui.named.filter(same); await present(scroll);
}
// имя в запросе: «Нолан», «комедии с Керри». Показываем лучшее для тебя из его работ, остальные слова работают как обычно
const man = text => {
  if (text.trim().length < 3 || !people.ready()) return {}; const w = words(text), full = w.join(' '), T = byName(shelf(), text, { soft: false, top: 30 }).filter(x => [x.t, x.o, ...(x.a || [])].some(t => { const n = words(t); return w.every(q => n.some(m => m === q || (q.length > 3 && m.startsWith(q)))); })), h = people.find(text, t => parse(t, []).got.length > 0, T.length > 0); if (!h) return {};
  const title = T.some(x => [x.t, x.o].some(t => words(t).join(' ') === full)) || (!h.full && T.length && (h.all[0].i > 1500 || T.some(x => x.pop > 45))); return title ? { alt: h } : { who: h }; // «Гарри Поттер» — это фильм, а не Моника Поттер
};
async function drawMan(scroll) {
  const h = ui.man, c = context(h.rest), ids = new Set(people.works(h.all[0])), ps = ui.who.map(P), ms = ui.who.map(i => M(i)), list = rank(cat, ms, ps, c, ui.hidden).filter(q => ids.has(q.x.id)); cur = three(list, ms); at = 0; all = list.length; ui.got = c.got.join(', '); ui.named = [];
  const text = ui.text; if (!c.got.length && h.rest.trim().length > 3) { const L = await tale(h.rest, 8, .25, i => ids.has(i)); if (text !== ui.text || view() !== 'pick') return; ui.tale = L; } await present(scroll); // «Ди Каприо тонет корабль»
}
async function present(scroll) {
  const mine = cur; await Promise.race([Promise.all(cur.map(q => tone(q.x))), new Promise(r => setTimeout(r, 900))]); if (mine !== cur || !$('#show')) return;
  drawShow(); if (scroll) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
}
const noYear = t => t.replace(/(?<=\S) \(\d{4}\)$/, ''); // год рядом, в названии он лишний
// рядом — остальные советы кадрами, последней кнопкой новые три
function drawNext() {
  const calm0 = !ui.text && !ui.words && !pickBox.count(), ways = calm0 && P() ? `<div class="ways"><a href="#week"${restday() ? ' class="hot"' : ''}>Три на выходные</a><a href="#clips">Трейлеры</a></div>` : '';
  $('#tabs3').innerHTML = ways + cur.map((q, i) => i === at ? '' : `<button data-act="tab3" data-v="${i}" aria-label="${esc(q.x.t)}, ${pct(q.p)}%"><img src="${esc(still(q.x, 'small') || (q.x.img ? pic(q.x, 's') : ''))}" alt="" onerror="this.onerror=null;this.src='${esc(q.x.img ? pic(q.x, 's') : '')}'"><span class="cp"><span>${esc(noYear(q.x.t.length > 28 ? q.x.t.split(/[:,.] /)[0] : q.x.t))}</span><b>${pct(q.p)}%</b></span></button>`).join('') + (cur.length ? '<button class="nx" data-act="more">Другие</button>' : '');
}
const imdb = x => x.im ? [x.im, 'IMDb'] : x.id[0] === 'a' && x.sc ? [x.sc, 'Shikimori'] : null, num = v => v.toFixed(1).replace('.', ',');
const gist = x => { const size = x.film ? dur(x.min) : x.k !== 'anime' && x.seasons > 1 ? pl(x.seasons, 'сезон', 'сезона', 'сезонов') : x.ep || x.all ? pl(x.ep || x.all, 'серия', 'серии', 'серий') : '', g = (x.g || []).slice(0, 3).join(', ').toLowerCase(); return `<p class="gist">${g ? `<b>${esc(cap1(g))}</b>` : ''}<span>${cap1([kindName(x), x.y, size, x.dub === 'maybe' ? 'озвучку проверь' : ''].filter(Boolean).join(', '))}</span></p>`; };
const two = (n, label, x, small = '') => { const r = imdb(x); return `<div class="two"><p><b>${n}</b> <span>${label}${small ? `<small>${small}</small>` : ''}</span></p>${r ? `<p><b>${num(r[0])}</b> <span>${r[1]}</span></p>` : ''}</div>`; };
const brief = x => { const size = x.film ? dur(x.min) : x.ep || x.all ? pl(x.ep || x.all, 'серия', 'серии', 'серий') : ''; return `${kindName(x)}${size ? ', ' + size : ''}${slow(x) ? ', ' + start(x)[0] : ''}${x.dub === 'maybe' ? ', озвучку проверь' : ''}`; };
// озвучка: подтверждённая встаёт к создателям, сомнительная — строкой под причинами, её надо проверить
const voice = x => { const [c, t] = dub(x); return c !== 'ok' ? null : x.dub === 'native' ? ['Язык', 'Русский'] : t.startsWith('Озвучка есть: ') ? ['Озвучили', t.slice(14)] : ['Озвучка', 'Есть русская']; };
const notes = x => { const [c, t] = dub(x); return `${c === 'ok' ? '' : `<p class="nt"><b>Озвучка.</b> ${esc(t.replace(/^Озвучка почти/, 'Почти').replace(/^Озвучку проверь: не/, 'Не'))}. <a href="https://www.google.com/search?q=${encodeURIComponent(x.t + ' ' + (x.y || '') + ' русская озвучка')}" target="_blank" rel="noopener">Проверить</a></p>`}${x.lo > 1 ? '<p class="nt">Тайтл редкий, знаю его только по описанию, поэтому прогноз грубее.</p>' : ''}`; };
const manLine = h => `<p class="got"><b>${esc(h.all[0].name)}</b>${people.role(h.all[0]) ? ', ' + people.role(h.all[0]) : ''}${ui.got ? '. Ещё понял: ' + esc(ui.got) : ''}. <button class="txt" data-act="person" data-v="${h.all[0].i}">Все работы: ${h.all[0].n}</button>${h.all.slice(1, 3).map(p => ` <button class="txt" data-act="whoq" data-v="${p.i}">${esc(p.name)}</button>`).join('')}</p>`;
const picking = () => { const e = $('#res'); e?.classList.toggle('fil', !!ui.words && cur.length > 0); e?.classList.toggle('dim', !!ui.words || (ui.text && (ui.named?.length > 0 || ui.tale?.length > 0)) || !cur.length); }; // пока выбирают фильтры, описание не мешает: внизу видно, что нашлось
// выбранные в фильтре люди: одной строкой, со ссылкой на все их работы
const crewed = () => people.ready() ? [...new Set([...chosen(ui.on, 'dir'), ...chosen(ui.on, 'cast')])] : [];
const crewLine = () => { const L = crewed(); return L.length && !ui.words ? `<p class="got"><b>${esc(L.map(p => p.name).join(' и '))}.</b> ${L.slice(0, 2).map(p => `<button class="txt" data-act="person" data-v="${p.i}">${L.length > 1 ? esc(p.name.split(' ').at(-1)) + ', все' : 'Все'} работы: ${p.n}</button>`).join(' ')}</p>` : ''; };
const silent = () => { if (loud(ui.on)) return 0; const c = context(), n = f => { const g = able(cat, ui.who.map(P), f, ui.hidden), ids = ui.man ? new Set(people.works(ui.man.all[0])) : null; return cat.reduce((a, x) => a + (mute(x) && g(x) && (!ids || ids.has(x.id))), 0); }; return n({ ...c, raw: true }); }, rawly = n => n ? `<button class="go alt" data-act="raw" data-v="1">Показать без подтверждённой озвучки: ${n}</button>` : '';
const spare = () => pickBox.tags().slice(0, 8).map(([k, v, t]) => { pickBox.off(k, v); const n = pickEnv.pool('').length; pickBox.off(k, v); return [k, v, t, n]; }).filter(a => a[3]).sort((a, b) => b[3] - a[3]).slice(0, 3);
async function drawShow() {
  picking();
  const q = cur[at], box = $('#show'), pals = ui.who.filter(i => i !== ui.me).map(i => P(i).name), got = (pals.length ? `<p class="got duo"><b>Вместе: ты и ${esc(pals.join(', '))}.</b> <button class="txt" data-act="solo">Только для меня</button></p>` : '') + crewLine() + (ui.man ? manLine(ui.man) + told8(ui.tale) : ui.text ? told8(ui.tale) + (ui.named.length ? `<div class="named"><p>${ui.named.length > 1 ? 'Нашёл по названию:' : 'Вот он:'}${ui.alt ? ' ' + ui.alt.all.slice(0, 2).map(p => `<button class="txt" data-act="person" data-v="${p.i}">${esc(p.name)}</button>`).join(' ') : ''}</p><div class="nms">${ui.named.map(mini).join('')}</div></div>` : '') + `<p class="got">${(ui.named.length || ui.tale.length) && !ui.got ? 'А по твоему вкусу:' : ui.got ? 'Понял так: ' + esc(ui.got) : 'Не разобрал запрос, показываю по твоему вкусу. Попробуй словами: умное, без романтики, как «Наруто».'}</p>` : '');
  if (!q && ui.man) { const mut = silent(); box.innerHTML = `${got}<h1 class="lock" id="lock">Нового нет</h1><p class="pt">${ui.got ? 'Под такие условия у этого человека ничего не нашлось.' : mut ? 'Остальное без подтверждённой русской озвучки, поэтому не советую. Весь список по кнопке выше.' : 'Остальное ты уже видел или это продолжения. Весь список по кнопке выше.'}</p><div class="acts">${rawly(mut)}</div>`; $('#big').innerHTML = ''; $('#tabs3').innerHTML = ''; paint(document.body, { f: '#111', i: '#fff', p: '#fff' }); return lockup(); }
  if (!q) { const free = spare(), mut = silent(); box.innerHTML = `${got}<h1 class="lock" id="lock">Пусто</h1><p class="pt">${ui.hidden.size ? 'Всё, что подходило, уже показал.' : crewed().length ? 'Остальное с этими людьми ты уже видел или под условия не подходит.' : mut ? 'С подтверждённой русской озвучкой ничего не нашлось.' : 'Вместе эти условия ничего не дают.'}</p><div class="acts">${rawly(mut)}${free.map(([k, v, t, n]) => `<button class="go alt" data-act="pfx" data-v="${esc(k + '|' + v)}">Убрать «${esc(t)}»: ${n}</button>`).join('')}${cta('Сбросить всё', 'reset')}</div>`; $('#big').innerHTML = ''; $('#tabs3').innerHTML = ''; paint(document.body, { f: '#111', i: '#fff', p: '#fff' }); return lockup(); }
  const x = q.x, ps = ui.who.map(P), w = why(x, M(ui.who[0]), byId), long = x.t.length > 34 && x.t.includes(': '), main = long ? x.t.slice(0, x.t.indexOf(': ')) : noYear(x.t), c = await tone(x); if (q !== cur[at] || !$('#show')) return;
  paint(document.body, c); $('#res').style.setProperty('--k', c.k); $('meta[name="theme-color"]').content = c.f;
  const big = main.length > 26 ? 'l3' : main.length > 13 ? 'l2' : '';
  box.innerHTML = `${got}<div class="ttl">${SLOT.includes(q.slot) ? `<p class="slot">${q.slot}</p>` : ''}<h1 class="lock ${big}" id="lock" aria-label="${esc(x.t)}">${esc(main)}</h1>${long ? `<p class="subt">${esc(x.t.slice(main.length + 2))}</p>` : ''}</div>
    ${gist(x)}<p class="pt"><span><span data-p="${x.id}">${esc(x.p || x.d)}</span>&ensp;</span><button class="tvl" data-act="title" data-v="${x.id}">Трейлер и каст</button></p>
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
  const e = $('#lock'), box = $('#show'); if (!e || !e.clientWidth) return; try { await Promise.race([document.fonts.load('700 60px Jost', 'Яй'), new Promise(r => setTimeout(r, 400))]); } catch {} if (!e.isConnected) return; // шрифт может и не прийти: меряем тем, что есть
  const nope = $('#nope'), over = () => document.documentElement.scrollHeight - innerHeight - (nope && !nope.hidden ? nope.offsetHeight : 0) > 1; box.classList.remove('tight'); e.style.fontSize = '';
  let s = parseFloat(getComputedStyle(e).fontSize); const s0 = s, cut = k => { while ((over() || e.scrollWidth > box.clientWidth) && s > s0 * k && s > 25) e.style.fontSize = (s *= .94) + 'px'; }; if (ui.words) return;
  cut(.74); if (over()) { box.classList.add('tight'); cut(.5); }
  shade();
}
let rz; const refit = () => { clearTimeout(rz); rz = setTimeout(lockup, 120); }; addEventListener('resize', refit); document.fonts.addEventListener('loadingdone', refit); // шрифт пришёл позже — название перемеряем
const step = d => { if (cur.length) { at = (at + d + cur.length) % cur.length; drawShow(); } };
addEventListener('keydown', e => { if (view() === 'pick' && !sheet.open && !e.target.matches('input')) { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); } });
let sx = null, sy; addEventListener('touchstart', e => { sx = e.target.closest('#res') && !e.target.closest('.req, .ws, .nm') ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, { passive: true }); addEventListener('touchend', e => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 50 && Math.abs(e.changedTouches[0].clientY - sy) < 60) step(d < 0 ? 1 : -1); });

// ——— экран «Каталог» ———
const CAT0 = () => ({ q: '', on: { mine: { new: 1 } }, sort: [['p', -1]] });
ui.cat = { ...CAT0(), ...(ls.get('cat2', null) || (t => t ? { on: { mine: { new: 1 }, type: t } } : {})(ls.get('cat', {}).on?.type)), q: '' }; let found = [], shown = 0;
const joint = ps => ps.length > 1 ? .7 * Math.min(...ps) + .3 * ps.reduce((a, b) => a + b) / ps.length : ps[0];
const ctx = asked => { const ms = ui.who.map(i => M(i)), ps = ui.who.map(P); ms.forEach(m => m.warm(pool())); const st = stories(cat, ps); return { told: x => st.has(x.fam), ban: x => banned(x, ps, asked), now: new Date().getFullYear(), p: x => joint(ms.map(m => m.predict(x).p)), sd: x => ms[0].predict(x).sd, seen: x => ps.some(p => watched(p, x.id)), watch: x => ps.some(p => p.watch[x.id]), on: x => ps.some(p => watching(p, x.id)), skip: x => ps.some(p => p.skip[x.id] && p.skip[x.id].why !== 'seen'), mine: x => P().ratings[x.id]?.s || null }; };
const typeOf = () => { const e = Object.entries(ui.cat.on.type || {}).filter(q => q[1]); return e.length === 1 && e[0][1] > 0 ? e[0][0] : ''; };
const catCtx = () => ctx(new Set(Object.keys(ui.cat.on.type || {}))), asks = () => Object.values(ui.cat.on.from || {}).some(v => v > 0) || ui.cat.on.mine?.seen;
const catEnv = { on: () => ui.cat.on, ctx: catCtx, liked, byId: () => byId, pool: skip => { const on = skip ? { ...ui.cat.on, [skip]: undefined } : ui.cat.on, who = folk(on), c = catCtx(), ask = asks(), q = onlyRu(on, skip); return cat.filter(x => !(q && mute(x)) && (ask || !c.ban(x)) && pass(x, on, c) && (!who || who(x))); } };
const catBox = box({ id: 'c', esc, host: () => $('#cfields'), change: () => drawCat(true), fields: () => { const E = catEnv, st = ui.cat, ty = typeOf(), ways = i => [...WAYS, ...MOODWAYS].filter(w => !i || w[1] !== st.sort[0][0]).map(w => [w[1] + '~' + w[2], w[0], st.sort[i]?.[0] === w[1] && st.sort[i][1] === w[2]]), heads = Object.fromEntries(MOODWAYS.map(w => [w[1] + '~' + w[2], 'По настроению']));
  const way = i => v => { const [k, d] = v.split('~'); if (i && st.sort[1]?.[0] === k && st.sort[1][1] === +d) st.sort.length = 1; else st.sort[i] = [k, +d]; if (!i && st.sort[1]?.[0] === k) st.sort.length = 1; if (k === 'mine') st.on.mine = { seen: 1 }; };
  return [choice('sort', 'Сначала', () => ways(0), way(0), { always: true, heads }), group(E, 'genre', 'Жанр', { any: 'Любой' }), ty === 'anime' ? null : person(E, 'cast', 'Актёр'), person(E, 'dir', 'Режиссёр'), group(E, 'year', 'Год', { any: 'Любой' }), group(E, 'rate', 'Оценка зрителей', { any: 'Любая', one: 1 }),
    group(E, 'from', 'Страна', { any: 'Любая', fine: 1 }), group(E, 'len', 'Длина', { any: 'Любая', fine: 1 }), group(E, 'feel', 'По ощущению', { any: 'Любое', fine: 1 }), group(E, 'go', 'Когда цепляет', { fine: 1 }), group(E, 'who', 'Герои', { fine: 1 }), group(E, 'fame', 'Известность', { fine: 1 }), group(E, 'dub', 'Озвучка', { any: 'Любая', fine: 1 }), minus(E, 'no', 'Чего не надо', NOTS, { fine: 1 }), group(E, 'mine', 'Показывать', { must: 'new', fine: 1 }), choice('sort2', 'А потом', () => ways(1), way(1), { always: true, any: 'Неважно', heads, fine: 1 })]; } });
// пока ничего не выбрано — полки, которые листаются вправо; выбрал условие или нажал «Все» — один список
const listing = () => !!(ui.cat.q.trim() || ui.cat.list || catBox.count() || ui.cat.sort.length > 1 || ui.cat.sort[0][0] !== 'p');
function viewCat() {
  app.innerHTML = `<section class="page cat"><div class="chead"><div class="ws secs" id="secs"></div><form class="ask" data-form="cat"><input id="cq" value="${esc(ui.cat.q)}" autocomplete="off" enterkeyhint="search" placeholder="Название, режиссёр или актёр" aria-label="Поиск по названию, режиссёру или актёру"><button type="button" data-act="cfil" id="cfb"></button><div class="dd hint" hidden></div></form></div>
    <div class="words" id="cfields"></div><div class="foundbar" id="fbar"></div><div id="rows"></div><div class="shelf" id="wall"></div><div id="end"></div></section>`;
  if (needPeople(ui.cat.on) && !people.ready()) people.load().then(() => { if (view() === 'cat') drawCat(true); });
  drawCat(true); new IntersectionObserver(e => { if (e.some(q => q.isIntersecting)) moreCat(); }, { rootMargin: '900px' }).observe($('#end'));
}
// Полки: одна мысль на строку, тайтл встречается один раз. Порядок — от того, что человек чаще смотрит и что ему скорее зайдёт
const MANY = { Комедия: 'Комедии', Драма: 'Драмы', Боевик: 'Боевики', Триллер: 'Триллеры', Детектив: 'Детективы', Криминал: 'Про криминал', Мелодрама: 'Мелодрамы', История: 'Исторические', Военное: 'Про войну', Спорт: 'Про спорт', Медицина: 'Про врачей', Школа: 'Про школу', Музыка: 'Про музыку', Семейное: 'Для всей семьи', Супергерои: 'Про супергероев' };
let shelves = { k: '', L: [] };
function racks(type) {
  const key = [type, S.rev, ui.me, ui.who.join(), cat.length, ui.raw].join('|'); if (shelves.k === key) return shelves.L;
  const c = ctx(new Set(type ? [type] : [])), base = cat.filter(x => (ui.raw || !mute(x)) && !x.pre && !x.rec && (!type || kind(x) === type) && !c.seen(x) && !c.told(x) && !c.ban(x) && !c.skip(x) && !c.watch(x) && !c.on(x)), chance = new Map(base.map(x => [x, c.p(x)])), by = l => l.sort((a, b) => chance.get(b) - chance.get(a)), used = new Set(), R = [];
  const add = (t, f, on, pre) => { const all = pre || base.filter(f), l = by(all.filter(x => !used.has(x))).slice(0, 18); if (l.length < 6) return; l.forEach(x => used.add(x)); R.push({ t, on, l: l.map(x => [x, chance.get(x)]), n: pre ? base.length : all.length }); }, G = (g, k) => GROUPS.find(q => q.id === g).o.find(o => o[0] === k)[2], now = q => G('year', 'now')(q, c);
  if (!type) {
    const n = {}; for (const i of Object.keys(P().ratings)) { const x = byId.get(i); if (x) n[kind(x)] = (n[kind(x)] || 0) + 1; } const K = GROUPS[0].o.slice().sort((a, b) => (n[b[0]] || 0) - (n[a[0]] || 0)), top = K.flatMap(k => by(base.filter(x => kind(x) === k[0])).slice(0, 5));
    add('Скорее всего зайдёт', null, {}, top); for (const [k, t] of K) add(t, x => kind(x) === k, { type: { [k]: 1 } }); add('Новинки', now, { year: { now: 1 } }); add('Хорошее, о чём мало кто знает', x => G('fame', 'rare')(x) && (x.im || x.sc) >= 7.3, { fame: { rare: 1 }, rate: { r70: 1 } });
  } else {
    add('Скорее всего зайдёт', () => true, {}); add('Новинки', now, { year: { now: 1 } });
    const g = GROUPS.find(q => q.id === 'genre').o.map(o => { const l = base.filter(o[2]); return [o, l.length, by(l.slice()).slice(0, 18).reduce((a, x) => a + chance.get(x), 0) / 18]; }).filter(a => a[1] >= 30).sort((a, b) => b[2] - a[2]).slice(0, 8);
    for (const [o] of g) add(MANY[o[0]] || o[0], o[2], { genre: { [o[0]]: 1 } }); add('Хорошее, о чём мало кто знает', x => G('fame', 'rare')(x) && (x.im || x.sc) >= 7.3, { fame: { rare: 1 }, rate: { r70: 1 } });
  }
  shelves = { k: key, L: R }; return R;
}
const plate = (x, p) => `<div class="tw"><button class="pl" data-act="title" data-v="${x.id}">${poster(x)}<span><b>${pct(p)}%</b> ${esc(noYear(x.t))}</span></button>${heart(x)}</div>`;
function drawRacks(type) {
  const L = racks(type), kd = x => esc(x.toLowerCase()); $('#fbar').hidden = true; $('#wall').innerHTML = ''; found = []; shown = 0;
  $('#rows').innerHTML = L.map((r, i) => `<section class="row" data-row="c${i}"><h3><button data-act="shelf" data-v="${i}" aria-label="${esc(r.t)}: показать все">${esc(r.t)} <small>все ${r.n.toLocaleString('ru')}</small></button><span><button data-act="slide" data-v="c${i}|-1" aria-label="Листать назад" disabled>${ARROW}</button><button data-act="slide" data-v="c${i}|1" aria-label="Листать вперёд">${ARROW}</button></span></h3><div class="pls">${r.l.map(a => plate(...a)).join('')}</div></section>`).join(''); rackEnds();
}
const rackEnds = e => (e ? [e] : [...app.querySelectorAll('.pls')]).forEach(e => { const [a, b] = e.parentNode.querySelectorAll('h3 span button'), max = e.scrollWidth - e.clientWidth; a.disabled = e.scrollLeft < 4; b.disabled = e.scrollLeft > max - 4; });
app.addEventListener('scroll', e => { if (e.target.matches?.('.pls')) rackEnds(e.target); }, { capture: true, passive: true }); addEventListener('resize', () => rackEnds());
const NOUN = { film: ['фильм', 'фильма', 'фильмов'], anime: ['аниме', 'аниме', 'аниме'], series: ['сериал', 'сериала', 'сериалов'], toon: ['мультфильм', 'мультфильма', 'мультфильмов'], '': ['вариант', 'варианта', 'вариантов'] };
const MINE = { new: n => n % 10 === 1 && n % 100 !== 11 ? ', который ты не смотрел' : ', которые ты не смотрел', seen: () => ' из просмотренного', more: () => ' из продолжений виденного', on: () => ' — смотришь сейчас', watch: () => ' из избранного', skip: () => ' из отложенного' };
function drawCat(controls) {
  backfill();
  const st = ui.cat, c = catCtx(), type = typeOf(), { who, alt } = man(st.q), wide = !!st.q.trim(), num = k => k.toLocaleString('ru'), list = listing(), saga1 = wide && !who && byTale(st.q); let off = 0; if (saga1 && ui.cat.tq !== st.q) { const q = ui.cat.tq = st.q; ui.cat.tl = null; tale(q, 36, .3).then(L => { if (ui.cat.q !== q) return; ui.cat.tl = L.map(a => a[0]); if (view() === 'cat') drawCat(); }); } ls.set('cat2', { on: st.on, sort: st.sort });
  if (controls) { $('#secs').innerHTML = [['', 'Всё'], ...GROUPS[0].o].map(o => chip(o[1], type === o[0], 'sec', o[0])).join(''); $('#cfields').classList.toggle('on', !!ui.cfil); if (ui.cfil) catBox.draw(); }
  const n = catBox.count(), b = $('#cfb'); b.textContent = ui.cfil ? 'Готово' : n ? 'Фильтры: ' + n : 'Фильтры'; b.setAttribute('aria-expanded', !!ui.cfil);
  if (!list) return drawRacks(type); $('#rows').innerHTML = ''; $('#fbar').hidden = false;
  if (who) { const ids = new Set(people.works(who.all[0])), l = query(cat.filter(x => ids.has(x.id)), { ...st, q: '', on: { ...st.on, mine: {} } }, { ...c, ban: null }); found = [...l.filter(x => !c.seen(x)), ...l.filter(c.seen)]; } else { const f = wide ? null : folk(st.on); found = saga1 && ui.cat.tl?.length ? ui.cat.tl.filter(x => !type || kind(x) === type) : query(wide ? shelf() : f ? cat.filter(f) : cat, st, c); if (!wide && onlyRu(st.on)) { const l = found.filter(x => !mute(x)); off = found.length - l.length; found = l; } } shown = 0;
  const mine = Object.keys(st.on.mine || {}).find(k => st.on.mine[k] > 0), on = ui.cfil ? '' : catBox.tags().map(([k, v, t]) => `<button class="tag" data-act="cfx" data-v="${esc(k + '|' + v)}" aria-label="Убрать условие ${esc(t)}">${esc(['cast', 'dir'].includes(k) ? t : t.toLowerCase())} ×</button>`).join(''), w = NOUN[type], k = found.length, back = '<button class="txt" data-act="creset">К полкам</button>';
  $('#fbar').innerHTML = who ? `<p><b class="nmb">${esc(who.all[0].name)}</b> ${[people.role(who.all[0]), pl(k, 'работа', 'работы', 'работ')].filter(Boolean).join(', ')}</p>${who.all.slice(1, 4).map(p => `<button class="txt" data-act="catq" data-v="${p.i}">${esc(p.name)}</button>`).join('')}${back}` : wide ? `${k ? `<p><b>${num(k)}</b> ${saga1 && ui.cat.tl?.length ? 'по сюжету, похожее первым' : 'по названию, во всей базе'}</p>` : ''}${k ? (alt?.all || []).slice(0, 2).map(p => `<button class="txt" data-act="person" data-v="${p.i}">${esc(p.name)}</button>`).join('') : ''}${back}` : `<p><b>${num(k)}</b> ${pl(k, ...w).replace(/^\d+ /, '')}${mine ? MINE[mine](k) : ''}</p>${off ? `<button class="txt" data-act="raw" data-v="1">Ещё ${num(off)} без подтверждённой озвучки</button>` : ui.raw ? '<button class="tag" data-act="raw" data-v="" aria-label="Убрать то, где озвучка не подтверждена">и без подтверждённой озвучки ×</button>' : ''}${on}${ui.cfil ? '' : `<button class="txt" data-act="csort">Сначала ${wayName(st.sort[0])}</button>`}${k > 1 ? '<button class="txt" data-act="lucky">Выбери за меня</button>' : ''}${back}`;
  $('#wall').innerHTML = found.length ? '' : `<p class="none">${wide ? 'Ни названия, ни человека с таким именем в базе нет. Фильм или сериал можно добавить на экране «Оценки».' : off ? 'С подтверждённой озвучкой под такое сочетание ничего нет.' : 'Под такое сочетание ничего нет. Убери одно из условий.'}</p>`; moreCat();
}
function moreCat() {
  const w = $('#wall'); if (!w || shown >= found.length) return; const c = ctx(), part = found.slice(shown, shown += 48), t = document.createElement('template');
  t.innerHTML = part.map(x => won(x, c, label(ui.cat, x, c))).join(''); tint(t.content); w.append(t.content);
}
function won(x, c, more = '') { const l = c.mine(x) ? 'твоя оценка' : c.seen(x) ? 'ты смотрел' : more; return `<div class="tw"><button class="tile" data-act="title" data-v="${x.id}" data-c="${x.id}">${poster(x)}<span class="tx"><b>${mark(c.mine(x)) || pct(c.p(x)) + '<i>%</i>'}</b><span>${esc(x.t)}<small>${esc([x.y, brief(x).split(',')[0], l].filter(Boolean).join(', '))}</small></span></span></button>${heart(x)}</div>`; }
// страница актёра или режиссёра: site/js/man.js
function openPerson(n) { backfill(); open = '@' + n; ed = null; return folks.view(n); }
const behind = () => { const b = trail.at(-1); return !b ? '' : `<button class="txt" data-act="back">${b[0] === '@' ? 'Назад: ' + esc(folks.name(+b.slice(1)) || 'к актёру') : 'Назад к ' + qt(byId.get(b).t)}</button>`; };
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
  const v = l.filter(a => !mute(a[0])); return (v.length > 3 ? v : l.length > 3 ? l : cat.filter(y => ok(y) && !mute(y) && kind(y) === kind(x)).map(y => [y, 1.6 * sameTaste(x, y) + (g.size ? 1.8 * (y.g || []).filter(q => g.has(q)).length / Math.max(g.size, (y.g || []).length) : 0) + .004 * (y.pop ?? 0)]).sort((a, b) => b[1] - a[1]).map(a => [a[0], ''])).slice(0, 6); };
const like = id => `<button class="go hg" data-act="heart" data-v="${id}" aria-pressed="${!!P().watch[id]}">${HEART}<span>${P().watch[id] ? 'В избранном' : 'В избранное'}</span></button>`;
// причины кадрами: pages помнит, что показано в открытой карточке, чтобы картинки встали под свои слова
let pages = null;
const reasonsOf = x => { const ps = ui.who.map(P), w = why(x, M(ui.who[0]), byId), V = whys.views(x, w, t => '«' + noYear(t).replace(/«([^»]*)»/g, '„$1“') + '»', ps.length > 1 ? ps.map((p, i) => [p.name, pct(M(ui.who[i]).predict(x).p)]) : []); pages = { V, liked: w.good[0] && byId.get(w.good[0].id) }; return whys.strip(V, esc) + notes(x); };
let frameq = null; const framed = () => frameq ??= api('/api/frames').catch(() => { frameq = null; return {}; });
const stillsOf = async x => { const [F, C] = await Promise.all([framed(), reels().catch(() => ({}))]), v = C[x.id] || ''; return whys.stills(x, F[x.id], v.includes(':') ? '' : v); };
const crewOf = (x, d) => whys.crew(d, voice(x), esc, (n, h) => card.link2(n, h, x.id));
// кнопки карточки. Отметил серию — перерисовываем только их, остальное на месте
function deeds(x) {
  const id = x.id, r = P().ratings[id], seen = watched(P(), id), on = series.on(id), go = x.film || on ? '' : `<button class="txt" data-act="now" data-v="${id}">Смотрю сейчас</button>`;
  return `<div class="acts"><span id="mGo"></span>${on ? '' : r?.s ? cta('Изменить оценку', 'rate', id) + go : seen ? `${cta('Поставить оценку', 'rate', id)}${go}<button class="txt" data-act="unseen" data-v="${id}">Не смотрел</button>` : `${like(id)}${cta('Уже смотрел', 'seen', id, 'alt')}${go}<button class="txt" data-act="skip" data-v="${id}|no">Не моё</button>`}${mates.button(id)}</div>${seen && !on ? `<div class="when"><h3>Когда смотрел</h3>${years.ask('yr', id, years.known(id))}</div>` : ''}`;
}
// пересказ: кто отметил серию, тому только до неё
const recall = x => { const q = series.spot(x.id), before = id => { for (let y = x, i = 0; i < 40 && byId.has(y.pre); i++) { y = byId.get(y.pre); if (y.id === id) return true; } return false; }; return remind.put($('#mRem'), x, q && (S => safe(S, x, series.list(x), q, { seen: i => watched(P(), i), before }))); };
function touched(x) { if (open !== x.id || !$('#mDo')) return; $('#mDo').innerHTML = deeds(x); series.draw(x); offer(x); recall(x); }
function openTitle(id) {
  const x = byId.get(id), c = ctx(), ps = ui.who.map(P), r = P().ratings[id], seen = watched(P(), id), kin = x.fam && Object.entries(P().ratings).map(([i, q]) => ({ id: i, s: q.s, t: byId.get(i)?.t, f: byId.get(i)?.fam })).find(q => q.f === x.fam && q.s && q.id !== id), head = first(x), L = parts(x); ed = null; open = id;
  const back = behind();
  sheet.innerHTML = `<div class="sh film" data-still="${x.id}"><div class="hero" id="hero"><div class="hd">${back}<button class="x" data-act="close">Закрыть</button></div><div><h2>${esc(noYear(x.t))}</h2>${gist(x)}</div></div><div class="shb"><p class="pt" data-p="${x.id}">${esc(x.p || x.d)}</p>${x.rec ? '<p>Это нарезка сериала, лучше смотреть сам сериал.</p>' : ''}${!seen && kin ? `<p>Это та же история, что ${qt(kin.t)}, у тебя ${mark(kin.s)}. Если уже смотрел, отметь.</p>` : x.pre === 'нет' ? '<p>Это продолжение, начала истории в базе нет.</p>' : ''}${!kin && head !== x ? `<p>Это продолжение, начинать с <button class="txt" data-act="title" data-v="${head.id}">${qt(head.t)}</button></p>` : ''}${r?.s ? two(mark(r.s), 'твоя оценка', x) : seen ? two('✓', 'смотрел, без оценки', x) : two(pct(c.p(x)) + '%', ps.length > 2 ? 'зайдёт всем' : ps.length > 1 ? 'зайдёт обоим' : 'зайдёт тебе', x)}
    <div id="mDo" class="mdo">${deeds(x)}</div><div id="mNow" class="mblk"></div><div id="mPlay" class="mblk"></div><div id="adv" class="adv" hidden></div>${mates.extra(id)}
    ${seen || L.some(y => watched(P(), y.id)) || stopped(id) || series.spot(id) ? '<div id="mRem" class="mblk"></div>' : ''}<div id="mTop" class="mblk">${card.waiting}</div><div id="mEps" class="mblk"></div>
    ${reasonsOf(x)}<div id="mCrew" class="mblk">${crewOf(x)}</div>
    <div id="mCast" class="mblk"></div>
    ${L.length > 1 ? whys.line(L.map(y => ({ id: y.id, y: y.y, t: y.t, on: y === x, s: [kindName(y), P().ratings[y.id]?.s ? 'твоя ' + mark(P().ratings[y.id].s) : watched(P(), y.id) ? 'смотрел' : ''].filter(Boolean).join(', ') })), esc) : ''}
    ${seen || L.some(y => watched(P(), y.id)) || stopped(id) || series.spot(id) ? '' : '<div id="mRem" class="mblk"></div>'}<section class="blk"><h3>Похожее</h3><div id="mBut" class="ws but"></div><div class="shelf six" id="mLike"></div></section></div></div>`;
  $('#hero').prepend(frame(x)); reels().then(v => spot(x, card.clip(v[x.id])), () => {}); tone(x).then(c => { if (open === x.id) $('#hero')?.style.setProperty('--k', c.k); }); tint(sheet); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; whys.seek(sheet); whys.all(sheet); fill(x); offer(x); series.put(x).then(() => recall(x)); recall(x); worth(x, seen || series.on(id)); buts = []; alike(x).then(l => { if (open !== x.id) return; likes = l; drawLikes(l); drawBut(x); });
}
// «Похоже, но…»: кнопки меняют то же «Похожее», а не добавляют ещё один ряд
let buts = [], likes = [];
const butEnv = x => { const c = ctx(new Set([kind(x)])); return { ok: y => !c.ban(y) && !c.seen(y) && !c.skip(y) && !(y.fam && c.told(y)), p: c.p, kin: (kins.get(x.id) || []).map(i => i.slice(1)) }; };
const drawLikes = l => { const e = $('#mLike'); if (!e) return; e.innerHTML = l.map(([y, why]) => tile(y, P().ratings[y.id], 'title', y.id, why)).join(''); tint(e); };
function drawBut(x) {
  const e = $('#mBut'), o = butEnv(x); if (!e) return; const can = offers(x, cat, o); if (!can.length) return e.remove();
  e.innerHTML = '<span>Похоже, но</span>' + WANTS.filter(w => can.includes(w[0])).map(w => `<button class="w" data-act="but" data-v="${w[0]}" aria-pressed="${buts.includes(w[0])}" ${!buts.includes(w[0]) && buts.length && !nearly(x, [...buts, w[0]], cat, { ...o, p: () => .5, top: 1 }).length ? 'disabled' : ''}>${w[1].toLowerCase()}</button>`).join('');
}
async function worth(x, seen) { if (WEB || x.film) return; const d = await api('/api/eps/' + x.id).catch(() => null), e = $('#mEps'); if (open !== x.id || !e || !d?.s) return; e.innerHTML = eps.block(x, d, seen); eps.wire(e); }
// ——— просмотр: плеер грузится по первому нажатию, до этого карточка знает только, есть ли что включить ———
let film = null, going = null;
const hush = () => { const b = $('.tvb', sheet); if (b?._was != null) { b.innerHTML = b._was; b.hidden = !b._was; b._was = null; } unroll(); }; // трейлер и фильм разом не играют
// трейлер на месте большого кадра: кончился или закрыли карточку — кадр возвращается
let reelq = null; const reels = () => reelq ??= api('/api/clips').catch(e => { reelq = null; throw e; });
const unroll = () => { const h = $('#hero'); h?.querySelector('iframe')?.remove(); h?.querySelector('.hoff')?.remove(); h?.classList.remove('on'); };
const spot = (x, t) => { const h = $('#hero'); if (open !== x.id || !h || !t) return; h.querySelector('.htv')?.remove(); h.insertAdjacentHTML('afterbegin', card.spot(t)); };
addEventListener('message', e => { const h = $('#hero'), w = card.heard(e, h?.querySelector('iframe')); if (w === 'end') unroll(); else if (w === 'bad') { const v = h.querySelector('iframe').dataset.v; unroll(); h.querySelector('.htv')?.remove(); h.querySelector('.hd').insertAdjacentHTML('afterend', `<p class="hoff">Этот ролик закрыли для показа на других сайтах. <a href="https://www.youtube.com/watch?v=${esc(v)}" target="_blank" rel="noopener">Открыть на YouTube</a></p>`); } });
const cinema = () => going ??= import('./play/player.js').then(m => { film = m.cinema({ esc, pid: () => ui.me, prof: P, write: keep, start: hush }); }).catch(e => { going = null; throw e; });
const stopped = id => { const q = resume(P(), i => i === id)[0], n = series.next(id); return n && !(q?.at > n.at) ? { id, ep: n, t: 0, d: 0, at: n.at } : q; }; // отметка серии новее места в плеере — включаем со следующей
const playable = (id, L) => { const q = stopped(id); return q?.ep && !L.some(s => sameEp(s, q.ep)) ? undefined : q; };
whys.wire(sheet);
new MutationObserver(() => { if (film?.id() && !film.here()) film.stop(); }).observe(sheet, { childList: true });
async function offer(x) {
  let L = []; try { L = await sources(x.id); } catch {} const e = $('#mGo'), boss = cloud.my.admin === 'yes' ? `<button class="txt" data-act="srcof" data-v="${x.id}">${L.length ? 'Источники' : 'Добавить источник'}</button>` : ''; if (open !== x.id || !e || film?.id() === x.id) return; if (!L.length) { e.innerHTML = boss; return; } const q = playable(x.id, L);
  sheet.firstElementChild.classList.add('has'); e.innerHTML = cta(!q ? 'Смотреть' : q.ep ? (q.t > 60 ? 'Продолжить: ' : 'Смотреть: ') + epName(q.ep) : q.t > 60 ? 'Продолжить с ' + clock(q.t) : 'Смотреть', 'watchit', x.id) + boss;
}
async function fill(x) {
  let d = null; const own = reels().catch(() => ({})), { V, liked } = pages, pics = stillsOf(x), box = $('.why', sheet); pics.then(L => open === x.id && whys.paint(box, V.map((_, i) => L[i]))); try { [d] = await Promise.all([info(x.id), told]); } catch {} const v = (await own)[x.id]; if (open !== x.id || !$('#mTop')) return; // пока ждали, открыли другое
  if (d) { d = { ...d, trailer: card.choose(d.trailer, v) }; if (!$('#hero')?.classList.contains('on')) spot(x, d.trailer); }
  $('#mTop').innerHTML = d ? card.trailer(x, d) + card.about(x, d) : card.failed(x); if (d) $('#mCrew').innerHTML = crewOf(x, d);
  const L = await pics, n = d ? whys.taken(V, L, d.shots.length) : 0; if (open !== x.id || !$('#mCast')) return; $('#mCast').innerHTML = d ? card.cast(x, d) + card.shots(x, d, n) : '';
  whys.paint(box, whys.dress(x, V, L, d ? card.frames(x, d).slice(n ? -n : 0) : [], liked)); // своих кадров мало — берём скриншоты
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
    ${years.band()}<div class="ws tabs">${[['all', 'Все'], ['film', 'Фильмы'], ['anime', 'Аниме'], ['series', 'Сериалы'], ['toon', 'Мультфильмы'], ...(bare().length ? [['bare', 'Без оценки']] : [])].map(t => chip(t[1], ui.list === t[0], 'tab', t[0])).join('')}</div><button class="txt mark" data-act="grid">Отметить сразу много</button><div class="shelf" id="shelf"></div></section>`;
  tint(app); drawShelf(); drawFound();
}
function tile(x, r, act = 'rate', v = x.id, why = '') { return `<div class="tw"><button class="tile" data-act="${act}" data-v="${esc(v)}" data-c="${x.id}">${poster(x)}<span class="tx">${r?.s ? `<b>${mark(r.s)}</b>` : ''}<span>${esc(x.t)}<small>${why ? why + (x.y ? ', ' + x.y : '') : r ? (r.plus?.length || r.minus?.length ? esc([...(r.plus || []).map(a => '+ ' + (topicOf(a) || a)), ...(r.minus || []).map(a => '− ' + (topicOf(a) || a))].slice(0, 3).join(', ')) : r.est ? 'балл примерный, поправь' : '') : esc([x.k === 'anime' ? 'аниме' : x.film ? 'фильм' : 'сериал', x.y].filter(Boolean).join(', '))}</small></span></span></button>${heart(x)}</div>`; }
function drawShelf() {
  const p = P(), L = Object.entries(p.ratings).map(([id, r]) => [byId.get(id), r]).filter(([x, r]) => x && (ui.list === 'all' || (ui.list === 'raw' ? !(r.plus?.length || r.minus?.length) : kind(x) === ui.list))).sort((a, b) => (b[1].at || 0) - (a[1].at || 0) || b[1].s - a[1].s);
  if (ui.list === 'bare') { $('#shelf').innerHTML = bare().map(i => tile(byId.get(i))).join(''); return tint($('#shelf')); }
  $('#shelf').innerHTML = L.length ? L.map(([x, r]) => tile(x, r)).join('') : '<p>Здесь пока пусто. Найди тайтл в поиске выше и поставь балл.</p>'; tint($('#shelf'));
}
let far = null;
function drawFound() {
  const box = $('#found'), q = ui.find.trim().toLowerCase().replace(/ё/g, 'е'); if (q.length < 2) { box.innerHTML = ''; return; }
  const by = man(q).who, loc = by ? people.works(by.all[0]).map(i => byId.get(i)).filter(Boolean).sort((a, b) => !!P().ratings[a.id] - !!P().ratings[b.id] || b.pop - a.pop).slice(0, 36) : byName(shelf(), q, { top: 12 });
  const web = far?.q === ui.find.trim() ? far.items.filter(x => !byId.has(x.id)) : null;
  box.innerHTML = `${by ? `<p><b>${esc(by.all[0].name)}</b>, ${people.role(by.all[0])}. Отметь, что видел.</p>` : ''}${loc.length ? `<div class="shelf">${loc.map(x => tile(x, P().ratings[x.id])).join('')}</div>` : `<p>В базе такого нет.</p>`}${web ? (web.length ? `<h3>Нашёл в сети</h3><div class="shelf">${web.map((x, i) => tile(x, null, 'addweb', i)).join('')}</div>` : `<p>${far.errors.length ? 'Поиск в сети не ответил, попробуй ещё раз.' : 'И в сети не нашёл. Проверь название.'}</p>`) + (far.errors.length && web.length ? '<p class="sub">Один из источников не ответил, список может быть неполным.</p>' : '') : `<button class="go" data-act="far">Искать в сети</button>`}`; tint(box);
}

// ——— окно оценки ———
let ed = null;
function openRate(id) { const x = byId.get(id), r = P().ratings[id] || {}; const n = series.count(id); ed = { x, s: r.s || 0, mid: n && !n.done && !r.s ? n.seen : 0, plus: new Set(r.plus), minus: new Set(r.minus), drop: r.drop || 0, was: !!r.s, old: r, yr: years.known(id) ?? (series.on(id) || (P().watch[id] && !P().watch[id].h) ? years.now : null) }; drawRate(); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
// балл целиком в один тап, десятые рядом для тех, кому семёрки мало
const whole = () => Math.floor(ed.s + .001), tenth = () => Math.round((ed.s - whole()) * 10);
const CAP = ['', 'мимо', 'мимо', 'плохо', 'не зашло', 'слабо', 'так себе', 'нормально', 'зашло', 'очень зашло', 'шедевр'];
function drawRate() {
  const { x } = ed; sheet.innerHTML = `<div class="sh split" data-c="${x.id}">${poster(x, '', true)}<div class="shb"><button class="x" data-act="close">Закрыть</button><h2>${esc(x.t)}</h2>
    <div class="stars" role="group" aria-label="Оценка">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button data-act="score" data-v="${n}" aria-pressed="${whole() === n}">${n}</button>`).join('')}</div>${ed.s && ed.s < 10 ? `<div class="tenths" role="group" aria-label="Точнее, до десятых">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-act="tenth" data-v="${n}" aria-pressed="${tenth() === n}">${whole()},${n}</button>`).join('')}</div>` : ''}<p class="cap">${ed.s ? `<b>${mark(ed.s)}</b> ${CAP[whole()]}` : 'Насколько зашло?'}</p>
    ${ed.s ? (() => { const hi = ed.s >= 7, A = ['Что понравилось', PLUS, ed.plus, 'plus'], B = ['Что не понравилось', MINUS, ed.minus, 'minus'], [f, g] = hi ? [A, B] : [B, A], L = q => `<div class="ws">${aspects(x, q[1], q[2], q[3], ed.open?.has(q[3]))}</div>`;
      return `<h3>${f[0]}</h3>${L(f)}${g[2].size || ed.more ? `<h3>${g[0]}</h3>${L(g)}` : `<button class="txt" data-act="moreasp">${g[0]}?</button>`}${x.film || (hi && !ed.drop) ? '' : `<label class="drop">Бросил на серии <input type="number" id="drop" min="1" max="999" inputmode="numeric" value="${ed.drop || ''}" placeholder="${ed.mid || ''}"></label>`}`; })() : ''}
    ${ed.s ? `<h3>Когда смотрел</h3>${years.ask('yred', x.id, ed.yr)}` : ''}
    <div class="acts">${ed.s ? cta('Сохранить', 'saverate') : ''}${!ed.was && P().skip[x.id]?.why === 'seen' ? `${ed.s ? '' : '<button class="txt" data-act="close">Оставить без оценки</button>'}<button class="txt" data-act="unseen" data-v="${x.id}">На самом деле не смотрел</button>` : ''}${ed.was ? `<button class="txt" data-act="unrate" data-v="${x.id}">Убрать оценку</button>` : ''}</div></div></div>`; tint(sheet);
}
async function saveRate() {
  if (!ed.s) return toast('Сначала поставь балл');
  const { x, old } = ed, pr = old.pred || (old.s ? null : (w => w ? { m: w.m, p: w.p } : (q => ({ m: +q.m.toFixed(2), p: +q.p.toFixed(3) }))(M().predict(x)))(P().watch[x.id]));
  const r = { s: ed.s, at: Date.now() }; if (ed.plus.size) r.plus = [...ed.plus]; if (ed.minus.size) r.minus = [...ed.minus]; if (ed.drop) r.drop = ed.drop; if (pr) r.pred = pr;
  ed.seen = false; const d = await save([{ c: 'ratings', k: x.id, v: r }, { c: 'watch', k: x.id, v: null }, ...(ed.drop || series.count(x.id)?.done ? series.off(x.id) : []), ...years.op(x.id, ed.yr), ...(P().skip[x.id]?.why === 'seen' ? [{ c: 'skip', k: x.id, v: null }] : [])]); sheet.close();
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
  try { const n = await api('/api/net'), e = $('#net'); if (e) e.innerHTML = n.url ? `<div class="qr">${n.qr ? `<img src="/api/qr.png?${Date.now()}" alt="QR-код с адресом сайта">` : ''}<p>Наведи камеру. Телефон должен быть в том же Wi-Fi, а Мак включён.<br><b>${esc(n.url)}</b>${n.num ? `<br>Не открылось? Набери ${esc(n.num)}. Там будет всё, кроме VK Видео.` : ''}</p></div>` : '<p>Мак не в сети. Подключись к Wi-Fi и открой это окно снова.</p>'; } catch { const e = $('#net'); if (e) e.innerHTML = '<p>Сервер не ответил.</p>'; }
}
const top3 = () => { const c = { need: {}, types: new Set(), kor: false, like: null, epMax: 0, minMax: 0, time: '' }; const l = rank(cat, [M()], [P()], c, new Set()), out = []; for (const q of l) { if (out.length > 2 || q.p < l[0].p - .12) break; if (!out.some(o => sameTaste(o.x, q.x) > .9)) out.push(q); } return out.length > 2 ? out : l.slice(0, 3); };
const greet = meet({ sheet, P, M, save, cat: () => cat, byId: () => byId, known: () => known, poster, scene, esc, qt, cta, chip, aspects, meta, tint, toast, say: () => verdict(true), top: top3, pct, done: () => { ui.q = null; ui.delta = ''; if (view() === 'pick') render(); else location.hash = 'pick'; } });

// ——— маршруты и действия ———
const folks = folk1({ sheet, esc, chip, pl, poster, tint, won, ctx: () => ctx(), byId: () => byId, behind: () => behind(), soon: () => ahead.items(), open: () => open, premiere: id => { trail.push(open); open = null; ahead.act.soon(id); $('.hd', sheet)?.insertAdjacentHTML('afterbegin', behind()); } });
const ahead = premieres({ told: () => told, app, sheet, P, M, byId: () => byId, cat: () => cat, esc, qt, cta, chip, poster, scene, frame, gist, tint, tone, toast, save, pl, begun: () => series.tiles(), invite: () => series.invite(), live: () => !!P() && view() === 'soon', remind: b => remind.put($('#mRem'), b) });
const series = viewing({ app, sheet, P, jot, byId: () => byId, cat: () => cat, esc, qt, cta, pl, tile, scene, tint, toast, open: () => open, hunt: q => byName(shelf(), q.trim().toLowerCase().replace(/ё/g, 'е'), { top: 30 }), rate: id => openRate(id), title: id => act.title(id), touch: x => touched(x), crew: () => ui.who.filter(i => S.profiles[i]), mark: id => cloud.mark(id, 'watch'), redraw: () => { if (view() === 'pick') drawCont(); else if (view() === 'soon') ahead.view(); headline(); } });
const feed = reel({ app, P, M, cat: () => cat, byId: () => byId, esc, noYear, gist, two, pct, scene, tint, cta, ls, toast, calm, reels, tube: card.tube, heard: card.heard, act: () => act, save: (...a) => save(...a), no: id => cloud.mark(id, 'no') });
const free = weekend({ app, P, M, cat: () => cat, byId: () => byId, jot: (c, k, v) => jot(ui.me, c, k, v, true), save: (...a) => save(...a), esc, qt, cta, pl, scene, tint, pct, mark, toast, two, dur, shown: () => cur.map(q => q.x.id) });
const years = yearly({ app, sheet, P, byId: () => byId, save: (...a) => save(...a), esc, qt, cta, chip, pl, tile, poster, tint, toast, scene, calm, hunt: q => byName(cat, q.trim().toLowerCase().replace(/ё/g, 'е'), { top: 24 }), render: k => render(k) });
// ——— экран «Избранное» ———
function viewWish() {
  const all = wished(), c = ctx(), K = [['film', 'Фильмы'], ['series', 'Сериалы'], ['anime', 'Аниме'], ['toon', 'Мультфильмы']].filter(k => all.some(x => kind(x) === k[0])), on = K.some(k => k[0] === ui.wl) ? ui.wl : 'all', L = all.filter(x => on === 'all' || kind(x) === on); if (ui.ws) L.sort((a, b) => c.p(b) - c.p(a));
  app.innerHTML = `<section class="page wish"><h1>Избранное</h1>${all.length ? `<div class="ws tabs">${K.length > 1 ? [['all', 'Все'], ...K].map(k => chip(k[1], on === k[0], 'wtab', k[0])).join('') : ''}${L.length > 2 ? `<button class="txt" data-act="wsort">${ui.ws ? 'Сначала новые' : 'Сначала то, что скорее зайдёт'}</button>` : ''}</div><div class="shelf">${L.map(x => won(x, c)).join('')}</div>` : '<p>Здесь пусто. Нажми сердечко на любой обложке, и фильм появится в этом списке.</p><div class="acts"><a class="go" href="#cat">Открыть каталог</a></div>'}</section>`; tint(app);
}
const NAV = [['pick', 'Подбор'], ['cat', 'Каталог'], ['soon', 'Скоро'], ['taste', 'Вкус'], ['rated', 'Оценки']];
const view = () => { const h = location.hash.slice(1); return ['me', 'year', 'list', 'week', 'clips'].includes(h) || NAV.some(n => n[0] === h) ? h : /^u=\w+$/.test(h) ? 'u' : /^sources(=\w+)?$/.test(h) ? 'src' : 'pick'; };
const mates = club({ app, sheet, P, M, byId: () => byId, cat: () => cat, esc, qt, chip, cta, poster, tile, tint, toast, pct, pl, kind, render: k => render(k), own: id => own.some(x => x.id === id), open: id => { trail = []; openTitle(id); }, hello: () => greet.open(),
  dress: async x => { const v = location.hash; if (!x) return; const c = await tone(x); if (location.hash === v && ['me', 'u'].includes(view())) paint(document.body, c); }, // страница в цвет любимого
  duo: (me, id) => { ui.me = me; ui.who = [me, id]; ls.set('me', me); ls.set('who', ui.who); act.reset0(); location.hash = 'pick'; } });
// панель источников: файл скачивается, только когда её открыли или когда источники «только мне» смотрит сам администратор
let board = null; const desk = () => board ??= import('./panel.js').then(({ panel }) => { const p = panel({ app, cloud, esc, chip, cta, tile, scene, tint, toast, pl, byId: () => byId, shelf, api, WEB, meta, kindName, isExtra: id => extra.some(x => x.id === id), isOwn: id => own.some(x => x.id === id), grown: async (x, id) => { const L = [x || []].flat(), gone = new Set([id || [], L.map(q => q.id)].flat()); grow([...extra.filter(q => !gone.has(q.id)), ...L]); } }); Object.assign(act, p.act); return p; }).catch(e => { board = null; throw e; });
const boss = () => also(cloud.my.admin === 'yes' ? mine : null), mine = id => desk().then(p => p.mine(id));
const sources0 = async () => { const h = location.hash; if (!board) app.innerHTML = '<section class="page club"><div class="who"><h1>Источники</h1><p>Открываю…</p></div></section>'; try { await tail.need(); const p = await desk(); if (location.hash === h) await p.view(h.slice(9)); } catch (e) { console.warn(e); app.innerHTML = '<section class="page club"><div class="who"><h1>Не открылось</h1><p>Проверь интернет и обнови страницу.</p></div></section>'; } };
const door = () => { const m = /^#f=([\w-]+)$/.exec(location.hash); if (m) { cloud.invited(m[1]); history.replaceState(null, '', '#me'); } return !!m; }; // пришли по приглашению
cloud.connect({ prof: id => S.profiles[id], me: () => S.profiles[ui.me], has: id => byId.has(id), custom: () => Object.fromEntries(own.map(x => [x.id, x])),
  use: id => { if (ui.me !== id) { ui.me = id; ui.who = [id]; ls.set('me', id); ls.set('who', ui.who); } }, create: async name => { const r = await api('/api/profile', { name }); setState(await api('/api/state')); return r.pid; },
  apply: async (pid, ops) => { // правки с других устройств
    const add = ops.filter(o => o.c === 'custom' && o.v), set = ops.filter(o => o.c !== 'custom'); for (const o of add) await api('/api/custom', o.v); if (add.length) { S.customRev = undefined; await loadCatalog(); }
    for (let i = 0, part = [], size = 0; i <= set.length; i++) { const n = i < set.length ? JSON.stringify(set[i]).length * 2 : 0; if (part.length && (i === set.length || size + n > 5e4)) { await api('/api/set', { pid, ops: part }); part = []; size = 0; } if (i < set.length) { part.push(set[i]); size += n; } }
    const s = await api('/api/state'); setState(s); if (quiet()) render(true); },
  changed: () => { boss(); if (view() === 'src') sources0(); for (const k of models.keys()) if (k.startsWith('u:')) models.delete(k); const was = ui.who.join(); crew(); face(); if (ui.who.join() !== was) { ls.set('who', ui.who); if (['pick', 'cat'].includes(view()) && quiet()) render(true); } if (['me', 'u'].includes(view()) && !sheet.open && (cloud.my.state !== 'out' || !app.contains(document.activeElement) || !document.activeElement.matches('input'))) render(true); } });
const quiet = () => !sheet.open && !document.activeElement?.matches('input');
const face = () => { const n = mates.badge(), e = $('#me'); e.innerHTML = `<span${P() ? ` data-s="Я"` : ''}>${esc(P()?.name || (cloud.ON ? 'Войти' : ''))}</span>${n ? `<i aria-label="Новых советов: ${n}">${n}</i>` : ''}`; e.toggleAttribute('data-on', view() === 'me' || view() === 'u'); };
function headline() { const v = view(), w = waiting().length, n = ui.me ? wished().length : 0; $('#nav').innerHTML = NAV.map(n => `<a href="#${n[0]}" ${n[0] === v || (n[0] === 'rated' && v === 'year') ? 'aria-current="page"' : ''}>${n[1]}${n[0] === 'rated' && w ? `<sup aria-label="ждут оценки: ${w}">${w}</sup>` : ''}</a>`).join('') + (ui.me ? `<a href="#list" class="hn" ${v === 'list' ? 'aria-current="page"' : ''} aria-label="Избранное${n ? ': ' + n : ''}" title="Избранное">${HEART}${n ? `<sup>${n}</sup>` : ''}</a>` : ''); }
function render(keep) {
  const y = scrollY, v = view(); headline();
  face(); document.body.dataset.v = v; if (v !== 'pick') ['f', 'i', 'p'].forEach(k => document.body.style.removeProperty('--' + k));
  if (v === 'me') { mates.view(); return keep ? scrollTo(0, y) : scrollTo(0, 0); }
  if (v === 'src') { sources0(); return keep ? undefined : scrollTo(0, 0); }
  if (!ui.me) { app.innerHTML = `<section class="page hi"><h1>Кто смотрит?</h1><p>Назовись и ответь на несколько вопросов. Это пара минут, зато дальше советы будут под тебя.</p><form class="newp" data-form="newp"><input name="name" maxlength="24" placeholder="Твоё имя" aria-label="Имя" required><button class="go">Начать</button></form>${cloud.ON ? '<p>Уже есть кабинет? <button class="txt" data-act="cab">Войти</button></p>' : ''}</section>`; return; }
  ({ pick: viewPick, cat: viewCat, soon: () => ahead.view(), taste: viewTaste, rated: viewRated, list: viewWish, clips: () => feed.view(keep), week: () => free.view(), year: () => years.view(), u: () => mates.friend(location.hash.slice(3)) })[v](); if (keep) scrollTo(0, y); else scrollTo(0, 0);
}
const tog = (set, v) => set.has(v) ? set.delete(v) : set.add(v);
const act = {
  // выпадающие фильтры: p — «Подбор», c — «Каталог»
  ff: v => { const [b, k] = v.split('|'); BOX[b].show(k); }, fo: v => { const [b, k, ...r] = v.split('|'); BOX[b].pick(k, r.join('|')); }, ffx: v => { const [b, k] = v.split('|'); BOX[b].clear(k); }, ffm: v => BOX[v].more(), pfx: v => { const [k, ...r] = v.split('|'); pickBox.off(k, r.join('|')); ui.hidden.clear(); drawFilters(); drawResults(); },
  hp: v => { const p = people.byI(+v), r = people.role(p) === 'в ролях' ? 'cast' : 'dir'; hinted(on => { on[r] = { [people.key(p)]: 1 }; }); }, hg: v => hinted(on => { (on.genre ??= {})[v] = 1; }), hm: v => { ui.moods.add(v); hinted(() => {}); }, ht: v => { hush2(); act.title(v); },
  who: v => { const i = ui.who.indexOf(v); if (i < 0) ui.who.push(v); else if (ui.who.length > 1) ui.who.splice(i, 1); else return toast('Кто-то же должен смотреть'); if (!ui.who.some(k => S.profiles[k])) { ui.who.push(v); return toast('Без тебя подбирать не для кого'); } if (!ui.who.includes(ui.me)) { ui.me = ui.who.find(k => S.profiles[k]); ls.set('me', ui.me); face(); } ui.who.sort((a, b) => (b === ui.me) - (a === ui.me)); ls.set('who', ui.who); ui.hidden.clear(); drawFilters(); drawResults(); },
  me: v => { ui.me = v; ui.who = [v]; ls.set('me', v); ls.set('who', ui.who); ui.q = null; ui.delta = ''; if (sheet.open) sheet.close(); render(); },
  solo: () => { ui.who = [ui.me]; ls.set('who', ui.who); ui.hidden.clear(); drawFilters(); drawResults(); }, reset0: () => { ui.moods.clear(); ui.on = {}; ui.text = ''; ui.hidden.clear(); },
  more: () => { cur.forEach(r => ui.hidden.add(r.x.id)); drawResults(true); }, reset: () => { ui.moods.clear(); ui.on = {}; ui.text = ''; ui.hidden.clear(); $('#q').value = ''; drawFilters(); drawResults(); },
  watch: async v => { for (const w of ui.who.filter(i => S.profiles[i])) { const q = M(w).predict(byId.get(v)); await save([{ c: 'watch', k: v, v: { at: Date.now(), p: +q.p.toFixed(3), m: +q.m.toFixed(2) } }], w); } cloud.mark(v, 'watch'); if (sheet.open) sheet.close(); toast('Приятного! Потом отметь в «Оценках», как оно.'); render(true); },
  heart: async v => { const on = !P().watch[v], x = byId.get(v); for (const w of ui.who.filter(i => S.profiles[i])) { const q = on && M(w).predict(x); if (on ? !S.profiles[w].watch[v] : S.profiles[w].watch[v]) await save([{ c: 'watch', k: v, v: on ? { at: Date.now(), p: +q.p.toFixed(3), m: +q.m.toFixed(2), h: 1 } : null }], w); }
    if (on) cloud.mark(v, 'watch'); document.querySelectorAll('[data-act="heart"]').forEach(b => { if (b.dataset.v !== v) return; b.setAttribute('aria-pressed', on); const t = b.querySelector('span'); if (t) t.textContent = on ? 'В избранном' : 'В избранное'; if (on && !calm) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } }); if (view() === 'week') free.draw(); headline(); toast(on ? `${qt2(x.t)} в избранном` : 'Убрал из избранного'); },
  wtab: v => { ui.wl = v; viewWish(); }, wsort: () => { ui.ws = !ui.ws; viewWish(); }, yred: v => { const k = +v.split('|')[1]; ed.yr = ed.yr === k ? null : k; sheet.querySelectorAll('[data-act="yred"]').forEach(b => b.setAttribute('aria-pressed', ed.yr === +b.dataset.v.split('|')[1])); },
  unwatch: async v => { await save([{ c: 'watch', k: v, v: null }]); render(true); },
  tab3: v => { at = +v; drawShow(); }, words: (v, b) => { ui.words = !ui.words; pickBox.shut(); $('#words').classList.toggle('on', ui.words); b.setAttribute('aria-expanded', ui.words); drawFilters(); picking(); lockup(); },
  fold: (v, b) => { const e = document.getElementById(v), on = e.hidden; app.querySelectorAll('.fold').forEach(q => { if (q !== e && q.parentElement === e.parentElement) q.hidden = true; }); e.hidden = !on; document.querySelectorAll('[data-act="fold"]').forEach(q => { const t = document.getElementById(q.dataset.v); if (t) q.setAttribute('aria-expanded', !t.hidden); }); lockup(); if (on) e.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); },
  skip: async v => { const [id, w] = v.split('|'), ops = w === 'dub' ? [{ c: 'nodub', k: id, v: 1 }] : [{ c: 'skip', k: id, v: { why: w === 'no' ? 'no' : 'later', r: w, at: Date.now() } }]; const d = await save(ops); if (w === 'no') cloud.mark(id, 'no'); if (w === 'long' && !ui.on.len) ui.on.len = { m130: 1, s13: 1 }; toast(d ? 'Учёл. Сдвинулось: ' + d : w === 'dub' ? 'Больше не покажу' : w === 'long' ? 'Показываю покороче' : 'Убрал'); if (sheet.open) sheet.close(); if (view() === 'pick') { drawFilters(); drawResults(); } else render(true); },
  srcof: v => { location.hash = 'sources=' + v; }, title: async v => { if (!any(v) && !(await tail.need())) return toast('База ещё грузится. Попробуй через минуту'); if (!any(v)) return toast('Этого тайтла в базе больше нет'); step2(v); openTitle(v); }, back: () => { const v = trail.pop(); v[0] === '@' ? openPerson(+v.slice(1)) : openTitle(v); },
  person: v => { step2('@' + v); openPerson(+v); }, castp: async v => { const [name, id] = v.split('|'), was = open; await people.load(); if (open !== was) return; const p = people.at(name, id); p ? act.person(p.i) : toast('Других работ этого человека в базе нет'); },
  hintq: v => { hush2(); ui.text = $('#q').value = v; ui.hidden.clear(); drawResults(true); }, whoq: v => { ui.text = $('#q').value = people.byI(+v).name; ui.hidden.clear(); drawResults(); }, catq: v => { ui.cat.q = $('#cq').value = people.byI(+v).name; drawCat(); }, again: v => { $('#mTop').innerHTML = card.waiting; fill(byId.get(v)); },
  watchit: async v => { const b = $('#mPlay'); let L; try { [L] = await Promise.all([sources(v), cinema()]); } catch {} if (open !== v || !b?.isConnected) return;
    if (!L?.length) b.innerHTML = `<section class="blk"><p>${L ? 'Источников пока нет.' : 'Плеер не загрузился. Проверь интернет.'}</p>${L ? '' : cta('Попробовать ещё раз', 'watchit', v)}</section>`; else { $('#mGo').innerHTML = ''; film.open(b, byId.get(v), L, playable(v, L)?.ep); } b.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); },
  contmove: v => { const e = $('.cts'), w = e.firstElementChild.offsetWidth + 6; e.scrollBy({ left: v * Math.max(1, Math.floor(e.clientWidth / w)) * w, behavior: calm ? 'auto' : 'smooth' }); },
  film: v => film?.act(v), resume: v => { act.title(v); act.watchit(v); },
  trail: v => { film?.pause(); hush(); const h = $('#hero'), f = card.tube(v); f.dataset.v = v; h.querySelector('.hd').after(f); h.classList.add('on'); sheet.scrollTop = 0; f.focus({ preventScroll: true }); },
  play: v => { const b = $('.tvb', sheet); film?.pause(); unroll(); b._was ??= b.innerHTML; b.hidden = false; b.innerHTML = card.player(v); b.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); },
  rem: (v, b) => remind.show(v, b), but: v => { const x = byId.get(open); buts = buts.includes(v) ? buts.filter(k => k !== v) : [...buts, v]; drawBut(x); drawLikes(buts.length ? nearly(x, buts, cat, butEnv(x)) : likes); $(`#mBut [data-v="${v}"]`)?.focus({ preventScroll: true }); },
  open: (v, b) => { const e = document.getElementById(v); e.hidden = !e.hidden; b.setAttribute('aria-expanded', !e.hidden); }, allcast: (v, b) => { b.previousElementSibling.querySelectorAll('[hidden]').forEach(e => e.hidden = false); b.remove(); }, rail: (v, b) => whys.turn(+v, b, calm),
  shot: (v, b) => { const on = b.classList.toggle('on'); if (on) b.firstElementChild.src = v; b.scrollIntoView({ block: 'nearest', inline: 'start', behavior: calm ? 'auto' : 'smooth' }); },
  seen: async v => { await save([{ c: 'skip', k: v, v: { why: 'seen', r: 'seen', at: Date.now() } }, { c: 'watch', k: v, v: null }, ...series.off(v)]); openRate(v); ed.seen = true; }, unseen: async v => { ed = null; await save([{ c: 'skip', k: v, v: null }, ...years.op(v, null)]); sheet.close(); toast('Вернул: ты это не смотрел'); render(true); },
  ban: async (v, b) => { const on = b.getAttribute('aria-pressed') !== 'true'; await save([{ c: 'meta', k: v, v: on ? 1 : null }]); b.setAttribute('aria-pressed', on); toast(on ? 'Больше не предлагаю' : 'Снова предлагаю'); },
  cfil: () => { ui.cfil = !ui.cfil; catBox.shut(); drawCat(true); }, csort: () => { ui.cfil = true; drawCat(true); catBox.show('sort'); }, cfx: v => { const [k, ...r] = v.split('|'); catBox.off(k, r.join('|')); drawCat(true); },
  raw: v => { ui.raw = !!v; ls.set('raw', ui.raw); ui.hidden.clear(); view() === 'cat' ? drawCat(true) : drawResults(true); }, creset: () => { const type = ui.cat.on.type; ui.cat = CAT0(); if (type) ui.cat.on.type = type; ui.cfil = false; viewCat(); scrollTo(0, 0); },
  shelf: v => { const r = shelves.L[+v]; if (r.on.type) ui.cat.on.type = r.on.type; else { Object.assign(ui.cat.on, structuredClone(r.on)); ui.cat.list = true; } drawCat(true); scrollTo(0, 0); }, slide: v => { const [k, d] = v.split('|'), e = app.querySelector(`[data-row="${k}"] .pls`), w = e.firstElementChild.offsetWidth + 10; e.scrollBy({ left: d * Math.max(1, Math.floor(e.clientWidth / w)) * w, behavior: calm ? 'auto' : 'smooth' }); },
  sec: v => { if (v) ui.cat.on.type = { [v]: 1 }; else delete ui.cat.on.type; const ok = useful(cat, v, ctx()); for (const [g, o] of Object.entries(ui.cat.on)) if (!['type', 'mine', 'cast', 'dir'].includes(g)) for (const k of Object.keys(o)) if (!ok.has(g + '|' + k)) delete o[k]; if (v === 'anime') delete ui.cat.on.cast; drawCat(true); $(`[data-act="sec"][data-v="${v}"]`)?.focus({ preventScroll: true }); },
  lucky: () => act.title(found[Math.floor(Math.random() * Math.min(found.length, 200))].id),
  rate: v => openRate(v), close: () => sheet.close(), score: v => { ed.s = +v; const y = sheet.scrollTop; drawRate(); sheet.scrollTop = y; $(`.stars [data-v="${v}"]`).focus(); }, tenth: v => { const y = sheet.scrollTop; ed.s = tenth() === +v ? whole() : +(whole() + v / 10).toFixed(1); drawRate(); sheet.scrollTop = y; $(`.tenths [data-v="${v}"]`).focus(); },
  plus: (v, b) => { tog(ed.plus, v); b.setAttribute('aria-pressed', ed.plus.has(v)); }, minus: (v, b) => { tog(ed.minus, v); b.setAttribute('aria-pressed', ed.minus.has(v)); }, word: (v, b) => { tog(ed.words, v); b.setAttribute('aria-pressed', ed.words.has(v)); },
  saverate: () => saveRate(), unrate: async v => { await save([{ c: 'ratings', k: v, v: null }, ...years.op(v, null)]); sheet.close(); toast('Оценку убрал'); render(true); },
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
  people: openPeople, newp: openPeople, grid: () => greet.open('seen'), ...greet.act, ...mates.act, ...ahead.act, ...years.act, ...folks.act, ...series.act, ...free.act, ...feed.act
};
// «Закрыть», Esc или щелчок мимо — всё отмеченное в знакомстве сохраняется в любом случае
sheet.addEventListener('close', async () => { if (sheet.open) return; if (greet.on()) return greet.end(); const was = film?.id() || series.left(); film?.stop(); if (was && view() === 'pick') { drawCont(); if (cur.some(q => watching(P(), q.x.id))) drawResults(); } if (was && view() === 'soon') ahead.view(); if (view() === 'clips') feed.back(open || ed?.x?.id); open = null; trail = []; sheet.querySelectorAll('iframe').forEach(f => f.remove()); if (ed?.seen) { ed = null; toast('Отметил, что смотрел. Больше не предложу.'); return render(true); } });
document.addEventListener('click', e => { if (e.target === sheet) return sheet.close(); const b = e.target.closest('[data-act]'); if (b && act[b.dataset.act]) { if (b.closest('form')) e.preventDefault(); act[b.dataset.act](b.dataset.v, b); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target.dataset.form; if (series.form(f, e) || await mates.form(f, e) || view() === 'src' && await (await desk()).form(f, e)) return;
  hush2(); if (f === 'cat') { $('#cq').blur(); drawCat(); } else if (f === 'ask') { ui.text = $('#q').value; ui.hidden.clear(); $('#q').blur(); drawResults(true); } else if (f === 'find') act.far('', $('[data-act="far"]') || {});
  else if (f === 'newp') { const name = new FormData(e.target).get('name').trim(); if (!name) return; try { const r = await api('/api/profile', { name }); setState(await api('/api/state')); ui.q = null; act.me(r.pid); greet.open(); } catch { toast('Не создалось: сервер не отвечает'); } }
});
// список людей большой, поэтому грузим его, когда человек собрался искать
const wake = async () => { if (people.ready() || !(await people.load())) return; if (view() === 'pick' && ui.text.trim().length > 2) drawResults(); else if (view() === 'cat' && ui.cat.q.trim().length > 2) drawCat(); else if (view() === 'rated' && ui.find?.trim().length > 2) drawFound(); };
document.addEventListener('focusin', e => { if (['q', 'cq', 'f'].includes(e.target.id)) wake().then(() => { if (document.activeElement === e.target) hint(e.target); }); });
// подсказки под строкой поиска: названия, люди, жанры. В каталоге названия и так видны ниже
const BOX = { p: pickBox, c: catBox };
function hint(i) {
  const e = i?.form?.querySelector('.hint'); if (!e) return; const t = i.value.trim(), top = i.id === 'q', low = t.toLowerCase().replace(/ё/g, 'е'), one = (a, v, n, s) => `<button class="fo" type="button" data-act="${a}" data-v="${esc(v)}"><span>${esc(n)}</span><small>${esc(s)}</small></button>`, who = l => l.map(p => one('hp', p.i, p.name, people.role(p))).join('');
  const st = n => n.toLowerCase().replace(/ё/g, 'е').startsWith(low), h = t.length > 1 ? (top ? byName(shelf(), t, { soft: false, top: 4 }).map(x => one('ht', x.id, noYear(x.t), [kindName(x), x.y].filter(Boolean).join(', '))).join('') : '') + who(people.like(t, '', 4, true)) + (t.length > 2 ? GROUPS.find(g => g.id === 'genre').o.filter(o => st(o[0])).map(o => one('hg', o[0], o[1], 'жанр')).join('') + (top ? MOODS.filter(m => st(m[0])).map(m => one('hm', m[0], m[0], 'настроение')).join('') : '') : '')
    : t ? '' : (top ? one('hintq', 'мальчик видит мёртвых', 'мальчик видит мёртвых', 'забыл название') : '') + who([...liked('dir').slice(0, 3), ...liked('cast').slice(0, 4)]); e.innerHTML = h && !t && !top ? `<h4>Из того, что тебе зашло</h4>${h}` : h && !t ? h.replace('</button>', '</button><h4>Из того, что тебе зашло</h4>') : h; e.hidden = !h;
}
const hush2 = () => document.querySelectorAll('.hint').forEach(e => { e.hidden = true; });
function hinted(set) { hush2(); const c = view() === 'cat'; set(c ? ui.cat.on : ui.on); if (c) { ui.cat.q = $('#cq').value = ''; drawCat(true); } else { ui.text = $('#q').value = ''; ui.hidden.clear(); drawFilters(); drawResults(); } document.activeElement?.blur?.(); }
document.addEventListener('pointerdown', e => { if (!e.target.closest('.ask')) hush2(); });
let deb; document.addEventListener('input', e => {
  if (['q', 'cq', 'f'].includes(e.target.id)) { wake(); hint(e.target); }
  if (e.target.id === 'cq') { ui.cat.q = e.target.value; clearTimeout(deb); deb = setTimeout(() => drawCat(), 160); return; }
  if (e.target.id === 'q') { ui.text = e.target.value; clearTimeout(deb); deb = setTimeout(() => { ui.hidden.clear(); drawResults(); }, 350); } else if (e.target.id === 'f') { ui.find = e.target.value; drawFound(); } else if (e.target.id === 'drop') ed.drop = +e.target.value || 0;
  else if (e.target.dataset.knob) e.target.style.setProperty('--v', (+e.target.value + 2) / 4);
});
document.addEventListener('keydown', e => { const f = e.target.closest?.('.ask'), d = f?.querySelector('.hint'); if (!d || d.hidden) return; if (e.key === 'Escape') { e.stopPropagation(); return hush2(); } if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const L = [...d.querySelectorAll('.fo')], i = L.indexOf(document.activeElement); e.preventDefault(); (L[i + (e.key === 'ArrowDown' ? 1 : -1)] || f.querySelector('input')).focus(); });
document.addEventListener('change', async e => { if (e.target.id === 'rest' && e.target.files[0]) { try { const { restore } = await import('./net.js'); restore(await e.target.files[0].text()); await loadCatalog(); setState(await api('/api/state')); sheet.close(); render(); toast('Вкус загружен'); } catch { toast('Это не копия вкуса'); } return; }  if (e.target.dataset.knob) { const d = await save([{ c: 'traits', k: e.target.dataset.knob, v: +e.target.value }]); drawKnobs(); drawAcc(); if (d) toast('Подбор пересчитан'); } });
addEventListener('hashchange', () => { if (sheet.open) sheet.close(); if (board && view() !== 'src') board.then(p => p.leave()); if (door()) cloud.wake(); render(); if (['me', 'u'].includes(view())) mates.seen(); });
// телефон и Мак видят правки друг друга
let opening = true; // пока сайт открывается, сверяться не с чем: иначе база качается второй раз
async function sync() { if (opening || document.hidden || sheet.open || view() === 'src' || document.activeElement?.matches('input')) return; try { const s = await api('/api/state'); if (s.rev !== S.rev || s.customRev !== S.customRev) { if (s.customRev !== S.customRev) await loadCatalog(); setState(s); render(true); cloud.touch(); } } catch {} cloud.pulse(); }
setInterval(sync, 12000); document.addEventListener('visibilitychange', sync); document.addEventListener('visibilitychange', () => { if (!document.hidden && !opening && P()) series.freshen(); });
fresh({ calm: () => !sheet.open && !film?.id() && view() !== 'src' && !document.activeElement?.matches('input, textarea') && !pickBox.count() && !(ui.cat && catBox.count()) });

try { const [, s] = await Promise.all([loadCatalog(), api('/api/state')]); setState(s); if (strays()) await tail.need(); rescue(S.profiles, keep); door() || cloud.recall(); await breath(); if (P()) M(); await breath(); await heat(); render(); sameSpot(); cloud.wake(); api('/api/play/titles').then(L => { if (!L.length) return; const more = grow(L); if (!quiet()) return; if (more && view() !== 'src') render(true); else if (view() === 'pick') drawCont(); }).catch(() => {}); setTimeout(series.freshen, 1500); if (!navigator.connection?.saveData) told.then(backfill); }
catch (e) { app.innerHTML = `<section class="page"><h1>Не открылось</h1><p>${esc(e.message)}. ${WEB ? 'Проверь интернет и обнови страницу.' : 'Запусти «Открыть сайт.command» ещё раз.'}</p></section>`; console.error(e); }
opening = false;
