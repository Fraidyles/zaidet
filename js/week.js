// «Три на выходные»: раз в неделю три тайтла под вкус вместо бесконечного списка. Фильм на вечер, история, которую можно закончить за два дня, и одно «рискни» не из привычного.
// Выбор живёт в профиле, meta.week = { k: суббота, ids, was, at }: одинаковый на всех устройствах и до понедельника не меняется. was — что уже предлагал, чтобы не повторяться
import { rank, why } from './pick.js';
import { total, kind, watched, watching } from './engine.js';

const DAY = 864e5, iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
// суббота этой недели: в воскресенье выходные ещё идут, с понедельника — уже следующие
export const saturday = (t = Date.now()) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + (d.getDay() ? 6 - d.getDay() : -1)); return iso(d); };
export const dates = k => { const a = new Date(k + 'T12:00'), b = new Date(a.getTime() + DAY); return a.getMonth() === b.getMonth() ? `${a.getDate()} и ${b.getDate()} ${MON[a.getMonth()]}` : `${a.getDate()} ${MON[a.getMonth()]} и ${b.getDate()} ${MON[b.getMonth()]}`; };
export const near = (t = Date.now()) => [5, 6, 0].includes(new Date(t).getDay());
const WHOLE = x => !x.on && !(x.seasons > 1 && x.k !== 'anime' && !x.all), EVE = [70, 165], TWO = [140, 620];
// насколько жанры тайтла непривычны: 1 — таких в оценках нет совсем
export function strange(x, p, byId) { const C = {}, R = Object.keys(p.ratings).map(i => byId.get(i)).filter(Boolean); for (const y of R) for (const g of y.g || []) C[g] = (C[g] || 0) + 1; const G = (x.g || []).slice(0, 3).map(g => [g, (C[g] || 0) / Math.max(8, R.length)]); return { v: G.length ? 1 - Math.min(1, 3.5 * G.reduce((a, g) => a + g[1], 0) / G.length) : 0, g: G.filter(g => g[1] < .03).map(g => g[0])[0] || '' }; }
// три разных: slot 0 — фильм на вечер, 1 — на оба дня, 2 — рискни. have — уже выбранные, no — чего не предлагать
export function choose(slot, { cat, m, p, byId, have = [], no = [] }) {
  const L = rank(cat, [m], [p], { need: {}, types: new Set() }, new Set([...no, ...have.filter(Boolean)])), K = have.filter(Boolean).map(i => kind(byId.get(i))), long = x => { const n = total(x); return n >= TWO[0] && n <= TWO[1]; };
  if (slot === 0) return L.find(r => r.x.film && r.x.min >= EVE[0] && r.x.min <= EVE[1])?.x.id || null;
  if (slot === 1) return L.slice(0, 3000).filter(r => !r.x.film && WHOLE(r.x) && long(r.x)).map(r => [r.x.id, r.v - .35 * Math.max(0, total(r.x) - 300) / 240]).sort((a, b) => b[1] - a[1])[0]?.[0] || null; // чуть охотнее то, что короче
  const fine = L.slice(0, 2500).filter(r => r.p >= .5 && (r.x.im || (r.x.k === 'anime' && r.x.sc) || 0) >= 7.4 && (r.x.pop || 0) > 12 && total(r.x) <= TWO[1]).map(r => ({ r, v: 1.1 * r.p + 1.2 * strange(r.x, p, byId).v + .16 * ((r.x.im || r.x.sc) - 7) + (K.includes(kind(r.x)) ? 0 : .12) })).sort((a, b) => b.v - a.v)[0]; return (fine?.r || L[0])?.x.id || null;
}

