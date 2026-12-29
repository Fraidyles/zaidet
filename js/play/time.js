// Счёт времени и порядок источников. Чистые функции: ни страницы, ни сети, их проверяет tools/test-play.mjs.
// Время всегда считаем от начала произведения, а не ролика: фильм может лежать одним файлом или двумя частями, место от этого не меняется.
export const total = parts => parts.every(p => p.len > 0) ? parts.reduce((s, p) => s + p.len, 0) : 0;
export const offset = (parts, i) => parts.slice(0, i).reduce((s, p) => s + (p.len || 0), 0);
export function where(parts, t) { // место в произведении → номер части и место в ней
  let i = 0; t = Math.max(0, t || 0); while (i < parts.length - 1 && parts[i].len && t >= parts[i].len) t -= parts[i++].len;
  return { i, t: parts[i].len ? Math.min(t, Math.max(0, parts[i].len - 5)) : t };
}
export const done = (t, d) => d > 0 && d - t <= Math.min(300, Math.max(30, d * .05)); // остались титры
export const back = t => t > 60 ? t - 5 : t < 15 ? 0 : t; // после паузы чуть раньше, чтобы вспомнить

// место просмотра хранится по произведению или серии и ничего не знает об источнике
export const key = (id, ep) => ep?.e ? `${id}:${ep.s || 1}:${ep.e}` : id;
export const unkey = k => { const [id, s, e] = k.split(':'); return { id, ep: e ? { s: +s, e: +e } : null }; };
export const same = (a, b) => (a?.e || 0) === (b?.e || 0) && (!a?.e || (a.s || 1) === (b.s || 1));

export const episodes = list => [...new Map(list.filter(s => s.e).map(s => [key('', s), { s: s.s || 1, e: s.e }])).values()].sort((a, b) => a.s - b.s || a.e - b.e);
export const after = (list, ep) => { const L = episodes(list), i = L.findIndex(q => same(q, ep)); return i < 0 ? null : L[i + 1] || null; };
// источники одной серии. Сначала живые, потом те, чья площадка сейчас молчит (shut), в конце сломавшиеся за сутки. Среди равных первой идёт любимая площадка (like), дальше по порядку. by — только эта озвучка
export const queue = (list, ep, bad = {}, now = Date.now(), { by = null, shut, like } = {}) => list.filter(s => same(s, ep) && (by === null || voice(s) === by)).map((s, n) => ({ s, n, k: (now - (bad[s.id] || 0) < 864e5 ? 4 : 0) + (shut?.(s) ? 2 : 0) + (like && !like(s) ? 1 : 0) })).sort((a, b) => a.k - b.k || (a.s.order || 0) - (b.s.order || 0) || a.n - b.n).map(q => q.s);

// озвучки. Сравниваем по ключу: «Дубляж» и «дубляж » — одно и то же. Озвучку не подписали — судим по языку
const LANG = { ru: 'Русская', uk: 'Украинская', be: 'Белорусская', en: 'Английская', ja: 'Японская', ko: 'Корейская', zh: 'Китайская' };
export const voice = s => (s.voice || '').trim().toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ') || s.lang || '', voiceName = s => (s.voice || '').trim() || LANG[s.lang] || 'Озвучка не указана';
export const voices = (list, ep) => queue(list, ep).filter((s, i, L) => L.findIndex(q => voice(q) === voice(s)) === i).map(s => ({ k: voice(s), n: voiceName(s) }));

// Площадка не ответила: её источники идут последними 2 минуты, на второй раз 10, дальше полчаса. Срок вышел — пробуем снова. Заиграло — запись стираем, полдня тишины — забываем
const REST = [2, 10, 30].map(m => m * 6e4), FORGET = 432e5;
export const trip = (r, now = Date.now()) => { if (r && now - r.at > FORGET) r = null; if (shut(r, now)) return r; const n = Math.min((r?.n || 0) + 1, REST.length); return { n, at: now, till: now + REST[n - 1] }; };
export const shut = (r, now = Date.now()) => !!r && now < r.till, shaky = (r, now = Date.now()) => !!r && now - r.at < FORGET;

// «Продолжить»: у каждого произведения самая свежая запись, если она не досмотрена. Поставил оценку или «Уже смотрел» позже — из ряда уходит
export function resume(p, has) {
  const last = new Map(); for (const [k, v] of Object.entries(p?.play || {})) { const { id, ep } = unkey(k); if (has(id) && !(last.get(id)?.at >= v.at)) last.set(id, { id, ep, ...v }); }
  return [...last.values()].filter(q => !q.ok && !((p.skip?.[q.id]?.at || 0) > q.at) && !((p.ratings?.[q.id]?.at || 0) > q.at)).sort((a, b) => b.at - a.at);
}

const two = n => String(n).padStart(2, '0');
export const clock = t => { t = Math.max(0, Math.floor(t || 0)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (h ? h + ':' + two(m) : m) + ':' + two(t % 60); };
export const left = q => { if (!(q.d > 0)) return ''; const m = Math.max(1, Math.round((q.d - q.t) / 60)), h = Math.floor(m / 60); return 'осталось ' + [h && h + ' ч', m % 60 && m % 60 + ' мин'].filter(Boolean).join(' '); };
export const epName = ep => ep?.e ? `${ep.s || 1} сезон, ${ep.e} серия` : '';
