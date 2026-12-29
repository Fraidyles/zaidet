// Запись об источнике: статусы, основания, что уходит зрителям. Чистые функции, без сети и страницы. Панель, база и проверка берут правила отсюда.
export const STATUS = { on: 'Активен', check: 'Проверяется', down: 'Недоступен', off: 'Отключён' };
export const BASIS = { official: 'Владелец сам выложил и разрешил показ', license: 'Свободная лицензия', public: 'Общественное достояние', permit: 'Есть письменное разрешение' };
export const PARTS = 256, part = id => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % PARTS; // тот же счёт в play.py и web/net.js
export const web = u => /^https:\/\/[^ "<>]+$/.test(u || '') && u.length <= 500; const short = (v, n) => typeof v === 'string' && v.length <= n, text = (v, n) => short(v, n) && v.trim().length > 0;

// Адрес, который нельзя показывать всем: домашняя сеть, логин внутри ссылки, временный ключ. Пустая строка — обычный адрес. То же считает play.py
const HOME = /^(?:localhost|[^.]+|.+\.(?:local|lan|home|internal|intranet|corp|test|localhost)|(?:0|10|127)\.[\d.]+|192\.168\.[\d.]+|169\.254\.[\d.]+|172\.(?:1[6-9]|2\d|3[01])\.[\d.]+|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.[\d.]+|\[.*)$/i;
const PASS = /^(?:x-(?:amz|goog)-.+|sig|signature|policy|key-pair-id|hdn(?:ts|ea|tl)|.*token|.*key|auth|authorization|pass|password|pwd|secret|session(?:id)?|jwt|expires?|wmsauthsign)$/i;
const SIGN = /[/;,&](?:hdn(?:ts|ea|tl)|token|expires?|sig|signature|policy)=/i;
export function closed(u) {
  if (!/^https?:/i.test(u || '')) return ''; let l; try { l = new URL(u); } catch { return 'адрес с ошибкой'; }
  if (l.username || l.password) return 'в адресе логин или пароль'; if (HOME.test(l.hostname.replace(/\.$/, ''))) return 'адрес из домашней сети';
  const k = [...l.searchParams.keys(), ...new URLSearchParams(l.hash.slice(1)).keys()].find(n => PASS.test(n)); return k || SIGN.test(l.pathname) ? `в адресе временный ключ${k ? ` (${k.slice(0, 20)})` : ''}` : '';
}

// Чего не хватает, простыми словами. Пустая строка — можно сохранять. То же требуют правила базы
export function badOwner(o) {
  if (!text(o.name, 80)) return 'Напиши, кто владелец видео'; if (!text(o.site, 40)) return 'Напиши, на какой площадке лежит видео'; if (!web(o.url)) return 'Нужна ссылка на страницу владельца, она начинается с https://'; if (closed(o.url)) return `Страница владельца видна всем, а ${closed(o.url)}`;
  if (!BASIS[o.basis]) return 'Выбери основание для показа'; if (!text(o.why, 600)) return 'Напиши, почему показывать можно'; if (!text(o.proof, 600)) return 'Напиши, чем подтверждён владелец';
  if (!web(o.terms)) return 'Нужна ссылка на условия площадки, она начинается с https://'; return text(o.rules, 1200) ? '' : 'Напиши, что требуют условия';
}
export function badSource(s) {
  if (!/^[a-zA-Z0-9]{2,24}$/.test(s.tid || '') || !text(s.title, 200)) return 'Не выбрано произведение'; if (!/^[a-z][a-z0-9]{1,15}$/.test(s.provider || '')) return 'Не выбран тип источника';
  if (!s.parts?.length || !s.parts.every(p => text(p.ref, 1500))) return 'Нужна хотя бы одна ссылка'; if (s.parts.length > 6) return 'Частей может быть не больше шести'; const shut = s.pub ? s.parts.map(p => closed(p.ref)).find(Boolean) : ''; if (shut) return `Всем эту ссылку показывать нельзя: ${shut}. Выбери «Только мне» или возьми другую`; if (s.e && !s.s) return 'Укажи сезон'; if (!s.origin) return 'Выбери владельца';
  if (!STATUS[s.st] || typeof s.pub !== 'boolean') return 'Не указан статус'; if (!short(s.q, 20)) return 'Качество длиннее 20 знаков'; if (!short(s.voice, 60)) return 'Озвучка длиннее 60 знаков'; return short(s.note, 600) ? '' : 'Заметка длиннее 600 знаков';
}
// номер источника считается из того, что он играет, поэтому одну ссылку к одному произведению дважды не добавить
export const sid = s => { let a = 5381, b = 52711; for (const c of [s.provider, s.s || 0, s.e || 0, ...s.parts.map(p => p.ref)].join('|')) { a = (a * 33 ^ c.charCodeAt(0)) >>> 0; b = (b * 31 + c.charCodeAt(0)) >>> 0; } return `${s.tid}-${a.toString(36)}${b.toString(36)}`; };
export const slug = o => 'o-' + sid({ tid: 'x', provider: o.name.trim().toLowerCase(), parts: [{ ref: o.site.trim().toLowerCase() }] }).slice(2);

// как назвать владельца в списке: одна студия часто есть и на YouTube, и в VK, тогда добавляем площадку
export const who = (owners, id) => { const o = owners?.get(id); return !o ? '' : [...owners.values()].some(q => q !== o && q.name === o.name) ? `${o.name}, ${o.site}` : o.name; };
const strip = o => Object.fromEntries(Object.entries(o).filter(a => a[1] !== undefined && a[1] !== null && a[1] !== '' && a[1] !== 0));
export const entry = (id, s, o) => ({ ...strip({ id, provider: s.provider, parts: s.parts.map(p => strip({ ref: p.ref, len: p.len })), s: s.s, e: s.e, lang: s.lang, voice: s.voice, q: s.q, order: s.order }), by: o.name, site: o.site, url: o.url });
// что видят зрители: только активное, разрешённое для всех и с понятной длиной частей. Основания и заметки не уходят
export const open = (id, s, o) => s && o && s.st === 'on' && s.pub && !badSource(s) && !badOwner(o) && (s.parts.length < 2 || s.parts.every(p => p.len > 0)) ? entry(id, s, o) : null;
// что пришло из витрины на страницу: чужому не верим, берём только похожее на источник и на произведение. На сервере то же делает play.py
export const sane = e => !!e && /^[\w-]{3,60}$/.test(e.id || '') && /^[a-z][a-z0-9]{1,15}$/.test(e.provider || '') && web(e.url) && text(e.by, 80) && text(e.site, 40) && Array.isArray(e.parts) && e.parts.length > 0 && e.parts.every(p => text(p?.ref, 1500)) && ['q', 'voice', 'lang'].every(k => short(e[k] ?? '', 60)) && ['s', 'e', 'order'].every(k => e[k] === undefined || Number.isFinite(e[k])) && !closed(e.url) && !e.parts.some(p => closed(p.ref));
export const work = x => !!x && /^[a-z]\w{1,23}$/.test(x.id || '') && ['film', 'series', 'anime'].includes(x.k) && text(x.t, 200) && Array.isArray(x.f) && [15, 16].includes(x.f.length) && x.f.every(Number.isFinite) && (!x.img || web(x.img)) && (!x.url || web(x.url)) && !closed(x.img) && !closed(x.url);
const by = (a, b) => (a.s || 0) - (b.s || 0) || (a.e || 0) - (b.e || 0) || (a.order || 0) - (b.order || 0) || (a.id < b.id ? -1 : 1);
// Что может лежать в витрине, и больше ничего. Лишнее поле выбрасываем перед самой записью, даже если его пропустили раньше
export const SHOWN = ['id', 'provider', 'parts', 's', 'e', 'lang', 'voice', 'q', 'order', 'by', 'site', 'url'], WORK = ['id', 'k', 'film', 'toon', 'kor', 't', 'o', 'y', 'ep', 'all', 'seasons', 'min', 'sc', 'g', 'img', 'd', 'on', 'dub', 'dubs', 'lo', 'url', 'p', 'r', 'sim', 'f'];
const only = (o, K) => Object.fromEntries(K.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
export const lean = e => ({ ...only(e, SHOWN), parts: e.parts.map(p => only(p, ['ref', 'len'])) }), pure = x => only(x, WORK);
export const place = (list, ids, add) => [...(list || []).filter(e => !ids.includes(e.id)), ...add.filter(Boolean)].filter(sane).map(lean).sort(by);
// Проверить готовую часть витрины со стороны: что в ней лишнее. Пустой список — всё чисто. Этим пользуется tools/check-play.mjs
export function stray(n, data) {
  const L = [], odd = (o, K, at) => Object.keys(o).filter(k => !K.includes(k)).forEach(k => L.push(`${at}: лишнее поле ${k}`)); if (!data || typeof data !== 'object' || Array.isArray(data)) return ['это не витрина'];
  if (n === 'have') { odd(data, ['v'], 'указатель'); for (const [k, v] of Object.entries(data.v || {})) if (!/^(titles|\d|[1-9]\d|1\d\d|2[0-4]\d|25[0-5])$/.test(k) || !Number.isFinite(v)) L.push(`указатель: странная часть ${k}`); return L; }
  if (n === 'titles') { for (const [id, x] of Object.entries(data)) { if (!x || x.id !== id || !work(x)) L.push(`произведение ${id}: не похоже на произведение${closed(x?.img) || closed(x?.url) ? ', закрытый адрес' : ''}`); if (x) odd(x, WORK, `произведение ${id}`); } return L; }
  for (const [tid, A] of Object.entries(data)) { if (part(tid) !== +n) L.push(`${tid}: лежит не в своей части`); if (!Array.isArray(A)) { L.push(`${tid}: не список`); continue; }
    for (const e of A) { const at = `${tid}, источник ${e?.id}`; if (!sane(e)) { const why = [e?.url, ...(e?.parts || []).map(p => p?.ref)].map(closed).find(Boolean); L.push(`${at}: ${why || 'не похоже на источник'}`); } if (e && typeof e === 'object') { odd(e, SHOWN, at); for (const p of Array.isArray(e.parts) ? e.parts : []) odd(p || {}, ['ref', 'len'], at + ', часть'); } } }
  return L;
}

// статус после проверки: отключённый руками проверка не включает
export const after = (s, r) => ({ ...s, st: s.st === 'off' ? 'off' : r.ok ? 'on' : 'down', ck: { at: r.at, ok: r.ok, text: String(r.text || '').slice(0, 200) }, q: s.q || r.q || '', parts: s.parts.map((p, i) => r.len?.[i] > 0 && Math.abs((p.len || 0) - r.len[i]) > 9 ? { ...p, len: Math.round(r.len[i]) } : p) });
export const count = list => Object.fromEntries(Object.keys(STATUS).map(k => [k, list.filter(s => s.st === k).length]));
