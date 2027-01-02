// Версия по ссылке: сервера нет. База лежит рядом файлами, оценки — в браузере, подробности карточки страница берёт у источников сама.
import { CONFIG } from './firebase.js';
import { sane, work } from './play/source.js';
export const WEB = true;
const KEY = 'zaidet-state', EXTRA = 'zaidet-custom', PARTS = 256;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const safe = u => /^https:\/\//.test(u || '') ? u.replace(/[()'"\s<>\\]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')) : '';
export const know = (c, t, more) => { if (!more) items = new Map(); for (const x of c) items.set(x.id, x); told = t; };
export const pic = (x, size) => safe(size === 'b' ? x.big || x.img : x.img);
// фото человека: короткий адрес из сборки → полный, как snap в more.py
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
export const face = u => { const c = /^c:([0-9a-f]\/[0-9a-f]{2})\/([^/\\?#]+)$/.exec(u || ''), t = /^t:(\d+\/\d+)$/.exec(u || ''); return c ? `https://thumb.wikimedia.org/wikipedia/commons/thumb/${c[1]}/${enc(c[2])}/330px-${enc(c[2])}` : t ? `https://static.tvmaze.com/uploads/images/medium_portrait/${t[1]}.jpg` : safe(u); };
export const cover = v => `https://i.ytimg.com/vi/${encodeURIComponent(v)}/maxresdefault.jpg`;
export const extra = (x, d, n) => safe([...d.cast.map(c => c.i), ...d.shots.flatMap(s => [s.s, s.b]), d.trailer ? `https://i.ytimg.com/vi/${d.trailer.id}/hqdefault.jpg` : ''][n]);

// Отпечаток сборки. Хостинг отдаёт старые файлы из кеша минут двадцать, раньше перезагружаться бесполезно
export const version = async () => { const r = await fetch('ver.json', { cache: 'no-store' }); if (!r.ok) return ''; const d = await r.json(); return Date.now() - d.at > 15e5 ? d.v : ''; };
const state = () => read(KEY, { rev: 0, profiles: {} }), LISTS = ['ratings', 'pairs', 'traits', 'watch', 'skip', 'nodub', 'meta', 'play'];
let items, told, have; // items — база, чтобы искать тайтл по номеру; told — ссылки и описания к ней пришли; have — в каких частях есть источники видео
// Источники видео. Сначала витрина в Firebase: администратор что-то отключил, и у всех это пропало сразу, без новой публикации. Не ответила или ещё не включена — копия из последней сборки
const SHOP = CONFIG ? `https://firestore.googleapis.com/v1/projects/${CONFIG.projectId}/databases/(default)/documents/play/` : '';
const doc = async n => { const r = await fetch(SHOP + n, { signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return JSON.parse((await r.json()).fields.data.stringValue); };
const copy = async n => { const r = await fetch(`data/play/${n}.json`); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const shop = async () => { try { if (SHOP) return { live: (await doc('have')).v }; } catch {} return copy('have'); };
export async function api(path, body) {
  const s = state();
  if (/^\/api\/(base|text|rest|tail)/.test(path)) { const r = await fetch(`data/${path.slice(5, 9)}.json`, path.endsWith('?again') ? { cache: 'reload' } : {}); if (!r.ok) throw new Error('База не загрузилась'); return r.json(); }
  if (path === '/api/people') { const r = await fetch('data/people.json'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  if (path === '/api/frames') { const r = await fetch('data/frames.json'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  if (path === '/api/clips') { const r = await fetch('data/clips.json'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  if (path === '/api/remind') { const r = await fetch('data/remind.json'); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  if (path === '/api/soon') { // свежий список кладёт GitHub Actions в ветку soon, рядом лежит запасной из последней сборки
    const [a, b] = await Promise.allSettled(['https://raw.githubusercontent.com/Fraidyles/zaidet/soon/soon.json', 'data/soon.json'].map(async u => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }));
    const L = [a, b].filter(q => q.value?.items?.length).map(q => q.value).sort((p, q) => p.at < q.at ? 1 : -1); if (!L.length) throw new Error('премьеры не загрузились'); return L[0];
  }
  if (path === '/api/state') return { ...s, customRev: read(EXTRA, []).length };
  if (path === '/api/custom') { const c = read(EXTRA, []); if (!body) return c; const n = [...c.filter(x => x.id !== body.id), body]; write(EXTRA, n); return { ok: 1, customRev: n.length }; }
  if (path === '/api/profile') { const pid = 'p' + (Math.max(0, ...Object.keys(s.profiles).map(k => +k.slice(1))) + 1); s.profiles[pid] = { id: pid, name: String(body.name).trim().slice(0, 24), ...Object.fromEntries(LISTS.map(k => [k, {}])) }; s.rev++; write(KEY, s); navigator.storage?.persist?.(); return { rev: s.rev, pid, profile: s.profiles[pid] }; }
  if (path === '/api/set') { const p = s.profiles[body.pid]; for (const o of body.ops) { p[o.c] ??= {}; if (o.v === null) delete p[o.c][o.k]; else p[o.c][o.k] = o.v; } s.rev++; write(KEY, s); return { rev: s.rev, pid: body.pid, profile: p }; }
  if (path.startsWith('/api/play/')) { // лежат частями: скачиваем одну, и только если в ней что-то есть
    const id = path.slice(10), n = part(id); if (id === 'pull') { have = null; return {}; } if (id === 'file') return { moved: true }; have ??= shop().catch(e => { have = null; throw e; }); const { live, have: H, titles } = await have;
    if (id === 'titles') return (live ? live.titles ? Object.values(await doc('titles')) : [] : titles || []).filter(work);
    return ((live ? live[n] ? await doc(n) : {} : H.includes(n) ? await copy(n) : {})[id] || []).filter(sane);
  }
  if (path.startsWith('/api/plot/')) { const r = await fetch(`data/plot/${path.slice(10)}.json`); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }
  if (path.startsWith('/api/like/')) { const id = path.slice(10), r = await fetch(`data/like/${part(id)}.json`); return r.ok ? (await r.json())[id] || [] : []; }
  if (path.startsWith('/api/man/')) { const [n, bio] = path.slice(9).split('/'), v = await person(+n); return bio ? about(v) : v; }
  if (path.startsWith('/api/find?q=')) return find(decodeURIComponent(path.slice(12)));
  if (path.startsWith('/api/more/')) { const id = path.slice(10); await told; const x = items?.get(id) || read(EXTRA, []).find(q => q.id === id); if (!x) throw new Error('нет такого тайтла'); return more(x); }
  throw new Error('не умею: ' + path);
}
// копия вкуса: перенести на другое устройство или сохранить на всякий случай
export const dump = () => JSON.stringify({ zaidet: 1, state: state(), custom: read(EXTRA, []) });
export function restore(text) {
  const d = JSON.parse(text); if (d?.zaidet !== 1 || typeof d.state?.profiles !== 'object') throw new Error('не та копия'); const P = {};
  for (const [k, p] of Object.entries(d.state.profiles)) if (/^p\d+$/.test(k) && p && typeof p.name === 'string') P[k] = { id: k, name: p.name.slice(0, 24), ...Object.fromEntries(LISTS.map(l => [l, p[l] && typeof p[l] === 'object' ? p[l] : {}])) };
  if (!Object.keys(P).length) throw new Error('пустая копия'); write(KEY, { rev: (state().rev || 0) + 1, profiles: P }); if (Array.isArray(d.custom)) write(EXTRA, d.custom.filter(x => /^[a-z]\w{1,20}$/.test(x?.id) && Array.isArray(x.f)));
}

// ——— источники ———
const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(url, body) {
  for (const w of [1000, 2500, 0]) {
    const r = await fetch(url, { signal: AbortSignal.timeout(12000), ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    if (r.status === 429 && w) { await wait(w); continue; } if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { code: r.status }); return r.json();
  }
}
const wiki = p => get('https://ru.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', ...p }));
const plain = h => { const e = new DOMParser().parseFromString(h || '', 'text/html'); return (e.body.textContent || '').trim(); };
const part = (id, n = PARTS) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % n;
const story = async id => { const r = await fetch(`data/story/${part(id)}.json`); return r.ok ? (await r.json())[id] : null; };
async function faces(names) {
  names = [...new Set(names.filter(Boolean))].slice(0, 40); if (!names.length) return {};
  const q = (await wiki({ titles: names.join('|'), prop: 'pageimages', piprop: 'thumbnail', pithumbsize: 330, pilimit: 50, redirects: 1 })).query || {}, mv = Object.fromEntries([...(q.normalized || []), ...(q.redirects || [])].map(r => [r.from, r.to])), im = Object.fromEntries(Object.values(q.pages || {}).filter(p => p.thumbnail).map(p => [p.title, p.thumbnail.source]));
  return Object.fromEntries(names.map(n => { const a = mv[n] || n, b = mv[a] || a; return [n, im[b]]; }).filter(a => a[1] && !/\.svg/i.test(a[1])));
}

// ——— трейлеры: те же правила, что в more.py ———
const TRAILER = /trailer|трейлер|teaser|тизер|(^|[^a-z])pv([^a-z]|$)|promo|промо|予告|예고|bande.annonce|preview/i, BAD = /blu-?ray|(^|[^a-z])dvd([^a-z]|$)|比較|(^|[^a-z])box([^a-z]|$)/i;
const season = t => { const m = /(?:season|series|staffel|сезон)\s*(\d+)|(\d+)(?:-?й)?\s*сезон/i.exec(t.replace(/\bone\b/ig, '1').replace(/\btwo\b/ig, '2')), n = m ? +(m[1] || m[2]) : 0; return n < 60 ? n : 0; };
async function alive(v) { try { const o = await get('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + v)); return { id: v, t: o.title || '', by: o.author_name || '', u: o.author_url || '' }; } catch (e) { if ([400, 401, 403, 404].includes(e.code)) return null; throw e; } }
function best(L, film) {
  const score = v => { const t = v.t.toLowerCase(); return (film ? 0 : Math.max(0, season(t) - 1) * 3) + 2 * /dvd|blu-?ray|re-?release|reissue|anniversary|imax|\bads?\b|spot|promo|preview/.test(t) + /teaser|тизер/.test(t) - /official|официальн|main trailer/.test(t) - 2 * /[а-яё]{4}/.test(t); };
  const v = L.filter(q => q && TRAILER.test(q.t) && q.by !== 'YouTube Movies').sort((a, b) => score(a) - score(b))[0]; if (!v) return null; const n = film ? 0 : season(v.t); return n > 1 ? { ...v, s: n } : v;
}
const YT = /^[\w-]{11}$/;
async function trailer(imdb, film, yt, run) {
  const look = async ids => (await Promise.all(ids.map(v => run('YouTube', () => alive(v))))).filter(Boolean), own = look(yt); let a = null, words = '';
  if (/^tt\d+$/.test(imdb || '')) {
    const meta = (await run('Cinemeta', () => get(`https://v3-cinemeta.strem.io/meta/${film ? 'movie' : 'series'}/${imdb}.json`)))?.meta; words = meta?.description || '';
    a = best(await look((meta?.trailers || []).map(v => v.source).filter(v => YT.test(v || '')).slice(0, 5)), film);
    if (!a || a.s) { const k = await run('KinoCheck', () => get(`https://api.kinocheck.com/${film ? 'movies' : 'shows'}?imdb_id=${imdb}&language=en`).catch(e => { if (e.code === 404) return null; throw e; })), b = k && best(await look([...new Set([k.trailer, ...(k.videos || []).filter(v => (v.categories || []).includes('Trailer'))].map(v => v?.youtube_video_id).filter(v => YT.test(v || '')))].slice(0, 3)), film); a = [a, b].filter(Boolean).sort((p, q) => (p.s || 0) - (q.s || 0))[0] || null; }
  }
  return [a || best(await own, film), await own, words]; // words — короткое описание на английском, когда русского нет
}
function cut(ps, lim) { const s = ps.join(' '); if (s.length <= lim) return s; const e = [...s.matchAll(/[.!?…]["»)]?(?=\s+["«(]?[А-ЯЁA-Z])/g)].map(m => m.index + m[0].length).filter(i => i <= lim && !/[А-ЯЁA-Z]\.$/.test(s.slice(0, i))).at(-1); return e > 90 ? s.slice(0, e) : s.slice(0, s.lastIndexOf(' ', lim)).replace(/[ ,;:—]+$/, '') + '…'; }

// Канал студии? Название может поставить кто угодно, поэтому «Мосфильм» сверяем по адресу: mosfilm.ru ссылается только на этот канал
const studio = v => /мосфильм|mosfilm/i.test(v.by) ? v.u === 'https://www.youtube.com/@MosfilmRuOfficial' : /ленфильм|lenfilm|союзмульт|soyuzmult|студи[яи] горького|gorky/i.test(v.by);
const HOLD = ['fQ200437']; // «Сталкер»: студия пока не ответила, можно ли показывать на других сайтах
async function live(x, run) {
  const film = !!x.film, b = await run('Описание', () => story(x.id)) || {}, tv = b.tv ?? (/^s\d+$/.test(x.id) ? x.id.slice(1) : b.tm || ''); // tv — когда номер в TVmaze чужой
 
  const tq = tv ? run('TVmaze', () => get(`https://api.tvmaze.com/shows/${tv}?embed[]=cast&embed[]=crew&embed[]=images`)) : null, ownYt = [...new Set(b.yt || [])].filter(v => YT.test(v)).slice(0, 4);
  const early = b.im ? trailer(b.im, film, ownYt, run) : null, t = await tq || {}, emb = t._embedded || {}, [tr, L, words] = await (early || trailer(t.externals?.imdb, film, ownYt, run));
  const tc = (emb.cast || []).map(a => ({ n: a.person.name, l: '', r: a.character?.name || '', i: a.person.image?.medium || '' })); let c = b.cast || [];
  if (!(c.length > 2 && c.slice(0, 12).filter(a => a.r).length > 2) && tc.length > 2 && c.length < 3) c = tc;
  c = [...new Map(c.map(a => [a.n, a])).values()].slice(0, 12); const ph = await run('Википедия', () => faces(c.filter(a => !a.i).map(a => a.l))) || {};
  const whole = film && !HOLD.includes(x.id) && L.find(v => !TRAILER.test(v.t) && studio(v));
  const creators = (emb.crew || []).filter(a => a.type === 'Creator').map(a => a.person.name).slice(0, 3), about = b.about || b.lead || '', en = about ? '' : plain(t.summary) || words;
  return { about, full: b.about && (b.full || []).reduce((n, a) => n + (a.p || '').length, 0) > about.length + 40 ? b.full : [], spoil: true, en,
    src: b.t ? { t: 'Википедия', u: 'https://ru.wikipedia.org/wiki/' + encodeURIComponent(b.t.replace(/ /g, '_')) } : t.url ? { t: 'TVmaze', u: t.url } : b.im ? { t: 'IMDb', u: `https://www.imdb.com/title/${b.im}/` } : null, castT: x.toon ? 'Кто озвучивал' : 'В ролях', castS: '',
    cast: c.map(a => ({ n: a.n, r: a.r, i: a.i || ph[a.l] || '' })), crew: b.crew?.length ? b.crew : creators.length ? [['Создатель', creators.join(', ')]] : [], trailer: tr, video: whole ? [{ id: whole.id, t: whole.t, kind: 'full' }] : [],
    shots: (emb.images || []).filter(a => a.type === 'background' && a.resolutions?.medium).slice(0, 9).map(a => ({ s: a.resolutions.medium.url, b: a.resolutions.original.url })) };
}

const ROLE = { 'Режиссёр': 'Режиссёр', 'Автор оригинала': 'Автор оригинала', 'Композитор': 'Композитор', 'Музыка': 'Композитор', 'Сценарий': 'Сценарий', 'Компоновка серий': 'Сценарий' };
async function anime(x, run) {
  const i = x.id.slice(1), key = n => (n || '').toLowerCase().replace(/ou(?![a-z])|oo/g, 'o').replace(/uu/g, 'u').replace(/[^a-z ]/g, '').split(/\s+/).filter(w => w.length > 1).sort().join(' ');
  const ask = async q => (await get('https://shikimori.io/api/graphql', { query: `{${q}}` })).data || {}, one = async f => (await ask(`animes(ids:"${i}",limit:1){${f}}`)).animes?.[0];
  const MAIN = 'description videos{name kind url} studios{name} screenshots{x332Url originalUrl}', who = p => `characterRoles{rolesEn character{id name russian${p}}}`, MEN = 'personRoles{rolesRu person{russian name}}';
  const shiki = async () => { const s = await one([MAIN, who(' poster{mainUrl}'), MEN].join(' ')); if (s) return s; const L = await Promise.all([MAIN, who(''), MEN].map(one)); if (!L.some(Boolean)) throw new Error('пусто'); return Object.assign({}, ...L); }; // у «Ван-Писа» полторы тысячи героев, целиком Shikimori такое не отдаёт: берём частями, портреты — потом и только нужные
  const [s0, a0] = await Promise.all([run('Shikimori', shiki),
    run('AniList', async () => (await get('https://graphql.anilist.co', { query: 'query($i:Int){Media(idMal:$i,type:ANIME){trailer{id site} characters(sort:[ROLE,RELEVANCE],perPage:25){edges{node{name{full}} voiceActors(language:JAPANESE){name{full}}}}}}', variables: { i: +i } })).data?.Media)]), s = s0 || {}, a = a0 || {};
  const order = new Map((a.characters?.edges || []).map((e, n) => [key(e.node.name.full), [n, e.voiceActors?.[0]?.name.full || '']]));
  const place = n => { const k = key(n), w = new Set(k.split(' ').filter(q => q.length > 2)); if (order.has(k)) return order.get(k); let hit = [99, '']; if (w.size) for (const [o, v] of order) { const O = new Set(o.split(' ')); if (([...w].every(q => O.has(q)) || [...O].every(q => w.has(q))) && v[0] < hit[0]) hit = v; } return hit; };
  const top = (s.characterRoles || []).map(c => [c, !c.rolesEn.includes('Main'), place(c.character.name)[0]]).sort((p, q) => p[1] - q[1] || p[2] - q[2]).map(q => q[0]).slice(0, 12);
  if (top.length && !('poster' in top[0].character)) { const F = new Map((await run('портреты', async () => (await ask(`characters(ids:"${top.map(c => c.character.id).join(',')}",limit:12){id poster{mainUrl}}`)).characters) || []).map(c => [String(c.id), c.poster])); for (const c of top) c.character.poster = F.get(String(c.character.id)); }
  const seyu = async c => { const v = place(c.name)[1]; if (!v) return ''; const L = (await get('https://shikimori.io/api/characters/' + c.id)).seyu || [], p = L.find(q => key(q.name) === key(v)); return p ? p.russian || p.name : v; };
  const vid = [...new Map((s.videos || []).map(v => [/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/.exec(v.url || '')?.[1], v]).filter(v => v[0]).reverse()).entries()].reverse().map(([id, v]) => ({ id, k: v.kind, t: v.name || '' }));
  const rank = v => 2 * !/трейлер|trailer/i.test(v.t) + /cm([^a-z]|$)|season 2|2 сезон|2nd/i.test(v.t), cand = [...vid.filter(v => v.k === 'pv').sort((p, q) => rank(p) - rank(q)).map(v => v.id).slice(0, 3), ...(a.trailer?.site === 'youtube' && a.trailer.id ? [a.trailer.id.trim()] : [])];
  const ops = vid.filter(v => v.k === 'op' || v.k === 'ed').sort((p, q) => p.t.localeCompare(q.t)), songs = [...ops.filter(v => v.k === 'op').slice(0, 1), ...ops.filter(v => v.k === 'ed').slice(0, 1)];
  const [voices, tv, sv] = await Promise.all([Promise.all(top.slice(0, 8).map(c => run('сэйю', () => seyu(c.character)))), Promise.all(cand.map(v => run('YouTube', () => alive(v)))), Promise.all(songs.map(v => run('YouTube', () => alive(v.id))))]);
  const staff = {}; for (const p of s.personRoles || []) for (const r of p.rolesRu) if (ROLE[r]) (staff[ROLE[r]] ??= new Set()).add(p.person.russian || p.person.name);
  const ps = (s.description || '').replace(/\[spoiler[^\]]*\][\s\S]*?\[\/spoiler\]/g, '').split(/\r?\n|\[br\]/).map(p => p.replace(/\[\/?[a-z*][^\]]*\]|<[^>]+>|\[\[|\]\]/g, '').trim()).filter(Boolean), about = cut(ps, 700);
  return { about, full: ps.join(' ').length > about.length + 20 ? ps.map(p => ({ p })) : [], spoil: false, src: { t: 'Shikimori', u: 'https://shikimori.io/animes/' + i }, castT: 'Герои', castS: 'голос: ',
    cast: top.map((c, n) => ({ n: c.character.russian || c.character.name, r: voices[n] || place(c.character.name)[1], i: c.character.poster?.mainUrl || '' })), trailer: tv.find(v => v && !BAD.test(v.t)) || null, video: songs.filter((v, n) => sv[n]).map(v => ({ id: v.id, t: v.t, kind: v.k })),
    crew: [...['Режиссёр', 'Автор оригинала', 'Сценарий', 'Композитор'].filter(k => staff[k]).map(k => [k, [...staff[k]].slice(0, 3).join(', ')]), ...(s.studios?.length ? [['Студия', s.studios.slice(0, 3).map(q => q.name).join(', ')]] : [])], shots: (s.screenshots || []).slice(0, 9).map(q => ({ s: q.x332Url, b: q.originalUrl })) };
}
async function more(x) {
  const err = [], run = async (name, f) => { try { return await f(); } catch (e) { err.push(name + ': ' + (e.code || e.name)); return null; } };
  const [d, c] = await Promise.all([(/^a\d+$/.test(x.id) ? anime : live)(x, run), run('Каст', () => cast(x.id))]); return { ...credit(d, c), err };
}
// ——— полный каст и страницы людей: всё собрано заранее (tools/credits.py), лежит частями. Правила те же, что credit и brief в more.py ———
const MEN = 2048, CAST = 1024, keep = new Map(), bit = u => { if (!keep.has(u)) keep.set(u, get(u).catch(e => { keep.delete(u); if (e.code === 404) return {}; throw e; })); return keep.get(u); };
const cast = async id => (await bit(`data/cast/${part(id, CAST)}.json`))[id] || null, person = async n => { const v = (await bit(`data/man/${n % MEN}.json`))[n]; if (!v) throw new Error('нет такого человека'); return v; };
const same = n => (n || '').toLowerCase().replace(/ё/g, 'е').replace(/э/g, 'е').split(/[^a-zа-я]+/).filter(Boolean).sort().join(' '), MADE = { 'Режиссёр': 'd', 'Создатель': 'c', 'Автор оригинала': 'c', 'Сценарий': 'w' };
function credit(d, c) {
  if (!c) return d; const who = new Map([...'dcw'].flatMap(k => c[k] || []).map(([n, h]) => [same(n), h])); d = { ...d };
  if (d.castT === 'Герои') { const v = new Map([...c.cast].reverse().flatMap(a => [a[0], a[5]].filter(Boolean).map(n => [same(n), a[2]]))); d.cast = d.cast.map(a => v.has(same(a.r)) ? { ...a, h: v.get(same(a.r)) } : a); }
  else if (c.cast.length >= Math.min(3, d.cast.length)) d.cast = c.cast.map(a => ({ n: a[0], r: a[1] + (a[4] && d.castT === 'В ролях' ? ' (голос)' : ''), i: face(a[3]), f: a[3], h: a[2] }));
  const own = new Set(d.crew.map(a => a[0])), order = ['Режиссёр', 'Создатель', 'Автор оригинала', 'Сценарий', 'Композитор', 'Студия'], at = k => order.includes(k) ? order.indexOf(k) : 9;
  const crew = d.crew.map(([k, v]) => { const L = c[MADE[k]] || [], M = v.split(', ').map(n => [n, who.get(same(n)) ?? null]); return M.some(a => a[1] != null) ? [k, v, M] : L.length ? [k, L.map(a => a[0]).join(', '), L] : [k, v]; });
  for (const [k, z] of [['Режиссёр', 'd'], ['Создатель', 'c'], ['Сценарий', 'w']]) if (!own.has(k) && c[z]?.length && !(k === 'Создатель' && own.has('Автор оригинала'))) crew.push([k, c[z].map(a => a[0]).join(', '), c[z]]);
  d.crew = crew.sort((a, b) => at(a[0]) - at(b[0])); return d;
}
async function about(v) { // вступление статьи без скобок: даты и английское имя на странице уже есть
  if (!v.w) return { t: '' }; const s = Object.values((await wiki({ titles: v.w, prop: 'extracts', exintro: 1, explaintext: 1, redirects: 1 })).query?.pages || {})[0]?.extract || ''; let out = '', deep = 0;
  for (const c of s) { if (c === '(') deep++; if (!deep) out += c; if (c === ')' && deep) deep--; }
  return { t: cut(out.split('\n').map(p => p.replace(/\s+([,.;:])/g, '$1').replace(/\s+/g, ' ').replace(/\u0301/g, '').trim()).filter(Boolean), 620), u: 'https://ru.wikipedia.org/wiki/' + encodeURIComponent(v.w.replace(/ /g, '_')) };
}

// ——— поиск того, чего нет в базе ———
const tidy = s => (s || '').replace(/\[\/?[^\]]*\]|<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
async function find(q) {
  q = q.trim().slice(0, 80); const errors = [], items = []; if (q.length < 2) return { items, errors };
  await Promise.all([(async () => { for (const a of (await get('https://shikimori.io/api/graphql', { query: `{animes(search:${JSON.stringify(q)},limit:6){id name russian score kind status episodes duration airedOn{year} fandubbers genres{russian} description poster{main2xUrl}}}` })).data.animes) items.push({ id: 'a' + a.id, k: 'anime', film: a.kind === 'movie', t: a.russian || a.name, o: a.name, y: a.airedOn?.year, ep: a.episodes || 0, all: a.episodes || 0, min: a.duration || 24, sc: a.score || 0, g: a.genres.map(g => g.russian), img: a.poster?.main2xUrl || '', d: tidy(a.description).slice(0, 420), on: a.status === 'ongoing', dub: a.fandubbers.length ? 'yes' : 'no', dubs: a.fandubbers.slice(0, 40), url: 'https://shikimori.io/animes/' + a.id }); })().catch(e => errors.push('Shikimori: ' + e.name)),
    (async () => { const pages = new Map(); for (const sr of [`intitle:"${q.replace(/"/g, '')}"`, q + ' фильм сериал']) for (const g of Object.values((await wiki({ generator: 'search', gsrsearch: sr, gsrlimit: 12, prop: 'description|pageimages|extracts', exintro: 1, explaintext: 1, exsentences: 2, exlimit: 12, piprop: 'thumbnail', pithumbsize: 400, pilicense: 'any' })).query?.pages || {})) if (!pages.has(g.pageid)) pages.set(g.pageid, g);
      for (const g of [...pages.values()].sort((a, b) => a.index - b.index)) { const txt = (g.description || '') + ' ' + (g.extract || ''), m = /сериал|дорама|теленовелла|фильм/i.exec(txt.slice(0, 260)); if (!m || /список|режисс[её]р и|акт[её]р|актриса/i.test((g.description || '').slice(0, 60))) continue; const ser = !/фильм/i.test(m[0]), y = /(19|20)\d\d/.exec(g.title + ' ' + txt); items.push({ id: 'w' + g.pageid, k: ser ? 'series' : 'film', film: !ser, toon: /мульт/i.test(txt.slice(0, 260)) ? 1 : 0, t: g.title.replace(/ \([^)]*\)$/, ''), o: '', y: y ? +y[0] : null, ep: ser ? 0 : 1, all: ser ? 0 : 1, min: ser ? 50 : 110, sc: 0, g: [], img: g.thumbnail?.source || '', d: tidy(g.extract).slice(0, 420), on: false, dub: 'maybe', dubs: [], url: 'https://ru.wikipedia.org/?curid=' + g.pageid }); } })().catch(e => errors.push('Википедия: ' + e.name))]);
  const w = t => (t || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9 ]/g, ''), two = t => { const o = new Map(); for (let i = 0; i < t.length - 1; i++) o.set(t.slice(i, i + 2), (o.get(t.slice(i, i + 2)) || 0) + 1); return o; };
  const sim = (a, b) => { const A = two(a), B = two(b); let n = 0; for (const [k, v] of A) n += Math.min(v, B.get(k) || 0); return a.length + b.length > 2 ? 2 * n / (a.length + b.length - 2) : 0; }, near = x => Math.max(...[x.t, x.o].map(t => sim(w(q), w(t)) + (w(q) && w(t).includes(w(q)) ? .5 : 0)));
  return { items: items.map(x => [x, near(x)]).filter(a => a[1] > .4).sort((a, b) => b[1] - a[1]).map(a => a[0]).slice(0, 12), errors };
}
