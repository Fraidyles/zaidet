// Диагностика источников: быстрая проверка всех серий и выборочный запуск. В базу отсюда ничего не пишется: ни статус, ни витрина от проверки не меняются.
// Очередь одна на все площадки: сколько запросов идёт сразу, решают MAX и WIDE. Площадка просит подождать — ждём и спрашиваем ещё раз, просит снова и снова — отстаём от неё.
import { provider, place, modern } from './registry.js'; import { level, old, MARK } from './grid.js'; import { voice, epName } from './time.js';
export const STATE = { ok: 'Доступен', down: 'Недоступен', format: 'Ошибка формата', dim: 'Не определить', open: 'Проверка не завершена' };
export const MANY = { ok: 'Доступны', down: 'Недоступны', format: 'Ошибка формата', dim: 'Не определить', open: 'Не завершены' };
export const NOTE = { ok: 'площадка подтвердила: видео на месте', down: 'площадка ответила, что видео нет или его не дают', format: 'по ссылке не то, что должно быть', dim: 'площадка не сообщает, играет ли видео. Это не значит, что оно сломано', open: 'ответа не дождались или остановили. Можно повторить' };
export const MAX = 6, WIDE = { youtube: 4, archive: 2 }, ANY = 3, GAP = 60, LATE = 15000, TRY = 3; // всего сразу; сразу к одной площадке; к любому другому серверу; пауза между запросами к одной площадке, мс; ждём ответа, мс; попыток
const REST = [4000, 12000, 25000], nap = ms => new Promise(r => setTimeout(r, ms)), WORST = ['down', 'format', 'open', 'dim', 'ok'];
export const key = s => [s.tid, voice(s), s.provider, s.origin].join('|'); // набор: одна озвучка с одной площадки у одного владельца

// один источник. Из частей фильма берём худший ответ: не хватает одной — фильм не посмотреть
export async function ask(s0, owner, { signal, once, get = provider } = {}) {
  const s = modern(s0); if (s.veil) return { st: 'open', why: 'в адресе ключ, на этом устройстве такой не хранится' }; const p = await get(s.provider); if (!p.alive) return { st: 'dim', why: 'площадка не говорит, жив ли источник: проверит только запуск', odd: true };
  let out = null; const len = []; for (const [i, a] of s.parts.entries()) { const r = { ...await p.alive(a.ref, owner, { signal, once }) }; len.push(r.len || 0); if (r.busy || r.net) return r; if (s.parts.length > 1 && r.st !== 'ok') r.why = `часть ${i + 1}: ${r.why}`; if (!out || WORST.indexOf(r.st) < WORST.indexOf(out.st)) out = { ...r, warn: out?.warn || r.warn || '', odd: out?.odd || r.odd }; if (r.st === 'down' || r.st === 'format') break; }
  return { ...out, len: len.length === s.parts.length && len.every(Boolean) ? len.reduce((a, b) => a + b, 0) : 0 };
}

