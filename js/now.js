// «Сейчас смотрю»: на какой серии остановился, сколько осталось, когда новая. Отметка лежит в профиле: meta['e:номер'] = { s, e, at } — последняя досмотренная серия; e = 0 — сезон только начинаю, off — больше не смотрю. На вкус она не влияет.
// Списки серий страница берёт сама, сериалы в TVmaze, аниме в Shikimori, и помнит на устройстве. Названий серий не показываем: в них бывают спойлеры.
import { watching } from './engine.js';
import { unkey, resume, left as rest, epName } from './play/time.js';
import { when, ARROW } from './soon.js';

// ——— расчёты: ни страницы, ни сети, их проверяет tools/test-now.mjs ———
// Список серий: { at, live, L: [[сезон, серия, когда]] }. Когда: 0 — давно вышла, миллисекунды — дата, null — ещё не вышла и даты нет
const byNum = (a, b) => a[0] - b[0] || a[1] - b[1], later = (a, q) => a[0] > q.s || (a[0] === q.s && a[1] > q.e), aired = (a, t) => a[2] !== null && a[2] <= t;
export function fromTv(j, t = Date.now()) {
  const over = j?.status === 'Ended', M = new Map(); for (const a of j?._embedded?.episodes || []) if (a.season > 0 && a.number > 0) { const d = a.airstamp ? Date.parse(a.airstamp) : over ? 0 : null; M.set(a.season + ':' + a.number, [a.season, a.number, d && d <= t ? 0 : d]); }
  return { live: !over, L: [...M.values()].sort(byNum) };
}
// У аниме каждый сезон на Shikimori отдельно, а у нас на всю историю часто одна карточка. Идём по продолжениям от неё, сквозь фильмы и OVA, пока не встретим сезон со своей карточкой (card)
const PART = /(?:часть|part|cour)\s*(?:[2-9]|ii+)(?![\wа-я])/i, size = a => Math.max(a.episodes || 0, a.episodesAired || 0);
export function chain(me, links, list, card) {
  const N = new Map(list.map(a => [String(a.id), a])), next = new Map(), put = (a, b) => next.set(String(a), (next.get(String(a)) || new Set()).add(String(b))); me = String(me); if (!N.has(me)) return [];
  for (const l of links || []) if (l.relation === 'sequel') put(l.source_id, l.target_id); else if (l.relation === 'prequel') put(l.target_id, l.source_id);
  const show = a => ['tv', 'ona', 'tv_special'].includes(a.kind) && (a.duration || 24) > 9 && (a.kind !== 'tv_special' || size(a) > 1), seen = new Set([me]), go = [me], out = [];
  while (go.length) for (const b of next.get(go.shift()) || []) { const a = N.get(b); if (seen.has(b) || !a) continue; seen.add(b); const own = card('a' + b); if (own && a.kind === 'tv') continue; go.push(b); if (!own && show(a)) out.push(a); }
  const day = a => Date.parse(a.airedOn?.date || '') || Infinity, L = [N.get(me), ...out.sort((a, b) => day(a) - day(b))]; let s = 0, n = 0;
  return L.map((a, i) => { const was = L[i - 1], gap = i ? (day(a) - day(was)) / 6048e5 - size(was) : 0; // перерыв в неделях. Без перерыва или «часть 2» — тот же сезон, нумерация продолжается
    if (!i || !((a.kind === 'tv_special' && size(a) < 4) || (size(was) < 13 && gap < 3) || PART.test(a.russian + ' ' + a.name))) { s++; n = 0; } const from = n; n += size(a); return { s, from, to: n, a }; });
}
export function fromShiki(parts, t = Date.now()) {
  const L = []; let live = false; for (const { s, from, to, a } of parts) { const over = a.status === 'released', out = over ? to - from : a.status === 'anons' ? 0 : a.episodesAired || 0, d = !over && a.nextEpisodeAt ? Date.parse(a.nextEpisodeAt) : null; live ||= !over; for (let e = 1; e <= to - from; e++) L.push([s, from + e, e <= out || (e === out + 1 && d && d <= t) ? 0 : e === out + 1 ? d : null]); if (!over && d && to - from <= out) L.push([s, to + 1, d > t ? d : 0]); }
  return { live, L: L.sort(byNum) };
}
// Где остановился: отметка руками или плеер, что новее. mid — серия, которую плеер не доиграл
export function spot(p, id) {
  const m = p?.meta?.['e:' + id], off = Math.max(m?.at || 0, p?.ratings?.[id]?.at || 0, p?.skip?.[id]?.why === 'seen' ? p.skip[id].at || 0 : 0); let q = p && watching(p, id) ? { s: m.s, e: m.e, at: m.at } : null, top = off;
  for (const [k, v] of Object.entries(p?.play || {})) { const u = unkey(k); if (u.id !== id || !u.ep || !(v.at > top)) continue; top = v.at; q = v.ok ? { ...u.ep, at: v.at } : { s: u.ep.s, e: u.ep.e - 1, at: v.at, mid: { id, ep: u.ep, ...v } }; }
  return q;
}
// Что дальше: left — сколько вышло и не посмотрено, soon — ближайшая с датой, done — история закончена и досмотрена
export function plan(g, q, t = Date.now()) {
  const L = g?.L || [], R = L.filter(a => later(a, q)), now = R.filter(a => aired(a, t)); return { all: L.length, seen: L.length - R.length, left: now.length, next: now[0] || null, soon: R.filter(a => a[2] > t).sort((a, b) => a[2] - b[2])[0] || null, live: !!g?.live, done: L.length > 0 && !R.length && !g.live };
}
export const seasons = L => [...new Set((L || []).map(a => a[0]))];
// До какого места можно пересказывать: последняя остановка, которую человек уже прошёл. to — где она кончается, если это не конец её сезона: [карточка, сезон, серия]
export function safe(stops, x, g, q, { seen = () => false, before = () => false } = {}) {
  const end = (s, e) => { const z = e ? [s, e] : (g?.L || []).filter(a => a[0] === s).at(-1); return !!z && !later(z, q); }; let r = -1;
  stops.forEach((s, i) => { const [id, n, e] = s.to || [s.id, s.s || 1]; if (id === x.id ? end(n, e) : before(id) || (!s.s && seen(id))) r = i; }); return r;
}
// Списку пора обновиться: у идущих раз в 6 часов, у законченных раз в месяц
export const stale = (g, t = Date.now()) => !g || t - g.at > (g.live ? 216e5 : 2592e6);

