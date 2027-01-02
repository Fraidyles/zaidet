// Лента трейлеров: листаешь и сразу решаешь, «буду» или «не моё». Ролики собраны заранее (tools/clips.py), порядок — по вкусу. Ответил — хвост ленты пересобирается уже с новым знанием
import { rank } from './pick.js';
import { kind, watched } from './engine.js';
import { strange } from './week.js';

const YT = 'https://www.youtube-nocookie.com';
// Следующие n тайтлов: лучшие по вкусу, но не подряд из одного раздела и не две части одной истории; каждый пятый — из непривычного
export function line({ cat, m, p, byId, map, n = 6, had = [], no = [] }) {
  const L = rank(cat, [m], [p], { need: {}, types: new Set() }, new Set([...no, ...had])).filter(r => map[r.x.id]).slice(0, 240), out = [], back = had.slice(-3).map(i => byId.get(i)).filter(Boolean), fam = new Set([...had].map(i => byId.get(i)?.fam).filter(Boolean));
  for (let k = 0; k < n && L.length; k++) {
    const last = [...back, ...out].slice(-3), odd = (had.length + k) % 5 === 4; let at = -1, top = -1e9;
    L.forEach((r, i) => { if (r.x.fam && fam.has(r.x.fam)) return; const v = r.v - .3 * last.filter(x => kind(x) === kind(r.x)).length - .12 * last.filter(x => x.g?.[0] === r.x.g?.[0]).length + (odd ? 1.6 * strange(r.x, p, byId).v : 0); if (v > top) { top = v; at = i; } });
    if (at < 0) break; const x = L.splice(at, 1)[0].x; if (x.fam) fam.add(x.fam); out.push(x);
  }
  return out.map(x => x.id);
}

