// База приходит столбцами и частями (pack.py), здесь из них снова получаются тайтлы. Описания и ссылки идут вторым файлом: пока его нет, поля пустые
const TVM = 'https://static.tvmaze.com/uploads/images/', META = 'https://images.metahub.space/poster/', SIZE = { s: 'small', m: 'medium', l: 'large' };
function column(c, k, put) { // put(номер, значение)
  const { v, at, one } = c[k]; if (!at) { for (let i = 0; i < put.n; i++) put(i, one ? v : v[i]); return; }
  let i = 0; for (let j = 0; j < at.length; j++) put(i += at[j], one ? v : v[j]);
}
function photo(x, s) {
  if (typeof s !== 'string') { x.img = s[0]; if (s.length > 1) x.big = s[1]; return; }
  const k = s[0], r = s.slice(1);
  if (k === 't' || k === 'T') { x.img = TVM + 'medium_portrait/' + r; if (k === 't') x.big = TVM + 'original_untouched/' + r; }
  else if (k === 'h') { x.img = `${META}medium/tt${x.tt}/img`; x.big = TVM + 'original_untouched/' + r; }
  else if (k === 'o') x.img = TVM + 'original_untouched/' + r;
  else if (k === 'a') { const p = `https://shikimori.io/uploads/poster/animes/${x.id.slice(1)}/`; x.img = `${p}main_2x-${r.slice(0, 32)}.webp`; x.big = `${p}${r.slice(32)}.jpeg`; }
  else x.img = `${META}${SIZE[k]}/tt${r || x.tt}/img`;
}
function link(x, s) {
  if (s === 1) return 'https://shikimori.io/animes/' + x.id.slice(1); if (s === 2) return 'https://ru.wikipedia.org/wiki/' + x.t.replace(/ /g, '_'); if (s === 3) return `https://www.imdb.com/title/tt${x.tt}/`;
  const k = s[0], r = s.slice(1); return k === '=' ? r : k === 't' ? `https://www.tvmaze.com/shows/${x.id.slice(1)}/${r}` : k === 'T' ? 'https://www.tvmaze.com/shows/' + r : `https://${k}${k === 'r' ? 'u' : 'n'}.wikipedia.org/wiki/${r}`;
}
const SAME = new Set(['id', 'k', 't', 'o', 'y', 'f', 'g', 'c', 'min', 'ep', 'all', 'seasons', 'on', 'pop', 'sc', 'w', 'dub']); // эти поля есть у каждого тайтла: собираем их одним проходом, так в разы быстрее
export function unpack(b) {
  const C = b.c, genres = new Map(), g = s => { let l = genres.get(s); if (!l) genres.set(s, l = [...s].map(c => b.g[c.charCodeAt(0) - 48])); return l; }; // список жанров один на всех, у кого он такой же: сайт его не меняет
  const whole = [...SAME].every(k => C[k] && !C[k].at), V = k => C[k].one ? null : C[k].v, one = k => C[k].v, cat = new Array(b.n), each = f => Object.assign(f, { n: b.n });
  if (whole) { const [id, k, t, o, y, f, G, c, min, ep, all, seasons, on, pop, sc, w, dub] = [...SAME].map(V), d = Object.fromEntries([...SAME].map(k => [k, one(k)]));
    for (let i = 0; i < b.n; i++) cat[i] = { id: id ? id[i] : d.id, k: k ? k[i] : d.k, t: t ? t[i] : d.t, o: o ? o[i] : d.o, y: y ? y[i] : d.y, f: f ? f[i] : d.f, g: g(G ? G[i] : d.g), c: c ? c[i] : d.c, min: min ? min[i] : d.min, ep: ep ? ep[i] : d.ep, all: all ? all[i] : d.all, seasons: seasons ? seasons[i] : d.seasons, on: on ? on[i] : d.on, pop: pop ? pop[i] : d.pop, sc: sc ? sc[i] : d.sc, w: w ? w[i] : d.w, dub: dub ? dub[i] : d.dub, img: '', big: undefined, film: undefined, sim: undefined, im: undefined, tt: undefined, fg: undefined, lo: undefined, p: '', r: '', url: '', dubs: NONE }; }
  else for (let i = 0; i < b.n; i++) cat[i] = { p: '', r: '', url: '', dubs: NONE };
  for (const k in C) if (k !== 'img' && !(whole && SAME.has(k))) column(C, k, each(k === 'g' ? (i, v) => { cat[i].g = g(v); } : k === 'sim' ? (i, v) => { cat[i].sim = v.length ? v : NONE; } : (i, v) => { cat[i][k] = v; }));
  if (C.img) column(C, 'img', each((i, v) => photo(cat[i], v))); return cat;
}
const NONE = Object.freeze([]);
export function fill(cat, t) { // вторая часть: порядок тайтлов тот же
  if (t.n > cat.length) throw new Error('части базы от разных сборок'); const each = f => Object.assign(f, { n: t.n });
  for (const k in t.c) column(t.c, k, each(k === 'url' ? (i, v) => { if (v) cat[i].url = link(cat[i], v); } : (i, v) => { cat[i][k] = v; })); return cat;
}
