// Загрузка сериала целиком: вставил ссылки, плейлист, таблицу или шаблон адреса, увидел, какая ссылка к какой серии, поправил и записал.
// До кнопки «Записать» в базу ничего не уходит. Черновик лежит на этом устройстве (play/work.js) и переживает закрытую вкладку и обновление копии источников.
import { read, titles, fill, settle, judge, ready, spans } from './play/intake.js';
import { runs, many } from './play/grid.js';
import { sid, slug, badOwner, badSource, BASIS, who } from './play/source.js';
import * as W from './play/work.js';
const PAGE = 100, EASY = 3, GROUP = [['', 'Все'], ['yes', 'Запишу'], ['ask', 'Под вопросом'], ['no', 'Не запишу']], serii = n => many(n, 'серию', 'серии', 'серий'); // EASY — столько новых проверяем запуском сразу, больше — по кнопке
const HOW = [['Ссылки списком', '1x01 https://…', 'Каждая с новой строки. Номер можно писать как угодно: «1x01», «S01E01», «1 сезон 3 серия». Без номеров посчитаю по порядку.'], ['Плейлист YouTube', 'https://www.youtube.com/playlist?list=…', 'Номера возьму из названий роликов.'], ['Набор Internet Archive', 'https://archive.org/details/…', 'По файлу на серию.'], ['Таблица из Excel', 'сезон, серия, озвучка, качество, ссылка', 'Выдели столбцы, скопируй и вставь. Порядок любой.'], ['Шаблон адреса', 'https://сайт/s{ss}/e{ee}.m3u8', '{s} — сезон, {e} — серия. Двойная буква добавляет ноль: 01, 02.']];