// Все источники по очереди. on(источник, итог) — готов ещё один. halt() — человек остановил. Возвращает { stop: причина или '', top: сколько запросов шло сразу }
export async function sweep(list, { owners, on, halt = () => false, get, online = () => globalThis.navigator?.onLine !== false, pause = nap, late = LATE, gap = GAP } = {}) {
  const Q = new Map(); for (const s of list) { const h = place(modern(s)); (Q.get(h) || Q.set(h, { h, wait: [], now: 0, next: 0, rest: 0, bad: 0, hold: false, off: '' }).get(h)).wait.push({ s, n: 0 }); }
  const memo = new Map(), once = (k, f) => { if (!memo.has(k)) memo.set(k, f().then(r => { if (r?.e?.busy || r?.e?.net) memo.delete(k); return r; }, e => { memo.delete(k); throw e; })); return memo.get(k); }, mute = []; let all = 0, top = 0, heard = 0, stop = '', wake = () => {}; const cut = new AbortController();
  const give = (s, r) => on(s, { st: r.st, why: r.why, at: Date.now(), ...(r.warn ? { warn: r.warn } : {}), ...(r.odd ? { odd: true } : {}), ...(r.shy ? { shy: true } : {}), ...(r.http ? { http: r.http } : {}), ...(r.len ? { len: r.len } : {}) }), end = t => { if (!stop) { stop = t; cut.abort(); } };
  async function one(P, x) {
    P.now++; all++; top = Math.max(top, all); const T = new AbortController(), t = setTimeout(() => T.abort(), late), off = () => T.abort(); cut.signal.addEventListener('abort', off); let r;
    try { r = await Promise.race([ask(x.s, owners?.get(x.s.origin), { signal: T.signal, once, get }), new Promise((_, no) => T.signal.addEventListener('abort', () => no(new Error('abort'))))]); if (!r.net) heard++; }
    catch (e) { r = T.signal.aborted ? { st: 'open', why: stop || `не ответил за ${Math.round(late / 1000)} секунд` } : { st: 'open', why: 'проверка сбилась' }; if (!T.signal.aborted) console.warn('проверка источника:', e?.message || e); }
    clearTimeout(t); cut.signal.removeEventListener('abort', off); P.now--; all--; if (stop) return give(x.s, r.st === 'open' ? { st: 'open', why: stop } : r); x.n++;
    const calls = r.http === 429 || r.http === 503; if (r.busy && !calls && (x.n > 1 || ++P.bad < 4)) x.n < TRY ? P.wait.push(x) : give(x.s, r); // ошибка у одного ролика: спросим его позже, остальных не держим. Четыре подряд — это уже сама площадка
    else if (r.busy) { if (!P.hold) { P.hold = true; const ms = REST[Math.min(P.rest++, 2)]; if (P.rest > REST.length) { P.off = calls ? 'площадка ограничила запросы, проверь позже' : 'площадка отвечает ошибкой, проверь позже'; P.hold = false; } else pause(ms).then(() => { P.hold = false; wake(); }); } if (!P.off && x.n < TRY) P.wait.unshift(x); else give(x.s, { ...r, why: P.off || r.why }); }
    else if (r.net && !online()) end('пропал интернет'), give(x.s, { st: 'open', why: stop }); else if (r.net && x.n < 2) { P.now++; pause(1200).then(() => { P.now--; P.wait.push(x); wake(); }); } else if (r.net) mute.push(x.s); else { P.bad = 0; if (P.rest) P.rest = Math.max(0, P.rest - .1); give(x.s, r); }
  }
  for (;;) {
    if (!stop && halt()) end('остановлено'); if (stop) break; const t = Date.now(); let left = 0, soon = 200;
    for (const P of Q.values()) { if (P.off) for (const x of P.wait.splice(0)) give(x.s, { st: 'open', why: P.off }); left += P.wait.length + P.now; if (P.hold || !P.wait.length) continue; const w = P.next - t; if (w > 0) { soon = Math.min(soon, w); continue; } // в свёрнутой вкладке браузер будит нас раз в секунду: пропущенное за это время навёрстываем, но сразу всё равно не больше WIDE
      if (all < MAX && P.now < Math.max(1, (WIDE[P.h] || ANY) >> (P.rest >= 1 ? 1 : 0))) { P.next = Math.max(P.next || t, t - 1000) + gap; const x = P.wait.shift(); one(P, x).finally(() => wake()); soon = 0; } }
    if (!left) break; if (soon) await Promise.race([nap(soon), new Promise(r => { wake = r; })]);
  }
  while (all) await nap(20); for (const P of Q.values()) for (const x of P.wait.splice(0)) give(x.s, { st: 'open', why: stop || P.off });
  // сервер молчал оба раза. Сломанным источник не называем: молчание бывает и от плохой связи. Если другие за это время отвечали, так и скажем
  for (const s of mute) give(s, { st: 'open', why: heard ? 'сервер не отвечает, хотя интернет есть' : 'нет связи с площадкой' }); return { stop, top };
}

// ——— что вышло в итоге: быстрый ответ и запуск вместе ———
export function verdict(q, l) { // запуск сыграл или площадка прямо отказала — верим ему. Промолчала — остаётся быстрый ответ
  if (!l) return q || { st: 'open', why: 'очередь не дошла' }; if (l.lock && q?.st === 'ok') return { ...q, st: 'dim', why: 'ролик на месте, но здесь плеер его не показывает: похоже на запрет по стране или возрасту', odd: true }; if (l.st !== 'dim' && l.st !== 'open') return { ...l, warn: l.warn || q?.warn || '', len: l.len || q?.len, sure: l.st === 'ok' }; return q ? { ...q, why: `${q.why}. Запуск: ${l.why}`, win: !!l.win } : l;
}
// журнал → итоги: Map номер → { ask, run, st, why… }
export function tally(run) {
  const A = new Map(), R = new Map(); let end = null; for (const e of run.ev || []) { if (e.t === 'ask') { A.set(e.id, e); R.delete(e.id); end = null; } else if (e.t === 'run') { R.set(e.id, e); end = null; } else if (e.t === 'end') end = e; } // спросили заново — прежний запуск уже не в счёт
  const M = new Map(run.items.map(x => { const ask = A.get(x.id), go = R.get(x.id); return [x.id, { x, ask, run: go, ...verdict(ask, go) }]; })), n = { ok: 0, down: 0, format: 0, dim: 0, open: 0, warn: 0 }; for (const r of M.values()) { n[r.st]++; if (r.warn) n.warn++; } return { M, n, end, done: A.size };
}