export function week({ app, P, M, cat, byId, jot, save, esc, qt, cta, pl, scene, tint, pct, mark, toast, shown, two, dur }) {
  const NAME = ['На один вечер', 'На оба дня', 'Рискни'], cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const now = () => P()?.meta?.week, env = () => ({ cat: cat(), m: M(), p: P(), byId: byId() });
  const put = v => jot('meta', 'week', { ...v, at: Date.now() });
  function trio() { // на этой неделе уже выбирали — те же три; пропавшее из базы и убранное в «Не моё» заменяем
    const k = saturday(), w = now(), old = w?.k === k ? w : { k, ids: [], was: [...(w?.was || []), ...(w?.ids || [])].slice(-60) }, ids = [0, 1, 2].map(i => old.ids[i]), gone = i => { const s = P().skip[i]; return !i || !byId().has(i) || (s && s.why !== 'seen'); }; if (!ids.some(gone)) return ids;
    for (const i of [0, 1, 2]) if (gone(ids[i])) ids[i] = choose(i, { ...env(), have: ids, no: [...old.was, ...shown()] }); put({ k, ids, was: old.was }); return ids;
  }
  function swap(i) { const ids = trio().slice(), was = [...(now().was || []), ids[i]].slice(-60); ids[i] = choose(i, { ...env(), have: ids.filter((_, j) => j !== i), no: [...was, ...shown()] }); if (!ids[i]) return toast('Больше подходящего нет'); put({ k: saturday(), ids, was }); view(); }
  const time = m => m < 90 ? `${m} минут` : `около ${pl(Math.round(m / 60), 'часа', 'часов', 'часов')}`;
  const size = x => x.film ? dur(x.min) : `${pl(x.all || x.ep || 12, 'серия', 'серии', 'серий')}, ${time(total(x))}`;
  function reason(x, i) { const p = P(), w = why(x, M(), byId()), a = w.good[0], s = i === 2 && strange(x, p, byId()); if (s?.g) return `Новый для тебя жанр: ${s.g.toLowerCase()}.`; return a ? `Похоже на ${qt(a.t)}, твоя оценка\u00a0${mark(a.y)}.` : i === 2 ? 'Не из твоего привычного, но люди хвалят.' : w.up.length ? `Здесь твоё: ${w.up.slice(0, 2).join(', ').toLowerCase()}.` : ''; }
  function card(id, i) {
    const x = byId().get(id), p = P(); if (!x) return ''; const s = p.ratings[id]?.s, seen = watched(p, id), on = !!p.watch[id] || watching(p, id), t = x.t.replace(/(?<=\S) \(\d{4}\)$/, '');
    return `<article class="wx${seen ? ' ok' : ''}" data-still="${id}"><button class="wpi" data-act="title" data-v="${id}" aria-label="${esc(t)}: открыть">${scene(x)}</button><p class="wpl"><b>${NAME[i]}</b><span>${size(x)}</span></p>
      <div class="wpt"><h2 class="${t.length > 24 ? 's' : ''}">${esc(t)}</h2><p data-p="${id}">${esc(x.p || x.d || '')}</p><p class="wpw">${esc(reason(x, i))}</p>${s ? `<p class="two"><span><b>${mark(s)}</b> твоя оценка</span></p>` : two(pct(M().predict(x).p) + '%', 'зайдёт тебе', x)}
      <div class="acts">${seen ? s ? '' : cta('Оценить', 'rate', id) : `${cta(on ? 'В избранном' : 'Буду смотреть', 'heart', id, on ? 'alt' : '')}<button class="txt" data-act="weekswap" data-v="${i}">Заменить</button>`}</div></div></article>`;
  }
  function view() { const ids = trio(); app.innerHTML = `<section class="wk"><header><h1>Три на выходные</h1><p>${dates(saturday())}. В понедельник будут новые.</p></header><div class="wks">${ids.map(card).join('')}</div></section>`; tint(app); }
  const draw = () => { const e = app.querySelector('.wks'); if (e) { e.innerHTML = trio().map(card).join(''); tint(e); } };
  return { view, draw, trio, kept: () => now()?.k === saturday() ? now().ids : [], act: { weekswap: v => swap(+v) } };
}
