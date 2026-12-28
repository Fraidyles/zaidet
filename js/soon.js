// Вкладка «Скоро»: продолжения того, что человек смотрит, и новинки под его вкус. Список собирает tools/soon.py, личное считаем здесь.
import { prep, kind, kindName, watched, banned, mark } from './engine.js';
import { api } from './net.js';
const NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'], GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const iso = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), gap = d => Math.round((Date.parse(d) - Date.parse(iso())) / 864e5);
const far = d => gap(d) > 300 ? ' ' + d.slice(0, 4) : '';
// когда: точный день, месяц или только год
export const when = x => { if (!x.d) return 'Даты нет'; const [y, m, n] = x.d.split('-').map(Number), g = gap(x.d); return x.dp === 9 ? String(y) : x.dp === 10 ? NOM[m - 1] + far(x.d) : g === 0 ? 'Сегодня' : g === 1 ? 'Завтра' : g === -1 ? 'Вчера' : `${n} ${GEN[m - 1]}${far(x.d)}`; };
const TYPES = [['all', 'Всё'], ['film', 'Фильмы'], ['anime', 'Аниме'], ['series', 'Сериалы'], ['toon', 'Мультфильмы']], TOP = 10, RUN = 'zaidet-run';

// Признаков у невышедшего нет, поэтому берём средние по похожим жанрам своего раздела. На живых оценках для аниме и фильмов порядок почти как с настоящими признаками, а процент по ним обещать рано
const cos = (a, b) => { let c = 0; for (const g of a) if (b.includes(g)) c++; return c / Math.sqrt(a.length * b.length || 1); };
const memo = new Map();
function guess(x, cat) {
  const key = [kind(x), x.c, [...x.g].sort()].join('|'); if (memo.has(key)) return memo.get(key);
  const f = new Array(16).fill(0), k = kind(x); let w = 0;
  for (const y of cat) { if (kind(y) !== k) continue; const c = cos(x.g, y.g); if (c < .2 && x.g.length) continue; const q = (c || .1) ** 3 * (y.c === x.c ? 1 : .45) * (y.y < 2012 ? .5 : 1) * (.3 + (y.pop || 0) / 100); w += q; for (let i = 0; i < 16; i++) f[i] += q * y.f[i]; }
  const r = w ? f.map(v => v / w) : null; memo.set(key, r); return r;
}