// ——— откуда списки ———
const ask = async (u, query) => { const r = await fetch(u, { signal: AbortSignal.timeout(12000), ...(query ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }) } : {}) }); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const SHOW = /^(TV Сериал|ONA|TV Спецвыпуск|OVA|Фильм)$/;
export async function fetchList(x, card) {
  if (/^a\d+$/.test(x.id)) {
    const me = x.id.slice(1), f = await ask(`https://shikimori.io/api/animes/${me}/franchise`).catch(() => null), ids = [me, ...(f?.nodes || []).filter(n => SHOW.test(n.kind) && String(n.id) !== me).sort((a, b) => (b.kind === 'TV Сериал') - (a.kind === 'TV Сериал')).map(n => n.id)].slice(0, 50);
    const d = await ask('https://shikimori.io/api/graphql', `{animes(ids:"${ids.join()}",limit:50){id name russian kind status episodes episodesAired airedOn{date} nextEpisodeAt duration}}`); return fromShiki(chain(me, f?.links, d?.data?.animes || [], card));
  }
  const n = /^s\d+$/.test(x.id) ? x.id.slice(1) : x.tt ? (await ask('https://api.tvmaze.com/lookup/shows?imdb=tt' + String(x.tt).padStart(7, '0')))?.id : 0, j = n && await ask(`https://api.tvmaze.com/shows/${n}?embed=episodes`); return j ? fromTv(j) : { live: false, L: [] };
}

