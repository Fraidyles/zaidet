// «Мой год»: что посмотрел в этом году и распаковка в конце. Год просмотра лежит в профиле: meta['w:номер'] = '2027-01-02', '2026' или '0' (раньше). Дата оценки для этого не годится: старое часто отмечают пачкой.
import { kind, mark, total, watched } from './engine.js';
import { api, face, pic } from './net.js';
import { still } from './color.js';
import { NOM } from './soon.js';
export const now = () => new Date().getFullYear();
const day = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const when = (p, id) => p.meta?.['w:' + id] || '', yearOf = (p, id) => +when(p, id).slice(0, 4) || 0;
export const stamp = (y, was = '') => !y ? '0' : +was.slice(0, 4) === y ? was : y === now() ? day() : String(y);
const INTO = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];

// всё, что увидел за год, новое первым
export const seenIn = (p, y, byId) => Object.keys(p.meta || {}).filter(k => k.startsWith('w:')).map(k => k.slice(2)).filter(i => yearOf(p, i) === y && watched(p, i) && byId.has(i)).sort((a, b) => when(p, b).localeCompare(when(p, a)) || (p.ratings[b]?.at || 0) - (p.ratings[a]?.at || 0)).map(i => byId.get(i));
// серии, которые не досмотрел, в часы не идут
const mins = (x, r) => x.film ? x.min || 0 : r?.drop ? Math.min(r.drop, x.all || x.ep || r.drop) * (x.min || 0) : total(x) || 0;

// Из чего складывается распаковка. Кадр показываем, только если для него хватает отметок; folk — люди из каста: [{n, name, ids, role}]
export function facts(L, p, folk = []) {
  const R = x => p.ratings[x.id], n = L.length, by = {}, out = { n, by, L }; for (const x of L) by[kind(x)] = (by[kind(x)] || 0) + 1;
  out.h = Math.round(L.reduce((a, x) => a + mins(x, R(x)), 0) / 60); const long = [...L].sort((a, b) => mins(b, R(b)) - mins(a, R(a)))[0]; if (long) out.long = { x: long, h: Math.round(mins(long, R(long)) / 60) };
  const G = {}; for (const x of L) for (const g of (x.g || []).slice(0, 4)) (G[g] ??= []).push(x); const top = Object.entries(G).filter(a => a[1].length > 1).sort((a, b) => b[1].length - a[1].length); if (n > 3 && top.length) out.genre = { g: top[0][0], n: top[0][1].length, also: top.slice(1, 3).map(a => a[0]) };
  const S = L.filter(x => R(x)?.s).sort((a, b) => R(b).s - R(a).s); out.top = S.filter(x => R(x).s >= 7).slice(0, 5); if (S.length > 2) out.avg = S.reduce((a, x) => a + R(x).s, 0) / S.length;
  const P = S.filter(x => R(x).pred).map(x => [x, R(x).s - R(x).pred.m]).sort((a, b) => b[1] - a[1]); if (P[0]?.[1] >= 1) out.wow = { x: P[0][0], s: R(P[0][0]).s, m: R(P[0][0]).pred.m }; const bad = P.at(-1); if (bad?.[1] <= -1.5) out.meh = { x: bad[0], s: R(bad[0]).s, m: R(bad[0]).pred.m };
  const M = new Array(12).fill(0); let dated = 0; for (const x of L) { const d = when(p, x.id); if (d.length === 10) { M[+d.slice(5, 7) - 1]++; dated++; } } if (dated > 4 && M.filter(Boolean).length > 1) { const m = Math.max(...M); out.month = { m: M.indexOf(m), n: m, all: M }; }
  const old = L.filter(x => x.y).sort((a, b) => a.y - b.y)[0]; if (old && n > 3 && now() - old.y > 15) out.old = old; const star = folk.filter(a => a.ids.length > 1)[0]; if (star) out.star = star; return out;
}