export function soon({ app, sheet, P, M, byId, cat, esc, qt, cta, chip, poster, scene, frame, gist, tint, tone, toast, save, pl, player, live }) {
  const $ = s => document.querySelector(s); let data = null, own = new Map(), got = 0, job = null, type = 'all', all = false, fail = false, run = new Map(), asked = '', tries = 0;
  const base = x => byId().get(x.of), link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
  async function load() { // список на сервере обновляется сам; страница перечитывает его раз в час и когда к ней вернулись
    if (job || (data && Date.now() - got < 36e5)) return job; const was = data?.at;
    job = api('/api/soon').then(r => { got = Date.now(); fail = false; if (r.at === was) return; data = r; own = new Map(); for (const x of r.items) { const b = base(x), self = b && (x.src === 'tv' || x.of === x.id); x.g ||= []; x.film = !!x.film; x.sim = [];
      if (self) { x.self = 1; x.g = b.g; x.toon = b.toon; x.kor = b.kor; x.c = b.c; x.min = b.min; x.p = b.p || x.p; x.img = b.img || x.img; x.big = b.big || x.big; }
      const f = b?.f && Array.isArray(b.f) ? [...b.f] : guess(x, cat()); if (f) { x.f = f; x.sure = !!b; x.sc = 0; x.mv = undefined; prep([x]); if (x.film && x.k !== 'anime') x.mv = -.5; } own.set(x.id, x); } }).catch(() => { fail = true; }).finally(() => { job = null; const old = !data || Date.now() - Date.parse(data.at) > 22e6; if (old && tries++ < 8) setTimeout(() => { got = 0; if (live()) load(); }, 3e4); if (live() && (data?.at !== was || !data)) draw(); });
    return job;
  }
  // что человек уже смотрит: сама история или любая её часть
  function mine(x, p, fams) {
    const ids = [x.of, ...(x.kin || [])].filter(Boolean), on = ids.filter(i => watched(p, i) || p.watch[i]); if (!on.length && !(base(x)?.fam && fams.has(base(x).fam))) return null;
    const r = on.map(i => p.ratings[i]?.s).filter(Boolean); return { id: on[0] || x.of, s: r[0] || fams.get(base(x)?.fam) || 0 };
  }
  function split() {
    const p = P(), now = iso(), fams = new Map(), cont = [], fresh = []; for (const i of [...Object.keys(p.ratings), ...Object.keys(p.watch)]) { const b = byId().get(i); if (b?.fam) fams.set(b.fam, Math.max(fams.get(b.fam) || 0, p.ratings[i]?.s || 0)); }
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
  const face = (x, m) => x.film && x.tt ? x : byId().get(m?.id) || base(x) || x;
  const short = x => [kindName(x), ...x.g.slice(0, 2)].join(', ').toLowerCase().replace(/^./, c => c.toUpperCase());
  const big = ({ x, m }) => { const b = face(x, m); return `<button class="sn" data-act="soon" data-v="${x.id}" data-still="${b.id}">${scene(b)}<span><i>${x.done ? 'Вышло целиком' : x.d && gap(x.d) < 0 ? 'Уже вышло' : when(x)}</i><b>${esc(name(x))}</b><small>${esc(part(x))}</small></span></button>`; };
  const small = ({ x }) => `<button class="tile" data-act="soon" data-v="${x.id}" data-c="${x.id}">${poster(x)}<span class="tx"><i>${when(x)}</i><span>${esc(x.t)}<small>${esc(short(x))}</small></span></span></button>`;
  function stamp() {
    const at = Object.values(data.ok || {}).sort()[0] || data.at, h = (Date.now() - Date.parse(at)) / 36e5, t = new Date(at), clock = t.toTimeString().slice(0, 5);
    return `<p class="sub">${h > 72 ? `Даты давно не обновлялись, последний раз ${t.getDate()} ${GEN[t.getMonth()]}. ` : `Обновлено ${iso(t) === iso() ? 'сегодня' : gap(iso(t)) === -1 ? 'вчера' : `${t.getDate()} ${GEN[t.getMonth()]}`} в ${clock}. `}Даты: Shikimori, AniList, TVmaze, Википедия. Студии их иногда переносят.</p>`;
  }
  // одна история — одна плитка: ближайшее крупно, остальное строкой ниже
  function sort(cont) {
    const ready = cont.filter(q => q.x.done || (q.x.d && gap(q.x.d) < 0)).reverse(), dated = [], later = [], had = new Set();
    for (const q of cont) { if (ready.includes(q)) continue; const b = byId().get(q.m.id), k = b?.fam || q.x.of; if (q.x.dp >= 10 && !had.has(k)) { had.add(k); dated.push(q); } else later.push(q); } return { ready, dated, later };
  }
  function draw() {
    if (!data) { app.innerHTML = `<section class="page soon"><h1>${fail ? 'Не загрузилось' : 'Собираю премьеры…'}</h1>${fail ? `<p>Список премьер не ответил.</p><div class="acts">${cta('Попробовать ещё раз', 'soonload')}</div>` : ''}</section>`; return; }
    const { cont, fresh } = split(), { ready, dated, later } = sort(cont), k = x => kind(x), L = type === 'all' ? TYPES.slice(1).flatMap(t => fresh.filter(q => k(q.x) === t[0]).slice(0, all ? 400 : t[0] === 'toon' ? 5 : TOP)) : fresh.filter(q => k(q.x) === type).slice(0, all ? 400 : 24);
    const total = type === 'all' ? fresh.length : fresh.filter(q => k(q.x) === type).length, by = new Map(); L.sort((a, b) => a.x.d < b.x.d ? -1 : a.x.d > b.x.d ? 1 : b.v - a.v); for (const q of L) { const key = q.x.d < iso() ? '0' : gap(q.x.d) < 15 ? '1' : q.x.d.slice(0, 7); by.set(key, [...(by.get(key) || []), q]); }
    const groups = []; for (const [key, l] of [...by].sort((a, b) => a[0] < b[0] ? -1 : 1)) { const g = groups.at(-1); if (g && key > '2' && g.a > '2' && g.l.length < 5) { g.z = key; g.l.push(...l); } else groups.push({ a: key, z: key, l: [...l] }); } // полупустые месяцы склеиваем
    const month = k => NOM[+k.slice(5) - 1], head = g => g.a === '0' ? 'Только что вышло' : g.a === '1' ? 'Ближайшие две недели' : month(g.a) + (g.a !== g.z ? ' — ' + month(g.z).toLowerCase() : '') + (gap(g.z + '-01') > 300 ? ' ' + g.z.slice(0, 4) : '');
    const run_ = [...run.values()].filter(q => q.on && !cont.some(c => c.x.of === q.id) && byId().has(q.id));
    app.innerHTML = `<section class="page soon"><h1>Твои продолжения</h1>${ready.length ? `<h3>Уже можно смотреть</h3><div class="sns">${ready.map(big).join('')}</div>` : ''}${dated.length ? `${ready.length ? '<h3>На подходе</h3>' : ''}<div class="sns">${dated.map(big).join('')}</div>` : ready.length ? '' : `<p>${cont.length ? 'Точных дат пока нет.' : 'У того, что ты отметил, продолжений в планах нет. Чем больше оценок, тем больше я смогу отследить.'}</p>`}
      ${later.length || run_.length ? `<div class="wait"><h3>Позже или пока без даты</h3><ul>${later.map(({ x }) => `<li><button class="txt" data-act="soon" data-v="${x.id}">${esc(name(x))}</button> <span>${[cutn(x) ? part(x) : '', x.d ? when(x).toLowerCase() : ''].filter(Boolean).join(', ')}</span></li>`).join('')}${run_.map(q => `<li><button class="txt" data-act="title" data-v="${q.id}">${esc(byId().get(q.id).t)}</button> <span>${q.n ? q.n + ' сезон' : 'снимают дальше'}</span></li>`).join('')}</ul></div>` : ''}
      <h1>Новое под твой вкус</h1><div class="ws">${TYPES.filter(t => t[0] === 'all' || fresh.some(q => k(q.x) === t[0])).map(t => chip(t[1], t[0] === type, 'soontype', t[0])).join('')}</div>
      ${groups.map(g => `<h3>${head(g)}</h3><div class="shelf">${g.l.map(small).join('')}</div>`).join('') || '<p>Здесь пока пусто.</p>'}
      ${total > L.length ? `<div class="acts"><button class="txt" data-act="soonall">Показать все: ${total}</button></div>` : ''}${stamp()}</section>`; tint(app);
  }
  // сериалы, которые продолжаются, но даты серий ещё не объявлены: спрашиваем TVmaze раз в сутки
  async function running() {
    const p = P(), key = p.id + Object.keys(p.ratings).length; if (asked === key) return; asked = key; let mem = {}; try { mem = JSON.parse(localStorage.getItem(RUN)) || {}; } catch {}
    const L = Object.keys(p.ratings).map(i => byId().get(i)).filter(x => x && !x.film && x.k !== 'anime' && x.on && (p.ratings[x.id].s || 7) >= 6 && (x.id[0] === 's' || x.tt)).slice(0, 40); run = new Map();
    for (const x of L) { let q = mem[x.id]; if (!q || Date.now() - q.at > 864e5) try { const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw r.status; return r.json(); }, s = /^s\d+$/.test(x.id) ? { id: x.id.slice(1) } : await get('https://api.tvmaze.com/lookup/shows?imdb=tt' + x.tt), f = await get(`https://api.tvmaze.com/shows/${s.id}?embed[]=seasons`), n = (f._embedded?.seasons || []).filter(z => !z.premiereDate || z.premiereDate > iso()).map(z => z.number)[0]; q = mem[x.id] = { id: x.id, at: Date.now(), on: ['Running', 'In Development'].includes(f.status) || (f.status === 'To Be Determined' && !!n) ? 1 : 0, n: n || 0 }; } catch { continue; } run.set(x.id, q); }
    try { localStorage.setItem(RUN, JSON.stringify(mem)); } catch {} if (live() && [...run.values()].some(q => q.on)) { const y = scrollY; draw(); scrollTo(0, y); }
  }
  function open(id) {
    const x = own.get(id); if (!x) return; const p = P(), m = mine(x, p, new Map()), b = m && byId().get(m.id), f = face(x, m), g = x.d ? gap(x.d) : 0, near = m || !x.f ? [] : M().because(x).filter(q => q.y >= 8 && byId().has(q.id)).slice(0, 2), what = [...(x.g || [])].slice(0, 3).join(', '), first = !m && x.of && !x.self ? base(x) : null;
    const date = x.done ? `Вышло целиком, закончилось ${when(x).toLowerCase()}` : !x.d ? 'Анонсировали, даты пока нет' : x.dp === 9 ? `Обещают в ${x.d.slice(0, 4)} году` : x.dp === 10 ? `${when(x)}, точный день не назвали` : g < 0 ? `Уже вышло: ${when(x).toLowerCase()}` : `${when(x)}${g > 1 && g < 62 ? `, через ${pl(g, 'день', 'дня', 'дней')}` : ''}`;
    sheet.innerHTML = `<div class="sh film" data-still="${f.id}"><div class="hero" id="hero"><div class="hd"><button class="x" data-act="close">Закрыть</button></div><div><p class="slot">${date}</p><h2>${esc(name(x))}</h2><p class="gist"><b>${esc(what ? what[0] + what.slice(1).toLowerCase() : '')}</b><span>${esc([kindName(x).replace(/^./, c => c.toUpperCase()), !m ? '' : x.film ? 'новая часть' : part(x), x.net].filter((v, i, a) => v && v !== 'продолжение' && v.toLowerCase() !== a[0].toLowerCase() || i === 0).join(', '))}</span></p></div></div>
      <div class="shb">${x.p ? `<p class="pt">${esc(x.p)}</p>` : x.en ? `<p class="pt" lang="en">${esc(x.en)}</p>` : ''}
      ${b ? `<p>${b.id === x.of && x.self ? 'Ты это смотришь' : `Продолжает ${qt(b.t)}`}${m.s ? `, у тебя ${mark(m.s)}` : ''}.</p>` : first ? `<p>Продолжает ${qt(first.t)}, ты его не отмечал. <button class="txt" data-act="title" data-v="${first.id}">Открыть ${qt(first.t)}</button></p>` : near.length ? `<p>По жанрам похоже на ${near.map(q => qt(byId().get(q.id).t)).join(' и ')}, их ты оценил высоко. Процент посчитаю, когда выйдет.</p>` : ''}
      ${x.done ? `<p>${x.dub ? 'Русская озвучка есть.' : 'Русской озвучки пока не видно.'}</p>` : ''}${x.by?.length || x.cast?.length ? `<p class="bill">${x.by?.length ? `<i>режиссёр</i> ${esc(x.by.join(', '))} ` : ''}${x.cast?.length ? `<i>в ролях</i> ${esc(x.cast.join(', '))}` : ''}</p>` : ''}
      ${x.tr ? `<div class="tvb"><button class="tv" data-act="play" data-v="${esc(x.tr)}"><img src="https://i.ytimg.com/vi/${esc(x.tr)}/hqdefault.jpg" alt="" onerror="this.remove()"><span>Трейлер</span></button></div>` : ''}
      <div class="acts">${link('https://www.youtube.com/results?search_query=' + encodeURIComponent([name(x), x.src === 'tv' && x.n > 1 ? x.n + ' сезон' : '', x.film ? x.y || '' : '', 'трейлер'].filter(Boolean).join(' ')), x.tr ? 'Трейлер на русском' : 'Найти трейлер')}${b ? `<button class="txt" data-act="title" data-v="${b.id}">Открыть ${qt(b.t)}</button>` : ''}${x.url ? link(x.url, x.src === 'anime' ? 'Shikimori' : 'TVmaze') : ''}<button class="txt" data-act="soonno" data-v="${x.id}">${x.done ? 'Уже посмотрел' : 'Не показывать'}</button></div></div></div>`;
    $('#hero').prepend(frame(f)); tone(f).then(c => $('#hero')?.style.setProperty('--k', c.k)); tint(sheet); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && live()) load(); });
  return { find: id => own.get(id), view() { draw(); load(); if (data) running(); else job?.then(() => running()); }, act: {
    soon: open, soontype: v => { type = v; all = false; const y = scrollY; draw(); scrollTo(0, y); }, soonall: () => { all = true; const y = scrollY; draw(); scrollTo(0, y); }, soonload: () => { fail = false; draw(); load(); },
    soonno: async id => { await save([{ c: 'skip', k: id, v: { why: 'no', r: 'soon', at: Date.now() } }]); sheet.close(); toast('Убрал из «Скоро»'); const y = scrollY; draw(); scrollTo(0, y); } } };
}