// ——— что запустить: первая, средняя, последняя в каждом наборе и подозрительные ———
const mid = L => { const a = L.filter(Boolean).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 0; }, min = n => n < 60 ? `${Math.round(n)} с` : `${Math.round(n / 60)} мин`;
export const length = (s, r) => r?.len || (s.parts.every(p => p.len > 0) ? s.parts.reduce((a, p) => a + p.len, 0) : 0);
// lasts(источник) — сколько минут серия идёт по списку, 0 — не знаем
export function odd(list, M, lasts = () => 0) {
  const W = new Map(), G = new Map(), L = new Map(), add = (s, t) => { if (!W.has(s.id)) W.set(s.id, []); if (!W.get(s.id).includes(t)) W.get(s.id).push(t); }; for (const s of list) { const k = `${s.tid}|${s.provider}|${s.parts.map(p => p.ref).join()}`; G.set(k, [...(G.get(k) || []), s]); if (s.e) L.set(key(s), [...(L.get(key(s)) || []), length(s, M.get(s.id))]); }
  const half = new Map([...L].map(([k, a]) => [k, a.filter(Boolean).length > 3 ? mid(a) : 0]));
  for (const s of list) { const r = M.get(s.id); if (!r || r.st === 'down' || r.st === 'open') continue; if (r.st === 'format') add(s, r.why); if (r.st === 'dim' && !(r.shy && !r.run)) add(s, r.why); if (r.odd && r.warn) add(s, r.warn); if (level(s) === 'down' && r.st === 'ok') add(s, 'в базе «Не играет», а площадка отвечает');
    const twin = (G.get(`${s.tid}|${s.provider}|${s.parts.map(p => p.ref).join()}`) || []).filter(q => q.e && s.e && (q.e !== s.e || (q.s || 1) !== (s.s || 1))); if (twin.length) add(s, `та же ссылка стоит ещё у ${twin.length > 1 ? `${twin.length} серий` : `серии: ${epName(twin[0])}`}`);
    const len = length(s, r), say = lasts(s) * 60, need = say || half.get(key(s)); if (len && need && (len < need * (s.e ? .6 : .7) || len > need * 1.75)) add(s, `длина ${min(len)}, а ${!s.e ? 'фильм идёт' : say ? 'серия идёт' : 'обычно в этом наборе'} ${min(need)}`); }
  return W;
}
const PART = ['первая', 'средняя', 'последняя'];
export function sample(list, M, lasts) {
  const W = odd(list, M, lasts), G = new Map(), P = new Map(), put = (s, t, k) => { const p = P.get(s.id) || { s, why: [], base: false, odd: false }; p.why.push(t); p[k] = true; P.set(s.id, p); }; for (const s of list) G.set(key(s), [...(G.get(key(s)) || []), s]);
  for (const L of G.values()) { const live = L.filter(s => ['ok', 'dim'].includes(M.get(s.id)?.st)).sort((a, b) => (a.s || 0) - (b.s || 0) || (a.e || 0) - (b.e || 0)); if (!live.length) continue; const T = [0, (live.length - 1) >> 1, live.length - 1]; for (const [i, k] of T.entries()) if (T.indexOf(k) === i) put(live[k], live.length > 1 ? PART[i] : live[k].e ? 'единственная' : 'проверить запуском', 'base'); }
  for (const s of list) if (W.has(s.id)) put(s, W.get(s.id).join('; '), 'odd');
  return list.filter(s => P.has(s.id)).map(s => P.get(s.id));
}