export function loader(h) {
  const { v, $, esc, txt, cta, chip, toast, S } = h, q = { tid: '', d: null, R: [], n: PAGE, only: '', busy: '', other: false, mine: false, last: null, err: '', deb: 0 }, uid = () => h.uid(), solo = () => S.solo(q.tid);
  const lists = u => { for (const [provider, p] of v.kinds) { const m = p.list?.match(u); if (m) return { ...m, provider }; } return null; }, key = L => { const n = new Map(); return L.map(r => { const k = r.link || 'строка ' + r.n, i = n.get(k) || 0; n.set(k, i + 1); return i ? `${k} ${i}` : k; }); };
  const blank = () => { const L = h.of(q.tid), last = L.at(-1); return { text: '', kind: '', items: null, note: '', one: false, s0: S.sea() || 1, e0: 1, eps: '', fix: [], off: [], set: { voice: '', q: '', origin: last?.origin || (v.owners.size === 1 ? [...v.owners.keys()][0] : ''), pub: true, own: null } }; };

  // ——— расчёт: из вставленного — строки с номерами и приговором ———
  const parse = d => { const r = read(d.text, d.one ? () => null : lists); if (r.kind === 'list') return d.items ? { ...r, ...titles(d.items) } : r; return r.kind === 'mask' ? { ...r, ...fill(r.mask, d.s0, spans(d.eps) || []) } : r; };
  const boss = () => { const s = q.d.set; return s.origin === '+' ? s.own : v.owners.get(s.origin); }, flat = u => { try { return decodeURIComponent(u).toLowerCase().replace(/\/$/, ''); } catch { return u; } }, tube = u => /youtube\.com\//.test(u || '');
  function count() {
    const d = q.d; if (!d) return q.R = []; const P = q.P = parse(d), F = new Map(d.fix), off = new Set(d.off), K = key(P.rows), o = boss(), seen = new Map(); if (d.items && tube(o?.url)) for (const x of d.items) if (x.url && flat(x.url) !== flat(o.url)) seen.set('youtube|' + x.ref, { bad: `ролик с другого канала: ${x.by || x.url}` });
    const rows = P.rows.map((r, i) => { const f = F.get(K[i]) || {}; return { ...r, key: K[i], fs: f.s, fe: f.e, on: f.on }; }).filter(r => !off.has(r.key)); return q.R = judge(settle(rows, { s0: +d.s0 || 1, e0: +d.e0 || 1 }), { kinds: v.kinds, have: h.of(q.tid), guide: S.known, set: d.set, seen, owner: o, alive: s => ['on', 'check'].includes(s.st) });
  }
  const group = r => r.on ? 'yes' : r.ask || r.can ? 'ask' : 'no', cnt = g => q.R.filter(r => group(r) === g).length, going = () => q.R.filter(r => r.on);

  // ——— черновик на устройстве ———
  const keep = () => { clearTimeout(q.deb); const tid = q.tid, d = q.d; if (!d || q.other) return; q.mine = true; q.deb = setTimeout(async () => { const r = await W.save(uid(), 'load', tid, d); if (q.d === d) { d.cut = r.cut; q.lost = !r.ok; note(); } }, 400); };
  const forget = () => { clearTimeout(q.deb); W.drop(uid(), 'load', q.tid); Object.assign(q, { d: null, R: [], n: PAGE, only: '', other: false, mine: false, last: null, err: '' }); };
  async function take(tid) { const r = await W.read(uid(), 'load', tid); if (q.tid !== tid) return; q.other = false; q.mine = false; q.d = r?.d?.text ? { ...blank(), ...r.d, set: { ...blank().set, ...r.d.set }, cut: r.cut, was: r.at } : null; draw(); }
  W.heard(async m => { if (m.kind !== 'load' || !q.tid || m.uid !== uid() || (m.id && m.id !== q.tid)) return; if (!q.mine || !q.d) return take(q.tid); const r = await W.read(uid(), 'load', q.tid); if (r && r.tab !== W.TAB) { clearTimeout(q.deb); q.other = true; note(); } });

  // ——— что на экране ———
  async function open(tid) { Object.assign(q, { tid, d: null, R: [], n: PAGE, only: '', busy: '', other: false, mine: false, last: null, err: '' }); draw(); await take(tid); }
  const field = (t, n, val, more = '', sub = '') => `<label>${t}<input name="${n}" value="${esc(val ?? '')}" autocomplete="off" ${more}>${sub ? `<small>${sub}</small>` : ''}</label>`, num = 'inputmode="numeric" maxlength="4"';
  function draw() {
    const e = $('#gload'); if (!e) return; const d = q.d; e.innerHTML = `<h2>Загрузить серии</h2><p>Вставь всё разом, хоть целый сериал. Сначала покажу, какая ссылка к какой серии. Запишу, только когда нажмёшь.</p><form class="mail lform" data-form="gload"><label>Ссылки, плейлист, таблица или шаблон<textarea name="text" rows="${d?.text ? Math.min(8, d.text.split('\n').length + 1) : 4}" spellcheck="false" autocapitalize="off">${esc(d?.text || '')}</textarea></label>
      <details class="gleg"${d ? '' : ' data-first'}><summary>Что можно вставить</summary><dl class="lhow">${HOW.map(([t, x, s]) => `<dt><b>${t}</b></dt><dd><code>${esc(x)}</code><br>${s}</dd>`).join('')}</dl></details><div id="lnote"></div><div id="lseen"></div><div id="ldraft"></div></form>`; note(); below();
  }
  // под полем: что узнали. Для плейлиста — кнопка «Открыть», для шаблона — какие серии
  function below() {
    count(); const e = $('#lseen'), d = q.d; if (!e) return; const P = q.P; if (!d || !P.kind) { e.innerHTML = ''; $('#ldraft').innerHTML = ''; return; }
    e.innerHTML = q.busy ? `<p role="status" id="lbusy">${esc(q.busy)}</p><div class="vb prb" id="lbox"></div>` : P.kind === 'list' && !d.items ? `<p>Это ${esc(P.name)}.</p><div class="acts">${cta(P.provider === 'youtube' ? 'Открыть плейлист' : 'Открыть набор', 'llist')}${v.kinds.some(k => k[1].match(d.text.trim())) ? txt('Взять как одну ссылку', 'lone') : ''}</div>` : P.kind === 'mask' ? `<div class="duo2">${solo() ? '' : field('Сезон', 's0', d.s0, num)}${field('Серии', 'eps', d.eps, 'placeholder="1–8, 10"')}</div>` : '';
    if (d.note && d.items) e.innerHTML += `<p class="sub">${esc(d.note)}</p>`; list();
  }
  function note() {
    const e = $('#lnote'), d = q.d; if (!e) return; const L = []; if (q.other) L.push(`<div class="scopy lost" role="alert"><p><b>Этот черновик меняют в другой вкладке.</b> Здесь твоя версия, на устройстве уже другая.</p><div class="acts">${txt('Взять оттуда', 'ltake')}${txt('Оставить мою', 'lmine')}</div></div>`);
    if (d?.was && !q.mine) L.push(`<p class="sub">Черновик с этого устройства, ${esc(h.ago(d.was))}.</p>`); if (d?.cut) L.push(`<p class="sub">Ссылки с ключом или паролем на диск не кладу. Закроешь вкладку, и их придётся вставить заново.</p>`); if (q.lost) L.push('<p class="sub">Браузер не даёт сохранить черновик. Не закрывай вкладку, пока не запишешь.</p>'); e.innerHTML = L.join('');
  }
  const mark = r => r.on ? 'Запишу' : r.what === 'num' ? 'Нужен номер' : r.can ? 'Снято' : r.ask ? 'Под вопросом' : 'Не запишу', short = r => (r.link || '').replace(/^https?:\/\/(?:www\.)?/, '');
  const state = r => `<b>${mark(r)}</b>${r.say ? `<small>${esc(r.say)}</small>` : ''}`, shift = r => q.last?.key === r.key && (q.last.de || q.last.ds) && q.R.indexOf(r) < q.R.length - 1 ? `<div class="lsh">${txt(q.last.de ? `Сдвинуть и серии ниже на ${q.last.de > 0 ? '+' : '−'}${Math.abs(q.last.de)}` : 'Поставить этот сезон всем ниже', 'lshift')}</div>` : '';
  const row = r => `<div class="lr" data-i="${r.i}" data-g="${group(r)}"><label class="lon"><input type="checkbox" name="on.${r.i}" ${r.on ? 'checked' : ''} ${r.can || r.ask ? '' : 'disabled'} aria-label="Записать строку ${r.i + 1}"></label>${solo() ? '' : `<label><span>Сезон</span><input name="sn.${r.i}" value="${r.s || ''}" ${num} autocomplete="off"></label>`}<label><span>Серия</span><input name="en.${r.i}" value="${r.e || ''}" ${num} autocomplete="off"></label><div class="lnm">${r.name ? `<b>${esc(r.name)}</b>` : ''}<small>${esc(short(r) || 'строка ' + r.n)}</small></div><div class="lst">${state(r)}</div>${shift(r)}</div>`;
  const chosen = () => { if (q.only && !cnt(q.only)) q.only = ''; return q.R.filter(r => !q.only || group(r) === q.only); };
  const total = () => { const y = going().length, a = cnt('ask'), n = cnt('no'); return `<b>${y ? `Запишу ${serii(y)}.` : 'Записывать пока нечего.'}</b>${a ? ` Под вопросом ${a}: поставь галочку, если нужна.` : ''}${n ? ` Не запишу ${n}, причина в строке.` : ''}`; };
  const lack = () => { const got = new Set(going().map(r => r.s + ':' + r.e)), L = S.lack().map(([s, E]) => [s, E.filter(e => !got.has(s + ':' + e))]).filter(a => a[1].length); if (!S.lack().length) return ''; return L.length ? `После записи всё равно не хватит: ${L.slice(0, 6).map(([s, E]) => `${solo() ? '' : s + ' сезон, '}${E.length > 1 ? 'серии' : 'серия'} ${runs(E, 6)}`).join('; ')}${L.length > 6 ? ` и ещё ${many(L.length - 6, 'сезон', 'сезона', 'сезонов')}` : ''}.` : 'После записи источник будет у каждой вышедшей серии.'; };
  function list() {
    const e = $('#ldraft'), d = q.d, R = q.R; if (!e) return; if (!R.length) { e.innerHTML = q.P.kind === 'mask' && spans(d.eps) === null ? '<p class="bad">Серии напиши так: 1–8, 10</p>' : ''; return; } const L = chosen(), s = d.set, o = v.owners.get(s.origin), order = R.some(r => r.how === 'order');
    e.innerHTML = `<h3>Черновик: ${many(R.length, 'строка', 'строки', 'строк')}</h3><p id="ltot" role="status">${total()}</p>${order ? `<p>Номеров в ссылках нет, считаю по порядку. С чего начать:</p><div class="duo2">${solo() ? '' : field('Сезон', 's0', d.s0, num)}${field('Серия', 'e0', d.e0, num)}</div>` : ''}
      <div class="ws" id="lgrp">${groups()}</div><div class="lt${solo() ? ' solo' : ''}"><div class="lr lh" aria-hidden="true"><span></span>${solo() ? '' : '<span>Сезон</span>'}<span>Серия</span><span>Ссылка</span><span>Что будет</span></div><div id="lrows">${L.slice(0, q.n).map(row).join('')}</div></div>${L.length > q.n ? `<div class="acts">${txt(`Показать ещё ${Math.min(PAGE, L.length - q.n)}`, 'lmore')}</div>` : ''}
      <h3>Общее для всех строк</h3><div class="duo2">${field('Озвучка', 'voice', s.voice, 'maxlength="60" placeholder="Дубляж"')}${field('Качество', 'q', s.q, 'maxlength="20" placeholder="1080p"')}</div>${h.group('Кто владелец', [...v.owners.keys()].map(id => chip(who(v.owners, id), s.origin === id, 'lorigin', id)).join('') + chip('Новый владелец', s.origin === '+', 'lorigin', '+'))}${s.origin === '+' ? h.owner(s.own ??= {}, 'lbasis') : o ? `<p class="sub">${esc(BASIS[o.basis])}. ${esc(o.why)}</p>` : ''}${h.group('Кому показывать', chip('Всем', s.pub, 'lpub', 1) + chip('Только мне', !s.pub, 'lpub', ''))}
      <p class="sub">Зрители увидят серии после проверки, до неё они помечены «Новая».</p><p id="llack">${esc(lack())}</p><p class="bad" role="alert" id="lerr">${esc(q.err)}</p><div class="acts" id="lgo">${go()}</div>`;
  }
  const groups = () => GROUP.filter(([k]) => !k || cnt(k)).map(([k, t]) => chip(`${t} ${k ? cnt(k) : q.R.length}`, q.only === k, 'lonly', k)).join(''), go = () => { const n = going().length; return (n ? `<button class="go" type="button" data-act="lwrite">Записать ${serii(n)}</button>` : '') + txt(q.sure ? 'Точно выбросить' : 'Выбросить черновик', 'ldrop'); };
  // печатают: поля не перерисовываем, меняем только то, что из них следует
  function soft() {
    count(); const e = $('#lrows'); if (!e || !q.R.length) return list(); const by = new Map(q.R.map(r => [r.i, r])), set = (id, t) => { const x = $(id); if (x && x.innerHTML !== t) x.innerHTML = t; }, val = (x, t) => { if (x && x !== document.activeElement && x.value !== String(t)) x.value = t; };
    for (const x of e.children) { const r = by.get(+x.dataset.i); if (!r) return list(); x.dataset.g = group(r); const c = x.querySelector('[type=checkbox]'); c.checked = r.on; c.disabled = !(r.can || r.ask); val(x.querySelector('[name^="sn."]'), r.s || ''); val(x.querySelector('[name^="en."]'), r.e || ''); const st = x.querySelector('.lst'), t = state(r); if (st.innerHTML !== t) st.innerHTML = t; x.querySelector('.lsh')?.remove(); const sh = shift(r); if (sh) x.insertAdjacentHTML('beforeend', sh); }
    set('#ltot', total()); set('#lgrp', groups()); set('#llack', esc(lack())); set('#lgo', go());
  }
  const int = t => /^\d{1,4}$/.test(String(t).trim()) ? +t : 0, fix = (k, x) => { const a = q.d.fix.find(f => f[0] === k); a ? Object.assign(a[1], x) : q.d.fix.push([k, x]); };
  function type(n, val, el) {
    q.sure = false; if (n === 'text') { if (!q.d) { q.d = blank(); } Object.assign(q.d, { text: val, items: null, note: '', one: false, off: [], was: 0 }); q.last = null; q.n = PAGE; q.err = ''; el.rows = Math.min(8, Math.max(4, val.split('\n').length + 1)); clearTimeout(type.t); type.t = setTimeout(() => { if (!q.d) return; if (!q.d.text.trim()) { forget(); note(); return below(); } if (q.d.text.includes('{') && !q.d.eps) { const g = S.lack().find(a => a[0] === +q.d.s0)?.[1]; if (g) q.d.eps = runs(g); } below(); keep(); }, 250); return; }
    const d = q.d; if (!d) return; const [w, i] = n.split('.'), r = q.R[+i]; if (w === 'o') { d.set.own[i] = val; if (i === 'url') soft(); }
    else if (w === 'on') { fix(r.key, { on: el.checked }); soft(); } else if (w === 'sn' || w === 'en') { const num = int(val), was = q.last?.key === r.key && q.last.w === w ? q.last.was : w === 'sn' ? r.s : r.e; fix(r.key, w === 'sn' ? { s: num || undefined } : { e: num || undefined }); q.last = num && was && num !== was ? { key: r.key, w, was, ds: w === 'sn' ? num : 0, de: w === 'en' ? num - was : 0 } : { key: r.key, w, was }; soft(); }
    else if (['s0', 'e0', 'eps'].includes(n)) { d[n] = n === 'eps' ? val : int(val); q.P.kind === 'mask' ? (count(), list()) : soft(); } else if (n === 'voice' || n === 'q') { d.set[n] = val; soft(); } keep();
  }

  // ——— записать ———
  async function write(b) {
    const d = q.d, tid = q.tid, x = h.byId().get(tid), stop = t => { q.err = t; const e = $('#lerr'); if (e) { e.textContent = t; e.scrollIntoView({ block: 'center' }); } }; q.err = ''; count(); const s = d.set, R = going(); if (!R.length) return stop('Записывать нечего'); if (!s.origin) return stop('Выбери владельца'); let own = null; if (s.origin === '+') { own = Object.fromEntries(['name', 'site', 'url', 'basis', 'why', 'proof', 'terms', 'rules'].map(k => [k, String(s.own?.[k] || '').trim()])); const e = badOwner(own); if (e) return stop(e); }
    const make = origin => ready(R, { tid, title: h.titleOf(tid), set: { ...s, origin }, have: h.of(tid) }), wrong = make(s.origin).map(badSource).find(Boolean); if (wrong) return stop(wrong);
    return h.busy(b, async () => {
      if (own) { const id = slug(own); s.origin = await h.D.owner(own, v.owners.has(id) ? id : undefined, v.owners.get(id)?.at); s.own = null; keep(); }
      const A = make(s.origin), res = await h.push(A.map(a => ({ id: sid(a), tid, v: a, fresh: true })), A.length > EASY); if (s.pub && res.done.length) await h.shown(x);
      d.off = [...d.off, ...R.map(r => r.key)]; count(); if (q.tid === tid && q.d === d) { if (q.R.some(r => r.can || r.ask || r.what === 'num')) { q.mine = true; keep(); } else forget(); draw(); h.list(); } else await W.drop(uid(), 'load', tid); // что не записалось, лежит в очереди наверху, из черновика тоже уходит
      toast(res.fail.length ? `Записал ${res.done.length} из ${A.length}, остальное сохранил` : `Записал ${serii(res.done.length)}`); $('#srep')?.scrollIntoView({ block: 'center' }); if (res.done.length && A.length <= EASY) h.check(res.done);
    });
  }
  const act = {
    lopen: () => { $('#gload')?.scrollIntoView({ block: 'start' }); $('#gload textarea')?.focus({ preventScroll: true }); }, lmore: () => { q.n += PAGE; h.redraw('', list); }, lonly: k => { q.only = k; q.n = PAGE; h.redraw(`[data-act="lonly"][data-v="${k}"]`, list); }, lone: () => { q.d.one = true; below(); keep(); },
    llist: async () => { const d = q.d, P = q.P, p = v.kinds.find(k => k[0] === P.provider)[1]; q.busy = 'Открываю…'; below(); try { const r = await p.list.open(P.id, $('#lbox'), (n, all) => { const e = $('#lbusy'); if (e) e.textContent = `Читаю названия: ${n} из ${all}`; }); if (q.d !== d || d.text.trim() !== P.url) return; d.items = r.items; d.note = r.note;
      const urls = [...new Set(r.items.map(x => x.url).filter(tube).map(flat))], mine = urls.length === 1 && [...v.owners].find(([, o]) => tube(o.url) && flat(o.url) === urls[0]); if (mine) d.set.origin = mine[0]; else if (urls.length === 1 && d.set.origin !== '+' && tube(boss()?.url)) d.set.origin = ''; if (urls.length === 1 && !mine) { const x = r.items.find(i => i.url); d.set.own ||= { ...(p.law || {}), name: x.by, url: x.url }; } keep(); } catch (e) { toast(e.message || 'Не открылось'); } finally { q.busy = ''; if (q.d === d) below(); } },
    lorigin: k => { q.d.set.origin = k; if (k === '+') { const r = q.R.find(r => r.provider), p = r && v.kinds.find(a => a[0] === r.provider)[1]; q.d.set.own ||= p ? { ...p.law, ...p.owner?.(r.ref) } : {}; } count(); h.redraw(`[data-act="lorigin"][data-v="${k}"]`, list); keep(); }, lbasis: k => { q.d.set.own.basis = k; h.redraw(`[data-act="lbasis"][data-v="${k}"]`, list); keep(); }, lpub: k => { q.d.set.pub = !!k; count(); h.redraw(`[data-act="lpub"][data-v="${k}"]`, list); keep(); },
    lshift: () => { const i = q.R.findIndex(r => r.key === q.last.key), { ds, de } = q.last, s = q.R[i].s; for (const r of q.R.slice(i + 1)) if (ds) fix(r.key, { s: ds }); else if (r.s === s && r.e) fix(r.key, { e: Math.max(1, r.e + de) }); q.last = null; soft(); keep(); },
    ldrop: () => { if (!q.sure) { q.sure = true; $('#lgo').innerHTML = go(); return $('[data-act="ldrop"]').focus(); } q.sure = false; forget(); draw(); toast('Выбросил'); }, lwrite: (_, b) => write(b), ltake: () => take(q.tid), lmine: () => { q.other = false; note(); keep(); },
    // из формы одной ссылки: вставили несколько — переносим сюда вместе с тем, что уже выбрано
    lmove: () => { const f = v.form; q.d = { ...blank(), text: f.links, s0: +f.s || 1, e0: +f.e || 1 }; Object.assign(q.d.set, { voice: f.voice || '', q: f.q || '', origin: f.origin || q.d.set.origin, pub: !!f.pub, own: f.origin === '+' ? f.own : null }); q.mine = true; q.other = false; h.dropForm(); draw(); keep(); act.lopen(); },
  };
  return { open, soft: () => { if (q.d && $('#ldraft') && !q.busy) soft(); }, type, act, lists, busy: () => !!q.d, leave: () => { if (q.d && q.mine && !q.other) W.save(uid(), 'load', q.tid, q.d); clearTimeout(q.deb); clearTimeout(type.t); q.tid = ''; q.d = null; } };
}