export function year({ app, sheet, P, byId, save, esc, qt, cta, chip, pl, tile, poster, tint, toast, scene, hunt, calm, render }) {
  const $ = s => document.querySelector(s); let y = now(), add = false, q = '';
  const count = k => seenIn(P(), k, byId()).length, NOUN = { film: ['фильм', 'фильма', 'фильмов'], series: ['сериал', 'сериала', 'сериалов'], anime: ['аниме', 'аниме', 'аниме'], toon: ['мультфильм', 'мультфильма', 'мультфильмов'] };
  const ask = (act, id, cur) => `<div class="ws">${[now(), now() - 1, 0].map(k => `<button class="w" data-act="${act}" data-v="${id}|${k}" aria-pressed="${cur === k}">${k ? 'В ' + k : 'Раньше'}</button>`).join('')}</div>`;
  const known = id => when(P(), id) ? yearOf(P(), id) : null;
  // полоса на экране «Оценки»
  const band = () => { const n = count(now()), last = new Date().getMonth() < 2; return `<section class="call yrb"><h2>Мой ${now()}</h2><p>${n ? `Отмечено: ${n}. ` : ''}Отмечай, что посмотрел за год, в декабре распакуем.${last ? ` ${now() - 1}-й тоже ещё можно собрать.` : ''}</p><div class="acts"><a class="go" href="#year">${n ? 'Открыть' : 'Начать'}</a></div></section>`; };
  const pick = x => { const on = yearOf(P(), x.id) === y; return `<div class="tw"><button class="tile pk" data-act="yrtog" data-v="${x.id}" data-c="${x.id}" aria-pressed="${on}">${poster(x)}<span class="tx">${P().ratings[x.id]?.s ? `<b>${mark(P().ratings[x.id].s)}</b>` : ''}<span>${esc(x.t)}<small>${x.y || ''}</small></span></span></button></div>`; };
  function pool() { const p = P(), ids = [...new Set([...Object.keys(p.ratings), ...Object.keys(p.skip).filter(i => p.skip[i].why === 'seen')])]; return ids.filter(i => byId().has(i)).map(i => byId().get(i)).sort((a, b) => (yearOf(p, b.id) === y) - (yearOf(p, a.id) === y) || (when(p, a.id) ? 1 : 0) - (when(p, b.id) ? 1 : 0) || (b.y || 0) - (a.y || 0)); }
  const wall = () => { const e = $('#yrw'); if (!e) return; const L = q.trim().length > 1 ? hunt(q) : pool(); e.innerHTML = L.length ? L.slice(0, 120).map(pick).join('') : `<p>${q ? 'Такого в базе нет.' : 'Здесь появится всё, что ты отметишь как просмотренное.'}</p>`; tint(e); };
  function view(v = 0) {
    if (v) y = v; const p = P(), L = seenIn(p, y, byId()), f = facts(L, p), part = Object.entries(f.by).sort((a, b) => b[1] - a[1]).map(([k, n]) => pl(n, ...NOUN[k]));
    app.innerHTML = `<section class="page yr"><div class="yrt"><h1>Мой ${y}</h1><div class="ws">${[now(), now() - 1, now() - 2].map(k => chip(String(k), k === y, 'yrgo', k)).join('')}</div></div>
      <p class="yrs1">${L.length ? `<b>${part.join(', ')}</b>${f.h ? `. Примерно ${pl(f.h, 'час', 'часа', 'часов')} у экрана` : ''}.` : `За ${y} год пока ничего не отмечено. Отметь, что видел, и год соберётся сам.`}</p>
      <div class="acts">${L.length > 2 ? cta(`Распаковать ${y}`, 'wrap', y) : ''}${cta(add ? 'Готово' : 'Отметить просмотренное', 'yradd', '', L.length > 2 ? 'alt' : '')}</div>
      ${add ? `<form class="find ask" data-form="yrq"><input id="yrq" value="${esc(q)}" autocomplete="off" enterkeyhint="search" placeholder="Название фильма или сериала" aria-label="Найти, что посмотрел"></form><p class="sub">Нажми на всё, что смотрел в ${y}-м. Ещё раз нажмёшь — уберу.</p><div class="shelf" id="yrw"></div>` : L.length ? `<div class="shelf">${L.map(x => tile(x, p.ratings[x.id], 'title', x.id)).join('')}</div>` : ''}</section>`; tint(app); if (add) { wall(); $('#yrq').addEventListener('input', e => { q = e.target.value; wall(); }); }
  }
  async function set(id, k) { await save([{ c: 'meta', k: 'w:' + id, v: k === null ? null : stamp(k, when(P(), id)) }]); }

  // ——— распаковка: кадры на весь экран, листаются нажатием, стрелками и пальцем ———
  let box = null, at = 0, S = [], f = null;
  async function stars(L) { // кто чаще всех попадался за год: главные роли и режиссёры, из той же базы каста
    const C = new Map(), late = new Promise(r => setTimeout(r, 3000, null)), D = await Promise.all(L.slice(0, 60).map(x => Promise.race([late, api('/api/more/' + x.id).then(d => [x, d]).catch(() => null)]))); // не ответили за три секунды — обойдёмся без них
    for (const a of D) if (a) { const [x, d] = a, seen = new Set(), put = (n, name, role, i) => { if (n == null || seen.has(n)) return; seen.add(n); const q = C.get(n) || { n, name, i: '', ids: [], role }; q.ids.push(x.id); q.i ||= i || ''; C.set(n, q); }; if (d.castT !== 'Герои') d.cast.slice(0, 10).forEach(c => put(c.h, c.n, 'актёр', c.f)); d.crew.filter(c => c[0] === 'Режиссёр').forEach(c => (c[2] || []).forEach(([n, h]) => put(h, n, 'режиссёр', ''))); }
    return [...C.values()].filter(a => new Set(a.ids.map(i => byId().get(i)?.fam || i)).size > 1).sort((a, b) => b.ids.length - a.ids.length || !!b.i - !!a.i || a.n - b.n);
  }
  const num = n => `<b class="wn" data-n="${n}">${calm ? n.toLocaleString('ru') : 0}</b>`, one = (x, h, back = x) => ({ x: back, h });
  function build(k) {
    const L = f.L, w = (n, a) => pl(n, ...a).replace(/^\S+ /, ''), R = x => P().ratings[x.id], tops = f.top.length ? f.top : L, c = i => tops[i % tops.length] || L[i % L.length], list = f.by, parts = Object.entries(list).sort((a, b) => b[1] - a[1]).map(([t, n]) => pl(n, ...NOUN[t]));
    S = [one(L[0], `<p>Твой</p><h2 class="wy">${k}</h2><p>Посмотрим, каким он был.</p>`, c(0)), one(0, `<p>За год ты посмотрел</p>${num(f.n)}<h2>${parts.length > 1 ? 'историй' : w(f.n, NOUN[Object.keys(list)[0]])}</h2>${parts.length > 1 ? `<p>${parts.join(', ')}</p>` : ''}`, c(1))];
    if (f.h > 3) S.push(one(0, `<p>Это примерно</p>${num(f.h)}<h2>${w(f.h, ['час', 'часа', 'часов'])} у экрана</h2><p>${f.h > 47 ? `Почти ${pl(Math.round(f.h / 24), 'сутки', 'суток', 'суток')} без сна. ` : ''}${f.long?.h > 5 ? `Больше всего забрал ${qt(f.long.x.t)}: ${pl(f.long.h, 'час', 'часа', 'часов')}.` : ''}</p>`, f.long?.x || c(2)));
    if (f.genre) { const g = L.filter(x => x.g?.includes(f.genre.g)); S.push(one(0, `<p>Жанр года</p><h2 class="wb">${esc(f.genre.g)}</h2><p>${pl(f.genre.n, 'раз', 'раза', 'раз')} из ${f.n}${f.genre.also.length ? `. Дальше ${f.genre.also.map(a => esc(a.toLowerCase())).join(' и ')}` : ''}.</p>`, g[0])); }
    if (f.month) S.push(one(0, `<p>Запойнее всего было в</p><h2 class="wb">${INTO[f.month.m]}</h2><div class="wm">${f.month.all.map((n, i) => `<i style="height:${Math.max(3, 100 * n / f.month.n)}%" ${i === f.month.m ? 'class="on"' : ''}><span>${NOM[i][0]}</span></i>`).join('')}</div><p>${pl(f.month.n, 'история', 'истории', 'историй')} за месяц.</p>`, c(3)));
    if (f.star) S.push({ x: byId().get(f.star.ids[0]), man: f.star.i, h: `<p>${f.star.role === 'актёр' ? 'Лицо года' : 'Режиссёр года'}</p><h2 class="wb">${esc(f.star.name)}</h2><p>${f.star.ids.slice(0, 4).map(i => qt(byId().get(i).t)).join(', ')}.</p>` });
    if (f.wow) S.push(one(0, `<p>Сюрприз года</p><h2 class="wb">${esc(f.wow.x.t)}</h2><p>Я ждал ${mark(+f.wow.m.toFixed(1))}, а ты поставил ${mark(f.wow.s)}.</p>`, f.wow.x));
    if (f.meh) S.push(one(0, `<p>${f.meh.s < 6 ? 'Не зашло' : 'Ждал большего'}</p><h2 class="wb">${esc(f.meh.x.t)}</h2><p>Я обещал ${mark(+f.meh.m.toFixed(1))}, вышло ${mark(f.meh.s)}. Учёл.</p>`, f.meh.x));
    if (f.old) S.push(one(0, `<p>Самое старое кино года</p><h2 class="wb">${esc(f.old.t)}</h2><p>${f.old.y} год. Ему ${pl(now() - f.old.y, 'год', 'года', 'лет')}.</p>`, f.old));
    if (f.top.length > 2) S.push(one(0, `<p>Лучшее за ${k}</p><ol class="wt">${f.top.map(x => `<li><b>${mark(R(x).s)}</b><span>${esc(x.t)}</span></li>`).join('')}</ol>`, f.top[0]));
    S.push({ x: c(tops.length - 1), end: 1, h: `<h2 class="wb">${k} распакован</h2><div class="wp">${[...new Set([...f.top, ...L])].slice(0, 6).map(x => poster(x)).join('')}</div><div class="acts"><button class="go" data-w="save">Сохранить картинку</button><button class="txt" data-w="again">Ещё раз</button></div>` });
  }
  function show(i) {
    if (i < 0 || i >= S.length) return; at = i; const s = S[i]; box.innerHTML = `<div class="wbk">${s.man ? `<img class="face" src="${face(s.man)}" alt="">` : s.x ? scene(s.x, 'large') : ''}</div><div class="wpr">${S.map((_, k) => `<i ${k <= i ? 'class="on"' : ''}></i>`).join('')}</div><button class="x" data-w="close">Закрыть</button><div class="wc ${s.end ? 'end' : ''}" aria-live="polite">${s.h}</div>${i ? '<button class="wl" data-w="prev" aria-label="Назад"></button>' : ''}${s.end ? '' : '<button class="wr" data-w="next" aria-label="Дальше"></button>'}`;
    box.focus({ preventScroll: true }); const nx = S[i + 1]; if (nx?.x && !nx.man) { const im = new DOMParser().parseFromString(scene(nx.x, 'large'), 'text/html').querySelector('img'); if (im) new Image().src = im.getAttribute('src'); }
    const n = box.querySelector('.wn'); if (n && !calm) { const to = +n.dataset.n, t0 = performance.now(), step = t => { if (!n.isConnected) return; const k = Math.min(1, (t - t0) / 1100), v = Math.round(to * (1 - (1 - k) ** 4)); n.textContent = v.toLocaleString('ru'); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  }
  async function open(k) {
    const p = P(), L = seenIn(p, k, byId()); if (L.length < 3) return toast('Отметь хотя бы три просмотренных'); toast('Собираю год…'); const folk = await stars(L).catch(() => []); f = facts(L, p, folk); f.y = k; build(k); toast(''); if (f.star?.i) new Image().src = face(f.star.i); // фото лица года едет из Википедии, начинаем заранее
    if (!box) { box = document.createElement('dialog'); box.className = 'wrap'; box.tabIndex = -1; box.setAttribute('aria-label', 'Распаковка года'); document.body.append(box); let x0 = 0; box.addEventListener('click', e => { const w = e.target.closest('[data-w]')?.dataset.w; if (w === 'next') show(at + 1); else if (w === 'prev') show(at - 1); else if (w === 'again') show(0); else if (w === 'close') box.close(); else if (w === 'save') picture(); });
      box.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === ' ') { if (e.target.matches?.('.go, .txt') && e.key === ' ') return; e.preventDefault(); show(at + 1); } else if (e.key === 'ArrowLeft') show(at - 1); }); box.addEventListener('pointerdown', e => { x0 = e.clientX; }); box.addEventListener('pointerup', e => { const d = e.clientX - x0; if (Math.abs(d) > 60) { e.preventDefault(); show(at + (d < 0 ? 1 : -1)); } }); }
    box.showModal(); show(0);
  }
  // картинка на память: рисуем сами, наружу ничего не уходит
  const load = u => new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = u; setTimeout(() => r(null), 8000); });
  async function picture() {
    const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), L = [...new Set([...f.top, ...f.L])].slice(0, 6), T = (t, x, y0, size, w = 700, a = 1, max = W - 140) => { g.globalAlpha = a; g.fillStyle = '#fff'; g.font = `${w} ${size}px Jost, Futura, Arial`; while (g.measureText(t).width > max && size > 24) { size -= 2; g.font = `${w} ${size}px Jost, Futura, Arial`; } g.fillText(t, x, y0); g.globalAlpha = 1; };
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, W, H); const im = await Promise.all(L.map(x => load(pic(x, 'b')))); const cw = W / 3, ch = 540; im.forEach((i, k) => { const x = (k % 3) * cw, y0 = Math.floor(k / 3) * ch; if (i) { const s = Math.max(cw / i.width, ch / i.height); g.drawImage(i, (i.width - cw / s) / 2, (i.height - ch / s) / 2, cw / s, ch / s, x, y0, cw, ch); } });
    const G = g.createLinearGradient(0, 500, 0, 1120); G.addColorStop(0, 'rgba(11,11,11,0)'); G.addColorStop(1, '#0b0b0b'); g.fillStyle = G; g.fillRect(0, 500, W, 620); g.fillStyle = '#0b0b0b'; g.fillRect(0, 1119, W, H);
    T('Мой ' + f.y, 64, 1190, 190); T([pl(f.n, 'история', 'истории', 'историй'), f.h > 3 ? pl(f.h, 'час', 'часа', 'часов') : ''].filter(Boolean).join(', '), 70, 1290, 54, 600); let y1 = 1390; for (const [a, b] of [['Жанр года', f.genre?.g], [f.star?.role === 'режиссёр' ? 'Режиссёр года' : 'Лицо года', f.star?.name], ['Лучшее', f.top[0]?.t], ['Сюрприз', f.wow?.x.t]]) if (b) { T(a, 70, y1, 34, 500, .7); T(b, 70, y1 + 56, 56, 700); y1 += 120; } T('Зайдёт?', 70, H - 46, 40, 700, .8);
    c.toBlob(b => { if (!b) return toast('Картинка не собралась'); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `Мой ${f.y}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); toast('Картинка сохранена'); }, 'image/png');
  }
  const op = (id, k) => k === null || k === undefined ? (when(P(), id) ? [{ c: 'meta', k: 'w:' + id, v: null }] : []) : [{ c: 'meta', k: 'w:' + id, v: stamp(k, when(P(), id)) }];
  return { view, band, ask, known, op, get now() { return now(); }, act: {
    yrgo: v => { add = false; q = ''; view(+v); }, yradd: () => { add = !add; q = ''; view(); }, wrap: v => open(+v),
    yrtog: async (v, b) => { const on = yearOf(P(), v) === y; if (!on && !watched(P(), v)) await save([{ c: 'skip', k: v, v: { why: 'seen', r: 'seen', at: Date.now() } }, { c: 'watch', k: v, v: null }]); await set(v, on ? null : y); b.setAttribute('aria-pressed', !on); const L = seenIn(P(), y, byId()); $('.yrs1').innerHTML = `<b>Отмечено: ${L.length}</b>`; },
    yr: async v => { const [id, k] = v.split('|'), cur = known(id), off = cur === +k; await set(id, off ? null : +k); sheet.querySelectorAll('[data-act="yr"]').forEach(b => b.setAttribute('aria-pressed', !off && b.dataset.v === v)); toast(off ? 'Убрал' : +k ? `Добавил в ${k}` : 'Понял, раньше'); render(true); },
  } };
}
