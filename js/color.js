// Цвет экрана берём из постера: поле (f), текст (i) и цвет названия (p). Контраст проверяем, а не надеемся.
import { pic, WEB } from './net.js';
const mem = new Map();
const lin = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function hsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s, l]; }
function rgb([h, s, l]) { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
const css = c => `rgb(${c.map(Math.round).join(' ')})`;
function scheme(list) { // list: [{c:[r,g,b], n}]
  const rate = q => { const [a, s, l] = hsl(q.c), beige = a > 15 && a < 65 && l > .55 && s < .75; return q.n ** .42 * (.06 + s ** 1.3) * (l < .1 || l > .9 ? .08 : l < .2 || l > .74 ? .45 : 1) * (beige ? .22 : a > 6 && a < 42 && s < .58 ? .4 : 1); }; // бежевое и цвет кожи — в последнюю очередь
  const top = [...list].sort((a, b) => rate(b) - rate(a))[0]; let [h, s, l] = hsl(top.c); l = Math.max(.27, Math.min(.6, l)); if (s > .12) s = Math.max(.5, Math.min(.92, s * 1.15));
  const f = rgb([h, s, l]), dark = rgb([h, Math.min(s, .6), .055]), light = rgb([h, Math.min(s, .5), .965]), i = contrast(f, dark) > contrast(f, light) ? dark : light;
  let p = null, best = 0;
  for (const q of list) { let [a, b, c] = hsl(q.c); if (b < .3) continue; const dh = Math.min(Math.abs(a - h), 360 - Math.abs(a - h)); for (let k = 0; k < 14 && contrast(rgb([a, b, c]), f) < 4.6; k++) c = i === light ? Math.min(.95, c + .05) : Math.max(.04, c - .05); const x = rgb([a, b, c]); if (contrast(x, f) < 4.5) continue; const v = q.n ** .35 * b * (.35 + dh / 120) * (c > .1 && c < .92 ? 1 : .35); if (v > best) { best = v; p = x; } }
  return { f: css(f), i: css(i), p: css(p || i) };
}
const plain = id => { const h = [...id].reduce((a, q) => a + q.charCodeAt(0) * 47, 0) % 360; return scheme([{ c: rgb([h, .62, .46]), n: 9 }, { c: rgb([(h + 170) % 360, .8, .6]), n: 3 }]); };
const near = hex => { const c = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16)), [h, s, l] = hsl(c); return scheme([{ c, n: 9 }, { c: rgb([(h + 160) % 360, Math.max(.5, s), Math.max(.5, l)]), n: 3 }]); };
export function colors(x) {
  if (mem.has(x.id)) return mem.get(x.id);
  const job = new Promise(done => {
    if (WEB && /shikimori/.test(x.img)) return done(x.hue ? near(x.hue) : plain(x.id)); // источник не даёт прочитать цвет с картинки, берём записанный
    if (!x.img) return done(plain(x.id)); const im = new Image(), late = setTimeout(() => done(plain(x.id)), 6000);
    im.onload = () => { clearTimeout(late); try { const w = 36, h = 52, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data, m = new Map(); for (let k = 0; k < d.length; k += 4) { const key = (d[k] >> 5) * 64 + (d[k + 1] >> 5) * 8 + (d[k + 2] >> 5), q = m.get(key) || { c: [0, 0, 0], n: 0 }; q.n++; for (let j = 0; j < 3; j++) q.c[j] += d[k + j]; m.set(key, q); }
      done(scheme([...m.values()].filter(q => q.n > 7).map(q => ({ n: q.n, c: q.c.map(v => v / q.n) })))); } catch { done(plain(x.id)); } };
    im.onerror = () => { clearTimeout(late); done(plain(x.id)); }; if (WEB) im.crossOrigin = 'anonymous'; im.src = pic(x, 's');
  });
  job.then(v => mem.set(x.id, v)); mem.set(x.id, job); return job;
}
export const paint = (el, c) => { for (const k of ['f', 'i', 'p']) el.style.setProperty('--' + k, c[k]); };