// ——— полка, блок в карточке и окно «Что смотришь?» ———
const MEM = 'zaidet-eps', TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.500l5.500 5.500L20.500 6.500" fill="none" stroke="currentColor" stroke-width="3"/></svg>', SOON = 10 * 864e5;
export function now({ app, sheet, P, jot, byId, cat, esc, qt, cta, pl, tile, scene, tint, toast, open, hunt, rate, title, touch, crew, mark, redraw }) {
  const $ = s => document.querySelector(s); let mem = {}, picking = '', sea = 0, busy = null, moved = false, q0 = ''; try { mem = JSON.parse(localStorage.getItem(MEM)) || {}; } catch {}
  const store = () => { const on = new Set(ids(P())); try { localStorage.setItem(MEM, JSON.stringify(Object.fromEntries(Object.entries(mem).filter(([k]) => on.has(k))))); } catch {} };
  const ids = p => [...new Set([...Object.keys(p?.meta || {}).filter(k => k.startsWith('e:')).map(k => k.slice(2)), ...Object.keys(p?.play || {}).filter(k => k.includes(':')).map(k => unkey(k).id)])].filter(i => byId().has(i) && !byId().get(i).film);
  const card = id => { const y = byId().get(id); return !!y && !y.film; }, cap = t => t[0].toUpperCase() + t.slice(1);
  // списка нет: у одного сезона хватает числа серий из базы
  const list = x => mem[x.id]?.L.length ? mem[x.id] : mem[x.id] && x.all && !(x.seasons > 1) ? { at: 0, live: false, L: Array.from({ length: x.all }, (_, i) => [1, i + 1, 0]) } : mem[x.id];
  async function load(x, hurry) { if (!stale(mem[x.id])) return mem[x.id]; try { const g = await fetchList(x, card), old = mem[x.id]; mem[x.id] = { at: Date.now(), ...(g.L.length || !old?.L.length ? g : old) }; store(); } catch (e) { if (hurry && !mem[x.id]) mem[x.id] = { at: Date.now() - 2592e6, live: true, L: [], lost: 1 }; } return mem[x.id]; } // не ответили — остаётся прошлый список, спросим в следующий раз
  const freshen = () => busy ??= (async () => { const was = JSON.stringify(mem), on = ids(P()).filter(i => spot(P(), i)); for (const i of on) if (stale(mem[i])) { await load(byId().get(i)); await new Promise(r => setTimeout(r, 400)); } if (JSON.stringify(mem) !== was) redraw(); })().finally(() => { busy = null; });
  const solo = x => seasons(list(x)?.L).length < 2, ep = (x, s, e) => solo(x) && s === 1 ? `${e}-я серия` : `${s} сезон, ${e}-я серия`, far = x => plan(list(x), spot(P(), x.id));
  const date = ms => { const d = new Date(ms), D = new Date(ms - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), t = when({ d: D, dp: 11 }).toLowerCase(); return t === 'сегодня' ? `сегодня в ${d.toTimeString().slice(0, 5)}` : t; };
  const hours = m => m < 50 ? `около ${Math.round(m / 5) * 5 || 5} минут` : `около ${pl(Math.max(1, Math.round(m / 60)), 'часа', 'часов', 'часов')}`;

  // начатое: сначала то, где есть что включить, свежее первым. Ждать больше десяти дней — это уже «Скоро»
  function items() {
    const p = P(), R = [], on = new Set(); if (!p) return R; for (const id of ids(p)) { const x = byId().get(id), q = spot(p, id); on.add(id); if (!q) continue; const g = list(x), n = plan(g, q); if (n.done || (g?.L.length && !n.next && !q.mid && !(n.soon?.[2] - Date.now() < SOON))) continue; R.push({ x, q, n, g }); }
    for (const r of resume(p, id => byId().has(id) && !on.has(id))) R.push({ x: byId().get(r.id), q: { at: r.at, mid: r }, n: {} }); const go = a => !!(a.q.mid || a.n.next || !a.g); return R.sort((a, b) => go(b) - go(a) || b.q.at - a.q.at).slice(0, 12);
  }
  const say = ({ x, q, n, g }) => { const m = q.mid; if (m) { const l = m.t > 15 ? rest(m) : ''; return [m.ep ? ep(x, m.ep.s, m.ep.e) : cap(l || 'с начала'), m.ep ? l : '']; } if (n.next) return [ep(x, n.next[0], n.next[1]), n.left === 1 ? n.live ? 'новая' : 'последняя' : `осталось ${pl(n.left, 'серия', 'серии', 'серий')}`]; if (n.soon) return [cap(date(n.soon[2])), 'новая серия']; return [g?.L.length ? 'Всё посмотрел' : q.e ? `После ${q.e}-й серии` : 'Начинаю', '']; };
  const share = ({ q, n }) => q.mid?.d && !q.mid.ep ? Math.min(100, Math.round(q.mid.t / q.mid.d * 100)) : n.all ? Math.round(n.seen / n.all * 100) : 0, act0 = a => a.q.mid ? 'resume' : 'title';
  const tick = a => a.n.next && !a.q.mid ? `<button class="tk" data-act="nownext" data-v="${a.x.id}" title="Посмотрел" aria-label="Посмотрел: ${esc(a.x.t)}, ${ep(a.x, a.n.next[0], a.n.next[1])}">${TICK}</button>` : '', nm = x => esc(x.t.replace(/(?<=\S) \(\d{4}\)$/, ''));
  const strip = () => { const L = items(); return L.length ? `<section class="cont" id="cont"><h2>Сейчас смотрю</h2><div class="cts">${L.map(a => { const [t, s] = say(a); return `<div class="cw"><button class="ct" data-act="${act0(a)}" data-v="${a.x.id}" data-still="${a.x.id}"><span>${scene(a.x, 'small')}</span><span><b>${nm(a.x)}</b><small>${esc(t)}${s && a.q.mid ? ', ' + esc(s) : ''}</small></span><i style="width:${share(a)}%"></i></button>${tick(a)}</div>`; }).join('')}<button class="ca" data-act="nowadd" aria-label="Добавить сериал" title="Добавить сериал">+</button></div><span class="cm" hidden><button data-act="contmove" data-v="-1" aria-label="Листать назад">${ARROW}</button><button data-act="contmove" data-v="1" aria-label="Листать вперёд">${ARROW}</button></span></section>` : ''; };
  const tiles = () => items().map(a => { const [t, s] = say(a); return `<div class="tw"><button class="sn go-on" data-act="${act0(a)}" data-v="${a.x.id}" data-still="${a.x.id}">${scene(a.x)}<span><i>${esc(t)}</i><b>${nm(a.x)}</b>${s ? `<small>${esc(cap(s))}</small>` : ''}</span><u style="width:${share(a)}%"></u></button>${tick(a)}</div>`; });
  const invite = () => items().length ? '' : `<section class="call nwc"><h2>Что смотришь сейчас?</h2><p>Отметь серию, на которой остановился. Покажу, сколько осталось, и скажу, когда выйдет новая.</p><div class="acts">${cta('Отметить сериал', 'nowadd')}</div></section>`;

  // ——— карточка ———
  function picker(x) {
    const g = list(x), q = spot(P(), x.id), L = g?.L || [], S = seasons(L); if (!g) return '<p role="status">Смотрю, сколько там серий…</p>';
    if (!L.length) return `<form class="npf" data-form="nowat"><p>${g.lost ? 'Список серий сейчас не ответил' : 'Списка серий у этого сериала нет'}, впиши место руками.</p><div><label>Сезон<input name="s" type="number" min="1" max="99" inputmode="numeric" value="${q?.s || 1}"></label><label>Досмотрел серию<input name="e" type="number" min="0" max="2000" inputmode="numeric" value="${q?.e ?? ''}" required></label><button class="go">Запомнить</button></div></form>`;
    if (!S.includes(sea)) sea = q && S.includes(q.s) ? q.s : watchedBefore(x) ? L.filter(a => aired(a, Date.now())).at(-1)?.[0] || S[0] : S[0]; const E = L.filter(a => a[0] === sea), t = Date.now(), done = a => q && !later(a, q), from = `<button class="txt" data-act="nowat" data-v="${x.id}|${sea}|0" aria-pressed="${!!q && q.s === sea && !q.e}">${sea === S[0] ? 'Только начинаю' : 'Начинаю этот сезон'}</button>`;
    return `<p>Нажми на последнюю серию, которую посмотрел.</p>${S.length > 1 ? `<div class="ws nse">${S.length > 9 ? '<span>Сезон</span>' : ''}${S.map(s => `<button class="w" data-act="nowsea" data-v="${x.id}|${s}" aria-pressed="${s === sea}">${S.length > 9 ? s : s + ' сезон'}</button>`).join('')}</div>` : ''}
      ${E.length > 60 ? `<form class="npf" data-form="nowat"><div><input type="hidden" name="s" value="${sea}"><label>Досмотрел серию<input name="e" type="number" min="${E[0][1]}" max="${E.filter(a => aired(a, t)).at(-1)?.[1] || 1}" inputmode="numeric" value="${q?.s === sea && q.e ? q.e : ''}" required></label><span>из ${E.at(-1)[1]}</span><button class="go">Запомнить</button></div></form>` : `<div class="npe">${E.map(a => `<button data-act="nowat" data-v="${x.id}|${a[0]}|${a[1]}" aria-pressed="${!!done(a)}" aria-label="${ep(x, a[0], a[1])}" ${aired(a, t) ? '' : `disabled title="${a[2] ? 'Выйдет ' + date(a[2]) : 'Ещё не вышла'}"`}>${a[1]}</button>`).join('')}</div>`}${from}`;
  }
  const watchedBefore = x => !!P().ratings[x.id] || P().skip[x.id]?.why === 'seen';
  function block(x) {
    const q = spot(P(), x.id); if (!q) return picking === x.id ? `<section class="blk nw"><h3>На какой ты серии?</h3>${picker(x)}<div class="acts"><button class="txt" data-act="nowshut" data-v="${x.id}">Отмена</button></div></section>` : '';
    const g = list(x), n = plan(g, q), m = x.min || 24, S = seasons(g?.L), on = picking === x.id, nx = n.next, head = nx ? 'Дальше ' + ep(x, nx[0], nx[1]) : n.soon ? 'Новая серия ' + date(n.soon[2]) : n.done ? 'Досмотрел до конца' : n.all ? 'Всё, что вышло, посмотрел' : q.e ? `Остановился: ${ep(x, q.s, q.e)}` : 'Начинаю смотреть';
    const end = new Date(Date.now() + (n.left - 1) * 864e5), text = nx ? [`${n.left === 1 ? 'Осталась одна серия' : `Осталось ${pl(n.left, 'серия', 'серии', 'серий')}`}, ${hours(n.left * m)}.`, n.left > 3 && n.left < 200 ? `По одной в день досмотришь ${date(end.getTime())}.` : '', n.soon ? `Следующая новая ${date(n.soon[2])}.` : ''].filter(Boolean).join(' ') : n.soon ? `${cap(ep(x, n.soon[0], n.soon[1]))}. Всё, что вышло, ты посмотрел.` : n.all && !n.done ? 'Дату новых серий ещё не назвали. Появится — сериал сам вернётся в «Сейчас смотрю».' : '';
    const bar = S.length && n.all ? `<div class="nwb" role="img" aria-label="Посмотрено ${n.seen} из ${n.all}">${S.map(s => { const E = g.L.filter(a => a[0] === s), k = E.filter(a => !later(a, q)).length; return `<i style="flex:${E.length}"><u style="width:${k / E.length * 100}%"></u></i>`; }).join('')}</div>` : '';
    return `<section class="blk nw"><h3>${head}</h3>${bar}${text ? `<p>${text}</p>` : ''}<div class="acts">${nx ? cta('Посмотрел', 'nownext', x.id) : n.done ? cta(P().ratings[x.id] ? 'Изменить оценку' : 'Оценить', 'rate', x.id) : ''}<button class="txt" data-act="nowedit" data-v="${x.id}" aria-expanded="${on}">${on ? 'Готово' : 'Другая серия'}</button><button class="txt" data-act="nowoff" data-v="${x.id}">Больше не смотрю</button></div>${on ? `<div class="npk">${picker(x)}</div>` : ''}</section>`;
  }
  const draw = x => { const e = $('#mNow'); if (e && open() === x.id) e.innerHTML = block(x); };
  async function put(x) { if (x.film) return; draw(x); if (spot(P(), x.id) || picking === x.id) { await load(x, true); draw(x); } }
  async function set(id, v, quiet) {
    const x = byId().get(id), was = new Map(crew().map(w => [w, P(w).meta?.['e:' + id] || null])); moved = true; for (const w of was.keys()) jot(w, 'meta', 'e:' + id, v, true); if (v && !v.off) mark(id); open() === id ? touch(x) : redraw();
    return quiet ? null : () => { for (const [w, o] of was) jot(w, 'meta', 'e:' + id, o, true); moved = true; open() === id ? touch(x) : redraw(); };
  }
  async function at(id, s, e) { // последняя вышедшая серия законченного сериала — повод спросить «ну как?»
    const x = byId().get(id), fresh = !spot(P(), id); picking = ''; const undo = await set(id, { s, e, at: Date.now() }), n = far(x); if (n.done && !rated(x, id)) { toast('Досмотрел!'); return rate(id); }
    if (open() !== id) toast(fresh ? `${qt2(x.t)} теперь в «Сейчас смотрю»` : n.next ? `Отметил. Дальше ${ep(x, n.next[0], n.next[1])}` : n.soon ? `Отметил. Новая серия ${date(n.soon[2])}` : 'Отметил, это была последняя', undo);
  }
  const rated = (x, id) => (P().ratings[id]?.at || 0) > Date.now() - 6048e5, qt2 = t => '«' + String(t).replace(/«([^»]*)»/g, '„$1“') + '»';

  // ——— окно «Что смотришь?» ———
  function likely() { // что скорее всего смотрит: из избранного, потом идущие сериалы из оценок, потом остальное любимое
    const p = P(), R = Object.keys(p.ratings).map(i => byId().get(i)).filter(Boolean), W = Object.entries(p.watch).sort((a, b) => b[1].at - a[1].at).map(a => byId().get(a[0])).filter(Boolean), s = x => p.ratings[x.id]?.s || 0;
    return [...new Set([...W, ...R.filter(x => x.on).sort((a, b) => s(b) - s(a)), ...R.filter(x => s(x) >= 7).sort((a, b) => (b.y || 0) - (a.y || 0))])].filter(x => !x.film && !spot(p, x.id)).slice(0, 18);
  }
  const wall = () => { const e = $('#nwl'); if (!e) return; const L = q0.trim().length > 1 ? hunt(q0).filter(x => !x.film).slice(0, 18) : likely(); e.innerHTML = L.length ? L.map(x => tile(x, null, 'nowpick', x.id)).join('') : `<p>${q0.trim().length > 1 ? 'Такого сериала в базе нет.' : 'Начни писать название.'}</p>`; tint(e); };
  function add() { q0 = ''; sheet.innerHTML = `<div class="sh nwa"><button class="x" data-act="close">Закрыть</button><h2>Что смотришь?</h2><form class="find ask" data-form="nowq"><input id="nwq" autocomplete="off" enterkeyhint="search" placeholder="Название сериала или аниме" aria-label="Найти сериал"></form><div class="shelf" id="nwl"></div></div>`; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; if (matchMedia('(hover: hover)').matches) $('#nwq').focus(); $('#nwq').addEventListener('input', e => { q0 = e.target.value; wall(); }); wall(); }

  return { strip, tiles, invite, put, freshen, items, list, draw, spot: id => spot(P(), id), on: id => watching(P(), id), next: id => { const x = byId().get(id), q = x && !x.film && spot(P(), id), n = q && !q.mid && plan(list(x), q).next; return n ? { s: n[0], e: n[1], at: q.at } : null; }, count: id => { const q = spot(P(), id), x = byId().get(id); return q && x ? plan(list(x), q) : null; },
    left: () => { const m = moved; moved = false; picking = ''; sea = 0; return m; }, off: id => { const m = P().meta?.['e:' + id]; return m && !m.off ? [{ c: 'meta', k: 'e:' + id, v: { ...m, off: 1 } }] : []; },
    form(f, e) { if (f === 'nowq') return true; if (f !== 'nowat') return false; const d = new FormData(e.target), i = open(); if (i) at(i, +d.get('s') || 1, +d.get('e') || 0); return true; },
    act: {
      nowadd: add, nowpick: async id => { picking = id; sea = 0; title(id); $('#mNow')?.scrollIntoView({ block: 'center' }); }, now: async id => { picking = id; sea = 0; await put(byId().get(id)); $('#mNow')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, nowshut: id => { picking = ''; draw(byId().get(id)); },
      nowedit: id => { picking = picking === id ? '' : id; sea = 0; put(byId().get(id)); }, nowsea: v => { const [id, s] = v.split('|'); sea = +s; draw(byId().get(id)); $(`#mNow [data-act="nowsea"][data-v="${v}"]`)?.focus({ preventScroll: true }); }, nowat: v => { const [id, s, e] = v.split('|'); at(id, +s, +e); },
      nownext: async id => { const x = byId().get(id); await load(x); const n = far(x).next; if (n) at(id, n[0], n[1]); }, nowoff: async id => { const q = spot(P(), id) || { s: 1, e: 0 }, undo = await set(id, { s: q.s, e: q.e, at: Date.now(), off: 1 }); if (open() !== id) toast('Убрал из «Сейчас смотрю»', undo); }
    } };
}
