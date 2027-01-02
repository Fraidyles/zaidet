// Вкладка «Скоро»: продолжения того, что человек смотрит, и новинки под его вкус. Список собирает tools/soon.py, личное считаем здесь.
import { prep, kind, kindName, watched, watching, banned, mark } from './engine.js';
import { api, WEB } from './net.js';
export const NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'], GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const iso = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), gap = d => Math.round((Date.parse(d) - Date.parse(iso())) / 864e5);
const far = d => gap(d) > 300 || gap(d) < -200 ? ' ' + d.slice(0, 4) : '';
// когда: точный день, месяц или только год
export const when = x => { if (!x.d) return 'Даты нет'; const [y, m, n] = x.d.split('-').map(Number), g = gap(x.d); return x.dp === 9 ? String(y) : x.dp === 10 ? NOM[m - 1] + far(x.d) : g === 0 ? 'Сегодня' : g === 1 ? 'Завтра' : g === -1 ? 'Вчера' : `${n} ${GEN[m - 1]}${far(x.d)}`; };
const TYPES = [['all', 'Всё'], ['film', 'Фильмы'], ['anime', 'Аниме'], ['series', 'Сериалы'], ['toon', 'Мультфильмы']], TOP = 10, RUN = 'zaidet-run2', FRESH = 540; // новый сезон держим в «Уже можно смотреть» полтора года
export const ARROW = '<svg viewBox="0 0 34 20" aria-hidden="true"><path d="M0 10h31M22 1l9 9-9 9" fill="none" stroke="currentColor" stroke-width="3"/></svg>';

// Признаков у невышедшего нет, поэтому берём средние по похожим жанрам своего раздела. На живых оценках для аниме и фильмов порядок почти как с настоящими признаками, а процент по ним обещать рано
const cos = (a, b) => { let c = 0; for (const g of a) if (b.includes(g)) c++; return c / Math.sqrt(a.length * b.length || 1); };
const memo = new Map();
function guess(x, cat) {
  const key = [kind(x), x.c, [...x.g].sort()].join('|'); if (memo.has(key)) return memo.get(key);
  const f = new Array(16).fill(0), k = kind(x); let w = 0;
  for (const y of cat) { if (kind(y) !== k) continue; const c = cos(x.g, y.g); if (c < .2 && x.g.length) continue; const q = (c || .1) ** 3 * (y.c === x.c ? 1 : .45) * (y.y < 2012 ? .5 : 1) * (.3 + (y.pop || 0) / 100); w += q; for (let i = 0; i < 16; i++) f[i] += q * y.f[i]; }
  const r = w ? f.map(v => v / w) : null; memo.set(key, r); return r;
}