export function clips({ app, P, M, cat, byId, api, esc, noYear, gist, two, pct, scene, tint, cta, ls, toast, calm, film, act, save, no }) {
  let map = null, L = [], at = -1, who = null, eye = null, wait = 0, dead = new Set(); const box = () => app.querySelector('.feed'), slide = i => box()?.children[i];
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1; // там звук включает только нажатие в самом плеере
  const quiet = () => ios || !navigator.userActivation?.hasBeenActive, seen = () => ls.get('clips', []);
  const html = id => { const x = byId().get(id), t = noYear(x.t); return `<section class="cl" data-v="${id}" data-still="${id}"><div class="clb" aria-hidden="true">${scene(x)}</div><div class="clv">${cover(x)}</div><div class="cli"><h2 class="${t.length > 22 ? 's' : ''}"><button data-act="title" data-v="${id}">${esc(t)}</button></h2>${gist(x)}<p class="clw" data-p="${id}">${esc(x.p || x.d || '')}</p>${two(pct(M().predict(x).p) + '%', 'зайдёт тебе', x)}<div class="acts">${acts(id)}</div></div></section>`; };
  const cover = x => `<button class="clp" data-act="clipgo" data-v="${x.id}" aria-label="Включить трейлер: ${esc(x.t)}">${scene(x)}<i></i></button>`;
  const acts = id => { const p = P(), on = !!p.watch[id], bad = p.skip[id]?.why === 'no', r = p.ratings[id]?.s; return r || watched(p, id) ? `<p class="clk">${r ? `Твоя оценка ${String(r).replace('.', ',')}` : 'Уже смотрел'}</p>` : `${cta(on ? 'В избранном' : 'Буду смотреть', 'clipyes', id, on ? 'alt' : '')}${cta(bad ? 'Вернуть' : 'Не моё', 'clipno', id, 'alt')}<button class="txt" data-act="seen" data-v="${id}">Уже смотрел</button><button class="txt on2" data-act="clipnext">Дальше</button>`; };
  const redo = id => { const e = app.querySelector(`.cl[data-v="${id}"] .acts`); if (e) e.innerHTML = acts(id); };

  // хвост после текущего: сначала одна серия, дальше добавляем на ходу. fresh — вкус изменился, непоказанное собираем заново
  function grow(fresh) {
    const b = box(); if (!b) return; if (fresh) { L = L.slice(0, at + 2); while (b.children.length > L.length) b.lastElementChild.remove(); } if (L.length > at + 4) return;
    const add = line({ cat: cat(), m: M(), p: P(), byId: byId(), map, had: L, no: [...dead, ...seen()] }); for (const id of add) { L.push(id); b.insertAdjacentHTML('beforeend', html(id)); const s = b.lastElementChild; eye.observe(s); } tint(b);
  }
  function stop(i) { const s = slide(i), v = s?.querySelector('.clv'); if (v?.querySelector('iframe')) v.innerHTML = cover(byId().get(s.dataset.v)); }
  function play(i, tap) { const s = slide(i); if (!s || i !== at && !tap || s.querySelector('iframe')) return; const v = s.querySelector('.clv'), t = document.createElement('template'); t.innerHTML = film(map[s.dataset.v]); const f = t.content.firstElementChild, u = new URL(f.src); u.searchParams.set('enablejsapi', 1); u.searchParams.set('origin', location.origin); if (quiet() && !tap) u.searchParams.set('mute', 1); f.src = u; f.onload = () => f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1 }), YT); v.replaceChildren(f); }
  function show(i) { if (i === at) return; stop(at); at = i; clearTimeout(wait); wait = setTimeout(() => play(i), 350); const id = L[i]; ls.set('clips', [...seen().filter(q => q !== id), id].slice(-240)); grow(); } // пролистнул быстро — ролик не грузим
  const next = (i = at + 1) => slide(i)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  function heard(e) { // плеер сообщает, что ролик кончился или не открылся
    if (e.origin !== YT || !box()) return; let d; try { d = JSON.parse(e.data); } catch { return; } const f = slide(at)?.querySelector('iframe'); if (!f || e.source !== f.contentWindow) return;
    if (d.event === 'onError') { const id = L[at]; dead.add(id); slide(at).querySelector('.clv').innerHTML = `<p class="clx">Этот ролик закрыли для показа на других сайтах.</p>`; setTimeout(() => L[at] === id && next(), 2200); } else if (d.info?.playerState === 0 || d.event === 'onStateChange' && d.info === 0) next();
  }
  addEventListener('message', heard); addEventListener('keydown', e => { const k = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key]; if (!k || !box() || document.querySelector('dialog[open]')) return; e.preventDefault(); next(Math.max(0, at + k)); });

  async function view(keep) {
    if (keep && box() && who === P()?.id) return; who = P()?.id; L = []; at = -1; clearTimeout(wait); eye?.disconnect(); app.innerHTML = '<div class="feed" tabindex="0" aria-label="Лента трейлеров"><p class="clx">Собираю трейлеры…</p></div>'; const b = box();
    try { map ??= await api('/api/clips'); } catch { if (box() === b) b.innerHTML = '<p class="clx">Трейлеры не загрузились. Проверь интернет и открой ещё раз.</p>'; return; } if (box() !== b) return;
    b.innerHTML = ''; eye = new IntersectionObserver(E => { for (const e of E) if (e.isIntersecting && e.intersectionRatio > .6) show([...b.children].indexOf(e.target)); }, { root: b, threshold: [.61] }); grow();
    if (!L.length && seen().length) { ls.set('clips', []); grow(); } if (!L.length) b.innerHTML = '<p class="clx">Новых трейлеров под твой вкус пока нет.</p>'; b.focus({ preventScroll: true });
  }
  const after = (id, t, undo) => { redo(id); toast(t, undo); if (L[at] === id) { next(); setTimeout(() => grow(true), calm ? 0 : 600); } };
  return { view, next, back: id => { if (!id || !box()) return; redo(id); const p = P(); if (L[at] === id && (p.ratings[id] || watched(p, id))) { next(); setTimeout(() => grow(true), 600); } },
    act: {
      clipnext: () => next(),
      clipgo: v => play(L.indexOf(v), true),
      clipyes: async v => { const on = !P().watch[v]; await act().heart(v); redo(v); if (on && L[at] === v) next(); },
      clipno: async v => { const off = P().skip[v]?.why === 'no'; if (off) { await save([{ c: 'skip', k: v, v: null }]); redo(v); return toast('Вернул'); } const d = await save([{ c: 'skip', k: v, v: { why: 'no', r: 'no', at: Date.now() } }, { c: 'watch', k: v, v: null }]); no(v); after(v, d ? 'Учёл. Сдвинулось: ' + d : 'Учёл', async () => { await save([{ c: 'skip', k: v, v: null }]); redo(v); }); }
    } };
}
