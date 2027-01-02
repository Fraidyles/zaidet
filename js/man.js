// Страница человека: кто это, что скоро выйдет, что посмотреть и все работы по годам с ролями. Данные собраны заранее (tools/credits.py), вступление из Википедии берём при открытии.
import { api, face } from './net.js';
import { mute } from './catalog.js';
import { GEN, NOM, when } from './soon.js';
const WHAT = { d: 'режиссёр', c: 'создатель', w: 'сценарист' }, TABS = [['', 'Всё'], ['av', 'Роли'], ['d', 'Режиссёр'], ['c', 'Создатель'], ['w', 'Сценарист']];
const words = s => (s || '').toLowerCase().replace(/ё/g, 'е').replace(/э/g, 'е').split(/[^a-zа-я]+/).filter(w => w.length > 1);
// «Сергей Леонидович Гармаш» и «Сергей Гармаш» — один человек: короткое имя целиком внутри длинного
export const sameName = (a, b) => { let p = words(a), q = words(b); if (p.length > q.length) [p, q] = [q, p]; return p.length > 1 && p.every(w => q.includes(w)); };
export const years = (b, d) => { const a = b?.split('-').map(Number), e = (d || new Date().toISOString().slice(0, 10)).split('-').map(Number); if (!a?.[0] || !e[0]) return 0; const sure = !(a[1] === 1 && a[2] === 1) && !(d && e[1] === 1 && e[2] === 1); return sure ? e[0] - a[0] - (e[1] < a[1] || (e[1] === a[1] && e[2] < a[2]) ? 1 : 0) : 0; };
// «1 января» у Wikidata почти всегда значит, что известен только год
const day = s => { const [y, m, d] = s.split('-').map(Number); return m === 1 && d === 1 ? y + ' год' : `${d} ${GEN[m - 1]} ${y}`; };
export const ahead = s => { const [y, m, d] = s.split('-').map(Number), now = new Date().getFullYear(); return m === 1 && d === 1 ? String(y) : d === 1 ? NOM[m - 1] + (y === now ? '' : ' ' + y) : `${d} ${GEN[m - 1]}${y === now ? '' : ' ' + y}`; };
// что делал в этой работе: роль словами, остальное следом
export const did = w => { const k = w[4], also = [...'dcw'].filter(q => k.includes(q) && !(q === 'c' && k.includes('d'))).map(q => WHAT[q]), voice = k.includes('v') && !k.includes('a'); return [w[3] ? w[3] + (voice ? ', голос' : '') : voice ? 'озвучка' : '', also.join(', ')].filter(Boolean); };