// ——— итоги в источники: только по отдельной кнопке и через просмотр (panel-bulk.js) ———
// Наборы, которым можно верить: первая, средняя и последняя запущены, и ни одна не отказала
export function proved(list, M) {
  const G = new Map(), bad = new Set(), P = sample(list, M).filter(p => p.base); for (const s of list) { const r = M.get(s.id)?.run; if (r && (r.st === 'down' || r.st === 'format')) bad.add(key(s)); } for (const { s } of P) { const r = M.get(s.id)?.run, k = key(s), ok = !!r && (r.st === 'ok' || !!r.win); G.set(k, (G.get(k) ?? true) && ok); } return new Set([...G].filter(([k, ok]) => ok && !bad.has(k)).map(a => a[0]));
}
export function marks(list, M, lasts) {
  const good = proved(list, M), W = odd(list, M, lasts), hush = w => (w || []).filter(t => !t.startsWith('в базе')); return list.map(s => { const r = M.get(s.id), out = { id: s.id, tid: s.tid, s: s.s, e: s.e, at: s.at, cur: s, g: 'yes', why: '', warn: '' }, no = why => ({ ...out, g: 'no', why }), same = why => ({ ...out, g: 'same', why });
    if (!r) return no('не проверяли'); if (s.veil) return no('в адресе ключ, а из базы источник ещё не прочитан'); if (s.st === 'off') return no('отключён тобой, проверка его не включает'); const at = r.run && r.st === (r.run.st) ? r.run.at : r.ask?.at || r.run?.at; if (s.ck?.at > at) return same('с тех пор уже проверяли');
    if (r.st === 'dim') return no('состояние не определить, статус не меняю'); if (r.st === 'open') return no('проверка не завершена, статус не меняю'); const lv = level(s), put = (st, ok, text) => ({ ...out, set: { st, ck: { at, ok, text: text.slice(0, 200) } }, was: { st: s.st ?? null, ck: s.ck ?? null } });
    if (r.st !== 'ok') return s.st === 'down' ? same('уже «Не играет»') : put('down', false, r.why); const w = hush(W.get(s.id)).join('; '); if (r.ask?.odd && r.ask.warn?.startsWith('ролик на другом канале')) return no(r.ask.warn + '. Проверь владельца и реши сам'); // чужой канал — это уже не про «играет», а про права
    if (r.sure) return lv === 'play' && !old(s) ? same('уже «Играет»') : { ...put('on', true, 'играет' + (w || r.warn ? ', но ' + (w || r.warn) : '')), warn: w };
    if (lv === 'play' || lv === 'link') return same(lv === 'play' ? 'уже «Играет»' : 'уже «Не проверена»'); if (W.has(s.id) && !r.win) return no('подозрительная, сначала запусти: ' + W.get(s.id).join('; ')); if (!good.has(key(s))) return no('сначала запусти выборочно: первая, средняя и последняя в этом наборе должны открыться'); return put('on', true, MARK.link + (r.win ? ', окно открылось' : ', сам не запускался')); });
}

// ——— выгрузка ———
const cell = v => { let t = String(v ?? '').replace(/\s+/g, ' ').trim(); if (/^[=+\-@]/.test(t)) t = "'" + t; return /[;"]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; }, stamp = at => at ? new Date(at).toLocaleString('ru', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '') : ''; // знак равенства в начале Excel принял бы за формулу
const lines = (run, titleOf) => { const { M } = tally(run); return run.items.map(x => { const r = M.get(x.id); return { title: titleOf(x.tid), season: x.e ? x.s || 1 : '', episode: x.e || '', voice: x.voice || '', provider: x.prov || '', owner: x.own || '', state: STATE[r.st], reason: r.why || '', warning: r.warn || '', launch: r.run ? `${r.run.st === 'ok' ? 'Сыграл' : STATE[r.run.st]}: ${r.run.why}` : 'Не запускал', minutes: r.len ? Math.round(r.len / 6) / 10 : '', checked: Math.max(r.ask?.at || 0, r.run?.at || 0) || null, id: x.id }; }); };
const HEAD = { title: 'Произведение', season: 'Сезон', episode: 'Серия', voice: 'Озвучка', provider: 'Площадка', owner: 'Владелец', state: 'Результат', reason: 'Причина', warning: 'Обрати внимание', launch: 'Запуск', minutes: 'Длина, мин', checked: 'Проверено', id: 'Номер источника' };
export const csv = (run, titleOf = t => t) => '\ufeff' + [Object.values(HEAD), ...lines(run, titleOf).map(l => Object.keys(HEAD).map(k => k === 'checked' ? stamp(l[k]) : k === 'minutes' ? String(l[k]).replace('.', ',') : l[k]))].map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
export const json = (run, titleOf = t => t) => JSON.stringify({ kind: 'zaidet-diag', v: 1, at: run.at, where: run.where, count: tally(run).n, items: lines(run, titleOf) }, null, 1);