export function soon({ told, app, sheet, P, M, byId, cat, esc, qt, cta, chip, poster, scene, frame, gist, tint, tone, toast, save, begun, invite, pl, player, live, remind }) {
  const $ = s => document.querySelector(s); let data = null, own = new Map(), got = 0, job = null, type = 'all', all = false, fail = false, run = new Map(), asked = '', tries = 0;
  const base = x => byId().get(x.of), link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
  async function load() { // список на сервере обновляется сам; страница перечитывает его раз в час и когда к ней вернулись
    if (job || (data && Date.now() - got < 36e5)) return job; const was = data?.at;
    job = Promise.all([api('/api/soon'), told()]).then(([r]) => { got = Date.now(); fail = false; if (r.at === was) return; data = r; own = new Map(); for (const x of r.items) { const b = base(x), self = b && (x.src === 'tv' || x.of === x.id); x.g ||= []; x.film = !!x.film; x.sim = [];
      if (self) { x.self = 1; x.g = b.g; x.toon = b.toon; x.kor = b.kor; x.c = b.c; x.min = b.min; x.p = b.p || x.p; x.img = b.img || x.img; x.big = b.big || x.big; }
      const f = b?.f && Array.isArray(b.f) ? [...b.f] : guess(x, cat()); if (f) { x.f = f; x.sure = !!b; x.sc = 0; x.mv = undefined; prep([x]); if (x.film && x.k !== 'anime') x.mv = -.5; } own.set(x.id, x); } }).catch(() => { fail = true; }).finally(() => { job = null; const old = !data || (!WEB && Date.now() - Date.parse(data.at) > 22e6); if (old && tries++ < 8) setTimeout(() => { got = 0; if (live()) load(); }, 3e4); if (live() && (data?.at !== was || !data)) draw(); });
    return job;
  }
  // всё, что человек отметил: оценки, «Уже смотрел» без оценки и «Буду смотреть»
  const touched = p => [...new Set([...Object.keys(p.ratings), ...Object.keys(p.skip).filter(i => p.skip[i]?.why === 'seen'), ...Object.keys(p.watch), ...Object.keys(p.meta || {}).filter(k => k.startsWith('e:')).map(k => k.slice(2)).filter(i => watching(p, i))])];
  // что человек уже смотрит: сама история или любая её часть
  function mine(x, p, fams) {
    const ids = [x.of, ...(x.kin || [])].filter(Boolean), on = ids.filter(i => watched(p, i) || p.watch[i] || watching(p, i)); if (!on.length && !(base(x)?.fam && fams.has(base(x).fam))) return null;
    const r = on.map(i => p.ratings[i]?.s).filter(Boolean); return { id: on[0] || x.of, s: r[0] || fams.get(base(x)?.fam) || 0 };
  }
  function split() {
    const p = P(), now = iso(), fams = new Map(), cont = [], fresh = []; for (const i of touched(p)) { const b = byId().get(i); if (b?.fam) fams.set(b.fam, Math.max(fams.get(b.fam) || 0, p.ratings[i]?.s || 0)); }
    for (const x of own.values()) {
      if (p.skip[x.id] || (x.d && !x.done && gap(x.d) < -14)) continue; const m = mine(x, p, fams);
      if (m) { if (!m.s || m.s >= 6) cont.push({ x, m }); continue; }
      if (x.done || !x.new || !x.g.length || !x.d || x.dp < 10 || (x.d < now && x.dp < 11) || !x.f) continue; if (x.k !== 'film' && ((x.n || 1) > 1 || (x.of && !x.self))) continue; // чужое продолжение без начала ни к чему
      if ((x.self && p.skip[x.of]) || banned(x, [p])) continue; fresh.push({ x, v: M().predict(x).m + (x.hype || 0) / 125 - (/[а-яё]/i.test(x.t) ? 0 : .35) - (x.p ? 0 : .15) });
    }
    cont.sort((a, b) => (a.x.d || '9') < (b.x.d || '9') ? -1 : 1); fresh.sort((a, b) => b.v - a.v); return { cont, fresh };
  }
  // «Монолог фармацевта 3. Часть 2» → «Монолог фармацевта», «3 сезон, 2-я часть»
  const cutn = x => !x.film && x.n && base(x) ? x.t.match(new RegExp(`^(.+?)\\s+${x.n}(?:\\. Часть (\\d+))?$`)) : null;
  const part = x => { const q = cutn(x), s = x.n ? `${x.n} сезон` : ''; return x.film ? 'новая часть, ' + kindName(x) : (x.src === 'tv' && x.e === 1 ? s : [s, q?.[2] ? q[2] + '-я часть' : '', x.done ? pl(x.all, 'серия', 'серии', 'серий') : x.e > 1 ? x.e + '-я серия' : ''].filter(Boolean).join(', ')) || 'продолжение'; }, name = x => x.src === 'tv' && base(x) ? base(x).t : cutn(x)?.[1] || x.t;
  // кадр берём у той части, с которой начинается название: «Боруто. Часть 2» — из «Боруто», а не из «Наруто»
  const face = (x, m) => x.film && x.tt ? x : (x.kin || []).map(i => byId().get(i)).filter(b => b && x.t.startsWith(b.t)).sort((a, b) => b.t.length - a.t.length)[0] || byId().get(m?.id) || base(x) || x;
  const cap = s => s.replace(/^./, c => c.toUpperCase());
  const short = x => [kindName(x), ...x.g.slice(0, 2)].join(', ').toLowerCase().replace(/^./, c => c.toUpperCase());
  const low = ({ x, m, rest }, from) => { const b = face(x, m); return `<button class="sn" data-act="${from ? 'soonin' : 'soon'}" data-v="${x.id}${from ? '|' + from : ''}" data-still="${b.id}">${scene(b)}<span><b>${esc(name(x))}</b><small>${esc(cap([part(x), !x.d ? '' : x.dp === 9 ? x.d.slice(0, 4) : when(x).toLowerCase()].filter(Boolean).join(', ')))}</small>${more(rest)}</span></button>`; };
  const more = l => l?.length ? `<small>${l.length === 1 ? 'И ещё одна часть' : 'И ещё ' + pl(l.length, 'часть', 'части', 'частей')}</small>` : '';
  const big = ({ x, m, rest }) => { const b = face(x, m); return `<button class="sn" data-act="soon" data-v="${x.id}" data-still="${b.id}">${scene(b)}<span><i>${x.done ? 'Вышло целиком' : x.d && gap(x.d) < 0 ? 'Уже вышло' : when(x)}</i><b>${esc(name(x))}</b><small>${esc(cap(part(x)))}</small>${more(rest)}</span></button>`; };
  const old = ({ old: x, v, rest }) => `<button class="sn" data-act="title" data-v="${x.id}" data-still="${x.id}">${scene(x)}<span><i>${x.y}</i><b>${esc(x.t)}</b><small>${esc(cap(kindName(x)))}, тебе ${Math.round(v * 100)}%</small>${more(rest)}</span></button>`;
  // ряд, который листается вправо: стрелками, колесом вбок или пальцем
  const row = (k, t, l, end = '') => l.length ? `<section class="row" data-row="${k}"><h3>${t}<sup>${l.length}</sup><span><button data-act="soonmove" data-v="${k}|-1" aria-label="Листать назад" disabled>${ARROW}</button><button data-act="soonmove" data-v="${k}|1" aria-label="Листать вперёд">${ARROW}</button></span></h3><div class="sns">${l.join('')}${end}</div></section>` : '';
  const ends = () => app.querySelectorAll('.row').forEach(r => { const e = r.querySelector('.sns'); if (!e) return; const [a, b] = r.querySelectorAll('h3 button'), max = e.scrollWidth - e.clientWidth; a.parentNode.hidden = max < 4; a.disabled = e.scrollLeft < 4; b.disabled = e.scrollLeft > max - 4; });
  const small = ({ x }) => `<button class="tile" data-act="soon" data-v="${x.id}" data-c="${x.id}">${poster(x)}<span class="tx"><i>${when(x)}</i><span>${esc(x.t)}<small>${esc(short(x))}</small></span></span></button>`;
  function stamp() {
    const at = Object.values(data.ok || {}).sort()[0] || data.at, h = (Date.now() - Date.parse(at)) / 36e5, t = new Date(at), clock = t.toTimeString().slice(0, 5);
    return `<p class="sub">${h > 72 ? `Даты давно не обновлялись, последний раз ${t.getDate()} ${GEN[t.getMonth()]}. ` : `Обновлено ${iso(t) === iso() ? 'сегодня' : gap(iso(t)) === -1 ? 'вчера' : `${t.getDate()} ${GEN[t.getMonth()]}`} в ${clock}. `}Даты: Shikimori, AniList, TVmaze, Википедия. Студии их иногда переносят.</p>`;
  }
  // части, которые давно вышли, а отметки у человека нет: по одной на историю — та, с которой продолжать, остальные ждут внутри карточки
  function missed(cont) {
    const p = P(), used = new Set(cont.map(q => q.x.id)), fams = new Map(), left = new Map(), soonest = new Set([...own.values()].filter(x => x.of && x.self && x.new && x.d > iso()).map(x => x.of));
    for (const i of touched(p)) { const b = byId().get(i); if (b?.fam && watched(p, i)) { const f = fams.get(b.fam) || { s: 0, id: i }, r = p.ratings[i]?.s || 0; fams.set(b.fam, r >= f.s ? { s: r, id: i } : f); } }
    for (const x of cat()) { const f = x.pre && !x.rec && x.fam && fams.get(x.fam); if (f && (!f.s || f.s >= 6) && !watched(p, x.id) && !p.skip[x.id] && !used.has(x.id) && !soonest.has(x.id)) left.set(x.fam, [...(left.get(x.fam) || []), x]); }
    return [...left].map(([k, l]) => { const f = fams.get(k), go = l.filter(x => watched(p, x.pre)); if (!go.length) return null;
      const w = x => (x.im || 7) - (byId().get(x.pre).film && !x.film ? 1 : 0), best = Math.max(...go.map(w)), x = go.filter(x => !x.im || w(x) >= best - .5).sort((a, b) => a.y - b.y)[0]; // первая по порядку, но не проходная
      return { old: x, s: f.s, v: M().predict(x).p, rest: l.filter(y => y !== x) }; }).filter(Boolean).sort((a, b) => b.v + b.s / 10 - a.v - a.s / 10);
  }
  // одна история — одна плитка: ближайшее крупно, остальные части внутри карточки
  const saga = q => byId().get(q.m.id)?.fam || q.m.id || q.x.of;
  function sort(cont) {
    const ready = cont.filter(past).sort((a, b) => a.x.d < b.x.d ? 1 : a.x.d > b.x.d ? -1 : 0), dated = [], later = [], had = new Map();
    const left = cont.filter(q => !past(q)).sort((a, b) => a.x.d && b.x.d ? 0 : a.x.d ? -1 : b.x.d ? 1 : (parseInt(a.x.id.slice(1)) || 0) - (parseInt(b.x.id.slice(1)) || 0));
    for (const q of ready) if (!had.has(saga(q))) { q.rest = []; had.set(saga(q), q); }
    for (const q of left) { const k = saga(q), h = had.get(k); q.rest = []; if (q.x.dp >= 10 && (!h || ready.includes(h))) { had.set(k, q); dated.push(q); } else if (h) h.rest.push(q); else { had.set(k, q); later.push(q); } }
    later.sort((a, b) => (a.x.d || '9') < (b.x.d || '9') ? -1 : (a.x.d || '9') > (b.x.d || '9') ? 1 : (b.m.s || 0) - (a.m.s || 0)); return { ready, dated, later };
  }
  // сериалы, которые снимают дальше, а дат ещё нет: такие же карточки, только собраны на месте
  const going = cont => [...run.values()].filter(q => q.on && byId().has(q.id) && !cont.some(c => c.x.of === q.id) && !P().skip['r' + q.id]).map(q => { const b = byId().get(q.id), x = { id: 'r' + q.id, src: 'tv', run: 1, self: 1, of: q.id, t: b.t, n: q.n, e: 1, d: '', dp: 0, g: b.g || [], k: b.k, film: false, toon: b.toon, kor: b.kor, c: b.c, p: '', url: q.url || '' }; own.set(x.id, x); return { x, m: { id: q.id, s: P().ratings[q.id]?.s || 0 } }; });
  // новый сезон вышел, а в каталоге вся история одной карточкой: «Адский рай», «Таксист». Отдельной плиткой, пока человек не отметит, что посмотрел
  const past = q => q.x.done || (q.x.d && gap(q.x.d) < 0);
  const landed = cont => [...run.values()].filter(q => q.ln > 1 && gap(q.ld) > -FRESH && gap(q.ld) <= 0 && byId().has(q.id) && !cont.some(c => past(c) && (c.x.of === q.id || (c.x.kin || []).includes(q.id) || (byId().get(q.id).fam && byId().get(c.x.of)?.fam === byId().get(q.id).fam)))).map(q => { const b = byId().get(q.id), end = q.le && q.le < iso(), x = { id: `n${q.ln}${q.id}`, src: 'tv', self: 1, new1: 1, of: q.id, t: b.t, n: q.ln < 60 ? q.ln : 0, e: 1, d: end ? q.le : q.ld, dp: 11, done: end ? 1 : 0, all: q.lc || 0, g: b.g || [], k: b.k, film: false, toon: b.toon, kor: b.kor, c: b.c, p: '', url: q.url || '' }; if (P().skip[x.id]) return null; own.set(x.id, x); return { x, m: { id: q.id, s: P().ratings[q.id]?.s || 0 } }; }).filter(Boolean);
  const plans = () => { const { cont, fresh } = split(), base = cont.filter(q => !q.x.new1 && !q.x.run), now = landed(base); return { cont: [...base, ...now, ...going([...base])], fresh }; };
  function draw() {
    if (!data) { app.innerHTML = `<section class="page soon"><h1>${fail ? 'Не загрузилось' : 'Собираю премьеры…'}</h1>${fail ? `<p>Список премьер не ответил.</p><div class="acts">${cta('Попробовать ещё раз', 'soonload')}</div>` : ''}</section>`; return; }
    const { cont, fresh } = plans(), { ready, dated, later } = sort(cont), before = missed(cont), at = new Map([...app.querySelectorAll('.soon .row')].map(r => [r.dataset.row, r.querySelector('.sns')?.scrollLeft || 0])), k = x => kind(x), L = type === 'all' ? TYPES.slice(1).flatMap(t => fresh.filter(q => k(q.x) === t[0]).slice(0, all ? 400 : t[0] === 'toon' ? 5 : TOP)) : fresh.filter(q => k(q.x) === type).slice(0, all ? 400 : 24);
    const total = type === 'all' ? fresh.length : fresh.filter(q => k(q.x) === type).length, by = new Map(); L.sort((a, b) => a.x.d < b.x.d ? -1 : a.x.d > b.x.d ? 1 : b.v - a.v); for (const q of L) { const key = q.x.d < iso() ? '0' : gap(q.x.d) < 15 ? '1' : q.x.d.slice(0, 7); by.set(key, [...(by.get(key) || []), q]); }
    const groups = []; for (const [key, l] of [...by].sort((a, b) => a[0] < b[0] ? -1 : 1)) { const g = groups.at(-1); if (g && key > '2' && g.a > '2' && g.l.length < 5) { g.z = key; g.l.push(...l); } else groups.push({ a: key, z: key, l: [...l] }); } // полупустые месяцы склеиваем
    const month = k => NOM[+k.slice(5) - 1], head = g => g.a === '0' ? 'Только что вышло' : g.a === '1' ? 'Ближайшие две недели' : month(g.a) + (g.a !== g.z ? ' — ' + month(g.z).toLowerCase() : '') + (gap(g.z + '-01') > 300 ? ' ' + g.z.slice(0, 4) : '');
    app.innerHTML = `<section class="page soon">${row('go', 'Сейчас смотрю', begun(), '<button class="sa" data-act="nowadd">Добавить сериал</button>')}${invite()}<h1>Твои продолжения</h1>${row('now', 'Уже можно смотреть', [...ready.map(big), ...before.map(old)])}${row('next', 'На подходе', dated.map(big))}${row('later', 'Точной даты пока нет', later.map(q => low(q)))}
      ${cont.length + before.length ? '' : '<p>У того, что ты отметил, продолжений в планах нет. Чем больше оценок, тем больше я смогу отследить.</p>'}
      <h1>Новое под твой вкус</h1><div class="ws">${TYPES.filter(t => t[0] === 'all' || fresh.some(q => k(q.x) === t[0])).map(t => chip(t[1], t[0] === type, 'soontype', t[0])).join('')}</div>
      ${groups.map(g => `<h3>${head(g)}</h3><div class="shelf">${g.l.map(small).join('')}</div>`).join('') || '<p>Здесь пока пусто.</p>'}
      ${total > L.length ? `<div class="acts"><button class="txt" data-act="soonall">Показать все: ${total}</button></div>` : ''}${stamp()}</section>`; app.querySelectorAll('.row').forEach(r => { r.querySelector('.sns').scrollLeft = at.get(r.dataset.row) || 0; }); ends(); tint(app);
  }
  // сериалы, которые продолжаются, но даты серий ещё не объявлены: спрашиваем TVmaze раз в сутки
  async function running() {
    const p = P(), key = p.id + touched(p).length; if (asked === key) return; asked = key; let mem = {}; try { mem = JSON.parse(localStorage.getItem(RUN)) || {}; } catch {}
    const L = touched(p).map(i => byId().get(i)).filter(x => x && !x.film && !x.rec && !(x.fam && cat().some(y => y.fam === x.fam && !y.film && !y.rec && y.pre === x.id)) && (p.ratings[x.id]?.s || 7) >= 6 && (x.id[0] === 's' || x.tt)).sort((a, b) => !!b.on - !!a.on || (p.ratings[b.id]?.s || 7) - (p.ratings[a.id]?.s || 7)).slice(0, 120); run = new Map(); let news = 0;
    const show = () => { news = 0; if (live() && !sheet.open) { const y = scrollY; draw(); scrollTo(0, y); } };
    for (const x of L) { let q = mem[x.id]; if (!q || Date.now() - q.at > 864e5) try { const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw r.status; return r.json(); }, s = /^s\d+$/.test(x.id) ? { id: x.id.slice(1) } : await get('https://api.tvmaze.com/lookup/shows?imdb=tt' + x.tt), f = await get(`https://api.tvmaze.com/shows/${s.id}?embed[]=seasons`), Z = f._embedded?.seasons || [], n = Z.filter(z => !z.premiereDate || z.premiereDate > iso()).map(z => z.number)[0], last = Z.filter(z => z.premiereDate && z.premiereDate <= iso()).at(-1); if (L.length > 9) await new Promise(r => setTimeout(r, 650)); q = mem[x.id] = { id: x.id, at: Date.now(), on: ['Running', 'In Development'].includes(f.status) || (f.status === 'To Be Determined' && !!n) ? 1 : 0, n: n || 0, url: f.url || '', ln: last?.number || 0, ld: last?.premiereDate || '', le: last?.endDate || '', lc: last?.episodeOrder || 0 }; } catch { continue; } run.set(x.id, q); if ((q.on || (q.ln > 1 && gap(q.ld) > -FRESH)) && ++news > 3) show(); } // показываем по мере ответов, а не через минуту всё разом
    try { localStorage.setItem(RUN, JSON.stringify(mem)); } catch {} if (run.size) show();
  }
  function open(id, from) {
    const x = own.get(id); if (!x) return; const p = P(), m = mine(x, p, new Map()), b = m && byId().get(m.id), f = face(x, m), g = x.d ? gap(x.d) : 0, kin = m ? plans().cont.filter(q => q.x.id !== id && !q.x.done && saga(q) === saga({ x, m })) : [], near = m || !x.f ? [] : M().because(x).filter(q => q.y >= 8 && byId().has(q.id)).slice(0, 2), what = [...(x.g || [])].slice(0, 3).join(', '), first = !m && x.of && !x.self ? base(x) : null;
    const date = x.done ? `Вышло целиком, закончилось ${when(x).toLowerCase()}` : !x.d ? x.run ? 'Продолжение будет, даты пока нет' : 'Анонсировали, даты пока нет' : x.dp === 9 ? `Обещают в ${x.d.slice(0, 4)} году` : x.dp === 10 ? `${when(x)}, точный день не назвали` : g < 0 ? `Уже вышло: ${when(x).toLowerCase()}` : `${when(x)}${g > 1 && g < 62 ? `, через ${pl(g, 'день', 'дня', 'дней')}` : ''}`;
    sheet.innerHTML = `<div class="sh film" data-still="${f.id}"><div class="hero" id="hero"><div class="hd">${from ? `<button class="txt" data-act="soon" data-v="${from}">Назад</button>` : ''}<button class="x" data-act="close">Закрыть</button></div><div><p class="slot">${date}</p><h2>${esc(name(x))}</h2><p class="gist"><b>${esc(what ? what[0] + what.slice(1).toLowerCase() : '')}</b><span>${esc([kindName(x).replace(/^./, c => c.toUpperCase()), !m ? '' : x.film ? 'новая часть' : part(x), x.new1 && x.all ? pl(x.all, 'серия', 'серии', 'серий') : '', x.net].filter((v, i, a) => v && v !== 'продолжение' && v.toLowerCase() !== a[0].toLowerCase() || i === 0).join(', '))}</span></p></div></div>
      <div class="shb">${x.p ? `<p class="pt">${esc(x.p)}</p>` : x.en ? `<p class="pt" lang="en">${esc(x.en)}</p>` : ''}
      ${b ? `<p>${b.id === x.of && x.self ? 'Ты это смотришь' : `Продолжает ${qt(b.t)}`}${m.s ? `, у тебя ${mark(m.s)}` : ''}.</p>` : first ? `<p>Продолжает ${qt(first.t)}, ты его не отмечал. <button class="txt" data-act="title" data-v="${first.id}">Открыть ${qt(first.t)}</button></p>` : near.length ? `<p>По жанрам похоже на ${near.map(q => qt(byId().get(q.id).t)).join(' и ')}, их ты оценил высоко. Процент посчитаю, когда выйдет.</p>` : ''}
      ${x.done && x.src !== 'tv' ? `<p>${x.dub ? 'Русская озвучка есть.' : 'Русской озвучки пока не видно.'}</p>` : ''}${x.by?.length || x.cast?.length ? `<p class="bill">${x.by?.length ? `<i>режиссёр</i> ${esc(x.by.join(', '))} ` : ''}${x.cast?.length ? `<i>в ролях</i> ${esc(x.cast.join(', '))}` : ''}</p>` : ''}
      ${x.tr ? `<div class="tvb"><button class="tv" data-act="play" data-v="${esc(x.tr)}"><img src="https://i.ytimg.com/vi/${esc(x.tr)}/hqdefault.jpg" alt="" onerror="this.remove()"><span>Трейлер</span></button></div>` : ''}
      <div class="acts">${link('https://www.youtube.com/results?search_query=' + encodeURIComponent([name(x), x.src === 'tv' && x.n > 1 ? x.n + ' сезон' : '', x.film ? x.y || '' : '', 'трейлер'].filter(Boolean).join(' ')), x.tr ? 'Трейлер на русском' : 'Найти трейлер')}${b ? `<button class="txt" data-act="title" data-v="${b.id}">Открыть ${qt(b.t)}</button>` : ''}${x.url ? link(x.url, x.src === 'anime' ? 'Shikimori' : 'TVmaze') : ''}<button class="txt" data-act="soonno" data-v="${x.id}">${x.done || x.new1 ? 'Уже посмотрел' : 'Не показывать'}</button></div>${b ? `<div id="mRem" class="mblk" data-rem="${b.id}"></div>` : ''}${kin.length ? `<h3>Ещё из этой истории</h3><div class="sns low">${kin.map(q => low(q, id)).join('')}</div>` : ''}</div></div>`;
    remind?.(b); $('#hero').prepend(frame(f)); tone(f).then(c => $('#hero')?.style.setProperty('--k', c.k)); tint(sheet); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  }
  addEventListener('resize', ends); app.addEventListener('scroll', e => { if (e.target.matches?.('.row .sns')) ends(); }, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => { if (!document.hidden && live()) load(); });
  return { find: id => own.get(id), items: async () => { if (!data) await load(); return [...own.values()]; }, view() { draw(); load(); if (data) running(); else job?.then(() => running()); }, act: {
    soon: v => open(v), soonin: v => open(...v.split('|')), soonmove: v => { const [k, d] = v.split('|'), e = app.querySelector(`[data-row="${k}"] .sns`), w = e.firstElementChild.offsetWidth + 6; e.scrollBy({ left: d * Math.max(1, Math.floor(e.clientWidth / w)) * w, behavior: 'smooth' }); }, soontype: v => { type = v; all = false; const y = scrollY; draw(); scrollTo(0, y); }, soonall: () => { all = true; const y = scrollY; draw(); scrollTo(0, y); }, soonload: () => { fail = false; draw(); load(); },
    soonno: async id => { await save([{ c: 'skip', k: id, v: { why: 'no', r: 'soon', at: Date.now() } }]); sheet.close(); toast('Убрал из «Скоро»'); const y = scrollY; draw(); scrollTo(0, y); } } };
}