export function man({ sheet, esc, chip, pl, poster, tint, won, ctx, byId, behind, soon, premiere, open }) {
  const MEN = new Map(), $ = s => sheet.querySelector(s); let cur = null;
  const take = n => { if (!MEN.has(n)) { const j = api('/api/man/' + n); MEN.set(n, j); j.then(v => { j.v = v; }, () => MEN.delete(n)); } return MEN.get(n); };
  const initials = n => n.split(/[\s-]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('');
  const head = (v, back) => `<div class="hd">${back}<button class="x" data-act="close">Закрыть</button></div>`;
  function facts(v) {
    const age = years(v.b, v.d), job = (v.job || []).join(', '), from = (v.from || []).filter((q, i, a) => a.indexOf(q) === i).join(', ');
    return `${job ? `<p class="gist"><b>${esc(job[0].toUpperCase() + job.slice(1))}</b></p>` : ''}${v.b || from ? `<p>${esc([v.b ? day(v.b) + (v.d ? ' – ' + day(v.d) : '') + (age ? ', ' + pl(age, 'год', 'года', 'лет') : '') : '', from].filter(Boolean).join('. '))}</p>` : ''}`;
  }
  // ближайшее: вкладка «Скоро» обновляется каждый день, а Wikidata знает о далёких планах
  function next(v, items) {
    const own = new Map(v.L.filter(w => w[1]).map(w => [w[1], w])), L = [], used = new Set(), today = new Date().toISOString().slice(0, 10);
    for (const x of items) { const w = own.get(x.of), named = [...(x.cast || []), ...(x.by || [])].some(n => sameName(n, v.n) || sameName(n, v.en)); if (x.done || (x.d && x.d < today)) continue; if (!named && !(w && w[7] && !x.film && (x.self || x.src === 'tv'))) continue; // продолжение сериала считаем, если человек там в главных ролях
      if (used.has(x.of || x.id)) continue; used.add(x.of || x.id); const q = /Q\d+$/.exec(x.id)?.[0]; q && used.add(q); const f = v.L.find(w => w[6] && w[6] === q); f && used.add(f); L.push({ d: x.d || '9', when: when(x), x, t: x.t, r: [f?.[3] || (!named ? w[3] : ''), (x.by || []).some(n => sameName(n, v.n)) && 'режиссёр'].filter(Boolean).join(', '), is: x.film ? '' : x.n > 1 ? x.n + ' сезон' : '' }); }
    for (const w of v.L) if (w[5] > today && !used.has(w) && !used.has(w[6])) L.push({ d: w[5], when: ahead(w[5]), t: w[2], r: did(w).join('; '), is: '' });
    return L.sort((a, b) => a.d < b.d ? -1 : 1).slice(0, 12);
  }
  const box = (x, t) => x?.img ? poster(x) : `<span class="po no"><em>${esc(t.slice(0, 1))}</em></span>`;
  function list() {
    const { v, c } = cur, today = new Date().toISOString().slice(0, 10), L = v.L.filter(w => !(w[5] > today) && (!cur.tab || [...cur.tab].some(k => w[4].includes(k)))), by = new Map(); for (const w of L) { const y = w[0] || 0; if (!by.has(y)) by.set(y, []); by.get(y).push(w); }
    const Y = [...by].sort((a, b) => (!a[0]) - (!b[0]) || (cur.last ? b[0] - a[0] : a[0] - b[0]));
    return Y.map(([y, l]) => `<li><b>${y || 'Без даты'}</b><ul>${l.sort((a, b) => !a[1] - !b[1]).map(w => { const x = byId().get(w[1]), t = x ? x.t : w[2], m = x && (c.mine(x) ? 'твоя ' + c.mine(x) : c.seen(x) ? 'смотрел' : Math.round(c.p(x) * 100) + '%'), s = `<span><strong>${esc(t)}</strong>${did(w).map((q, i) => `<small${i ? ' class="also"' : ''}>${esc(q)}</small>`).join('')}</span>`; return x ? `<li><button data-act="title" data-v="${x.id}">${box(x, t)}${s}<i>${m}</i></button></li>` : `<li class="off">${s}</li>`; }).join('')}</ul></li>`).join('');
  }
  function draw() {
    const { v, c, n } = cur, base = v.L.map(w => byId().get(w[1])).filter(Boolean), seen = base.filter(x => c.seen(x)), top = base.filter(x => !c.seen(x) && !c.ban(x) && !c.skip(x) && !x.rec).map(x => [x, c.p(x)]).sort((a, b) => mute(a[0]) - mute(b[0]) || b[1] - a[1]).slice(0, 12).map(a => a[0]), tabs = TABS.map(([k, t]) => [k, t, k ? v.L.filter(w => [...k].some(q => w[4].includes(q))).length : v.L.length]).filter(a => a[2] > 1);
    sheet.innerHTML = `<div class="sh man" data-man="${n}">${head(v, cur.back)}
      <div class="mh"><span class="face"><em>${esc(initials(v.n))}</em>${v.i ? `<img src="${face(v.i)}" alt="${esc(v.n)}" onerror="this.remove()">` : ''}</span><div><h2>${esc(v.n)}</h2>${v.en ? `<p class="sub" lang="en">${esc(v.en)}</p>` : ''}${facts(v)}<div id="mBio"></div><p class="sub">${pl(v.L.length, 'работа', 'работы', 'работ')}, ${base.length === v.L.length ? 'все есть в базе' : base.length + ' есть в базе'}${seen.length ? `, ты видел ${seen.length}` : ''}.</p></div></div>
      <div id="mNext"></div>
      ${top.length > 2 ? `<section class="blk"><h3>Что посмотреть</h3><div class="strip">${top.map(x => won(x, c)).join('')}</div></section>` : ''}
      <section class="blk"><div class="yh"><h3>Все работы по годам</h3>${v.L.length > 5 ? `<button class="txt" data-act="manlast">${cur.last ? 'Сначала ранние' : 'Сначала новые'}</button>` : ''}</div>${tabs.length > 2 ? `<div class="ws">${tabs.map(([k, t, q]) => chip(`${t} ${q}`, cur.tab === k, 'mantab', k)).join('')}</div>` : ''}<ol class="yrs" id="mYrs">${list()}</ol><p class="sub">Где роль не подписана, источники её не называют. Данные: Википедия, Wikidata, TVmaze.</p></section></div>`;
    tint(sheet); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  }
  async function late(n, v) { // вступление и премьеры приходят позже, остальное уже на экране
    const here = () => open() === '@' + n && $('[data-man]')?.dataset.man === String(n);
    if (v.w) api(`/api/man/${n}/bio`).then(b => { if (here() && b.t) $('#mBio').innerHTML = `<p>${esc(b.t)} <a href="${esc(b.u)}" target="_blank" rel="noopener">Википедия</a></p>`; }).catch(() => {});
    const L = next(v, await soon().catch(() => [])); if (!here() || !L.length) return;
    $('#mNext').innerHTML = `<section class="blk"><h3>Скоро</h3><ul class="nxt">${L.map(q => { const s = `<b>${esc(q.when)}</b>${box(q.x, q.t)}<span><strong>${esc(q.t)}</strong><small>${esc([q.is, q.r].filter(Boolean).join(', '))}</small></span>`; return q.x ? `<li><button data-act="manext" data-v="${q.x.id}">${s}</button></li>` : `<li class="off">${s}</li>`; }).join('')}</ul></section>`; tint($('#mNext'));
  }
  return {
    name: n => MEN.get(n)?.v?.n || '',
    async view(n) {
      const back = behind(); if (!MEN.get(n)?.v) { sheet.innerHTML = `<div class="sh man" data-man="${n}">${head({}, back)}<p class="wait">Открываю…</p></div>`; if (!sheet.open) sheet.showModal(); }
      let v = null; try { v = await take(n); } catch {} if (open() !== '@' + n) return;
      if (!v) { sheet.innerHTML = `<div class="sh man">${head({}, back)}<p>Страница не открылась. Проверь интернет.</p><div class="acts"><button class="txt" data-act="person" data-v="${n}">Попробовать ещё раз</button></div></div>`; return; }
      cur = { n, v, back, c: ctx(), tab: '', last: cur?.last || false }; draw(); late(n, v);
    },
    act: {
      mantab: k => { cur.tab = k; sheet.querySelectorAll('[data-act="mantab"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === k)); $('#mYrs').innerHTML = list(); tint($('#mYrs')); },
      manlast: (_, b) => { cur.last = !cur.last; b.textContent = cur.last ? 'Сначала ранние' : 'Сначала новые'; $('#mYrs').innerHTML = list(); tint($('#mYrs')); },
      manext: id => premiere(id),
    },
  };
}
