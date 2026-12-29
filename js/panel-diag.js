// Диагностика источников в панели: быстрая проверка всех, выборочный запуск, итоги и выгрузка. Источники, статусы и витрина от неё не меняются.
// Расчёт и очередь — play/diag.js, итоги лежат файлом на Маке (diag.py). Записать их в источники можно только отдельной кнопкой, через просмотр массовой правки.
import { STATE, MANY, NOTE, sweep, tally, sample, marks, csv, json } from './play/diag.js'; import { trial } from './play/probe.js'; import { modern } from './play/registry.js'; import { number } from './play/ops.js';
import { runs, many, level } from './play/grid.js'; import { voiceName } from './play/time.js'; import { save, today } from './save.js';
const PAGE = 40, MOST = 5000, LOCK = 'zaidet-diag', KINDS = Object.keys(STATE), FAIL = ['down', 'format', 'open'], src = n => many(n, 'источник', 'источника', 'источников'), nn = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const mins = s => s < 50 ? 'меньше минуты' : `примерно ${many(Math.max(1, Math.round(s / 60)), 'минуту', 'минуты', 'минут')}`;

export function diagnosis(h) {
  const { v, $, esc, txt, cta, chip, toast, api, S, WEB } = h;
  const q = { tid: '', step: '', pick: '', run: null, T: null, go: null, f: '', n: PAGE, kind: 'all', past: null, more: false, keep: true, why: '' };
  const raw = () => h.raw().filter(s => !q.tid || s.tid === q.tid), live = L => L.filter(s => s.st !== 'off'), order = (a, b) => (a.tid === b.tid ? 0 : h.titleOf(a.tid).localeCompare(h.titleOf(b.tid), 'ru')) || (a.s || 0) - (b.s || 0) || (a.e || 0) - (b.e || 0) || (a.voice || '').localeCompare(b.voice || '', 'ru') || (a.id < b.id ? -1 : 1);
  const now = () => { const M = new Map(h.raw().map(s => [s.id, s])); return q.run ? q.run.items.map(x => M.get(x.id)).filter(Boolean) : []; }, count = () => { q.T = tally(q.run); return q.T; };
  // «1 сезон, серии 1–20»
  const spot = L => { const G = new Map(); for (const x of L) { const k = `${x.tid}|${x.e ? S.solo(x.tid) ? 0 : x.s || 1 : -1}`; G.set(k, [...(G.get(k) || []), x]); } return [...G.values()].map(A => { const x = A[0], E = [...new Set(A.map(a => a.e).filter(Boolean))].sort((a, b) => a - b), sea = x.e && !S.solo(x.tid) ? `${x.s || 1} сезон` : ''; return [q.tid ? '' : h.titleOf(x.tid), sea, E.length ? (E.length > 1 ? 'серии ' : 'серия ') + runs(E, 8) : ''].filter(Boolean).join(', ') || h.titleOf(x.tid); }).join('; '); }, glue = t => esc(t).replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');

  // ——— что проверять ———
  const scopes = () => { const L = live(raw()), sea = q.tid && S.is(q.tid) && !S.solo(q.tid) ? S.sea() : 0, one = sea ? L.filter(s => (s.s || 1) === sea) : [], A = [[q.tid ? S.is(q.tid) ? 'Весь сериал' : 'Все' : 'Все', '', L]]; if (one.length && one.length < L.length) A.unshift([`${sea} сезон`, 'sea', one]); for (const [t, k, f] of [['Не проверены', 'raw', s => ['new', 'link', 'hand'].includes(level(s))], ['Не играют', 'down', s => s.st === 'down']]) { const F = L.filter(f); if (F.length && F.length < L.length) A.push([t, k, F]); } return A; };
  const chosen = () => { const A = scopes(); return A.find(a => a[1] === q.pick) || A[0]; };
  // сколько займёт: к одной площадке идёт не больше запроса раз в 60 мс
  const quick = L => { const H = new Map(); for (const s of L) H.set(s.provider, (H.get(s.provider) || 0) + 1); return Math.max(0, ...H.values()) * .1 + 3; };
  function intro() {
    const A = scopes(), [, k, L] = chosen(), off = raw().length - live(raw()).length, P = q.past?.items || []; return `<h2>Проверить источники</h2><p>Спрошу у площадок, на месте ли видео, и покажу итоги. Сами источники, их статусы и то, что видят зрители, не поменяются.</p>${A.length > 1 ? `<div class="ws">${A.map(([t, x, F]) => chip(`${t} ${nn(F.length)}`, x === k, 'dpick', x)).join('')}</div>` : ''}
      <p class="sub">Займёт ${mins(quick(L))}. Из базы ничего не читаю и ничего в неё не пишу.${off ? ` Отключённые не проверяю: ${off}.` : ''}</p><div class="acts">${cta(`Проверить: ${nn(L.length)}`, 'dgo')}</div>
      ${P.length ? `<h3>Прошлые проверки</h3><div class="gwls">${P.slice(0, q.more ? 10 : 2).map(p => `<div class="gwl"><span>${glue(p.where || 'Все источники')}<br><small>${h.when(p.at)}, ${src(p.n)}</small></span>${txt('Открыть', 'dopen', p.id)}</div>`).join('')}</div>${P.length > 2 && !q.more ? `<div class="acts">${txt(`Показать ещё ${P.length - 2}`, 'dpast')}</div>` : ''}` : ''}`;
  }

  // ——— ход ———
  const tell = g => KINDS.filter(k => g.c[k]).map(k => `${MANY[k].toLowerCase()} ${nn(g.c[k])}`).join(', '), head = g => g.box ? `Запускаю: ${g.n + (g.n < g.all ? 1 : 0)} из ${g.all}` : `Спрашиваю площадки: ${nn(g.n)} из ${nn(g.all)}`, line = g => { const t = tell(g); return (g.now ? glue(g.now) + '. ' : '') + (t ? t[0].toUpperCase() + t.slice(1) + '.' : ''); };
  const moving = g => { const p = Math.round(g.n / g.all * 100); return `<h2 id="dnow">${head(g)}</h2><div class="bbar" role="progressbar" aria-label="Ход проверки" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p}"><i style="width:${p}%"></i></div><p id="dline" role="status">${line(g)}</p>${g.box ? '<div class="vb prb" id="dbox"></div>' : ''}<p class="sub">${g.box ? 'Играет без звука, по одной, тем же плеером, что у зрителей. Держи эту вкладку открытой и на виду.' : 'Можно остановить в любой момент: проверенное останется, остальное доделаешь потом.'}</p><div class="acts" id="dacts">${txt('Остановить', 'dstop')}</div>`; };
  function tick() { const g = q.go, t = $('#dnow'), b = $('#gdiag .bbar'); if (!g || !t || !b) return; const p = Math.round(g.n / g.all * 100); t.textContent = head(g); $('#dline').innerHTML = line(g); b.setAttribute('aria-valuenow', p); b.firstElementChild.style.width = p + '%'; if (g.stop) $('#dacts').innerHTML = '<p>Останавливаю.</p>'; } // кнопку и видео не перерисовываем

  // ——— итоги ———
  const reel = () => { const L = now(); return L.length > 0 && L.every(s => !s.e); }, attend = () => [...q.T.M.values()].filter(r => r.warn).length, ran = r => r?.run && !(r.run.st === 'open'), mk = () => { const M = q.T.M; return marks(now(), M, S.lasts); };
  const todo = () => sample(live(now()), q.T.M, S.lasts).filter(p => !ran(q.T.M.get(p.s.id))), these = () => of([q.f]).filter(s => !q.T.M.get(s.id).ask?.shy), again = () => live(now()).filter(s => { const r = q.T.M.get(s.id).run; return r && r.st !== 'ok' && !r.win; }), of = K => live(now()).filter(s => K.includes(q.T.M.get(s.id).st));
  function rows(k) { // одинаковые ответы у соседних серий — одной строкой
    const G = new Map(), R = [...q.T.M.values()].filter(r => k === 'warn' ? r.warn : r.st === k); for (const r of R) { const t = [r.x.tid, r.x.s || 0, r.x.voice || '', r.x.prov || '', r.x.own || '', r.why, r.warn || '', r.run ? r.run.why : ''].join('|'); G.set(t, [...(G.get(t) || []), r]); }
    return [...G.values()].map(A => { const r = A[0], w = r.x, run = r.run && r.why !== r.run.why && !r.why?.includes('Запуск:') ? `Запуск: ${r.run.why}` : r.run?.st === 'ok' ? 'Запускал, сыграла' : ''; return `<div class="br" data-g="${r.st === 'ok' ? 'yes' : 'no'}"><span>${glue(spot(A.map(a => a.x)))}<small>${esc([voiceName(w), w.prov].filter(Boolean).join(', '))}${A.length > 1 ? `, ${src(A.length)}` : ''}</small></span><span>${esc(r.why || STATE[r.st])}${r.warn ? `<small>Обрати внимание: ${esc(r.warn)}</small>` : ''}${run && r.run.why !== r.why ? `<small>${esc(run)}</small>` : ''}</span></div>`; });
  }
  function view() {
    const { n, end } = count(), all = q.run.items.length, seen = all - n.open, W = attend(), L = q.f ? rows(q.f) : [], T = todo().length, A = again().length, F = of(['down', 'format']).length, O = of(['open']).length, yes = mk().filter(r => r.g === 'yes').length, gone = all - now().length, stop = end?.stop || (end ? '' : 'проверка прервалась'), K = q.f && q.f !== 'warn' ? these().length : 0;
    const row = (k, t, c, w) => `<button class="dst" type="button" data-act="df" data-v="${k}" aria-expanded="${q.f === k}" ${c ? '' : 'disabled'}><b>${nn(c)}</b><span>${t}<small>${w}</small></span></button>`;
    return `<h2 id="dend">${seen === all ? `Проверено всё: ${nn(all)}` : `Проверено ${nn(seen)} из ${nn(all)}`}</h2><p>${glue(q.run.where || 'Все источники')}. ${h.when(q.run.at)}.${stop ? ` <b>${esc(stop[0].toUpperCase() + stop.slice(1))}.</b>` : ''} Сами источники не поменялись, это только итоги.</p>${q.keep ? '' : `<p class="bad">Итоги не сохраняются на Мак: ${esc(q.why)}. Они только на этом экране, скачай их, если нужны.</p>`}
      <div class="dsts">${KINDS.map(k => row(k, MANY[k], n[k], NOTE[k])).join('')}${W ? row('warn', 'Обрати внимание', W, 'видео есть, но что-то не сходится или владельца не сверить') : ''}</div>${gone ? `<p class="sub">С тех пор удалили из базы: ${src(gone)}.</p>` : ''}
      <div class="acts" id="dnext">${T ? reel() ? cta(`Запустить: ${T}`, 'drun') : cta(`Запустить выборочно: ${T}`, 'dtry') : yes ? cta(`Записать итоги: ${nn(yes)}`, 'dmark') : ''}${O ? txt(`Доделать: ${nn(O)}`, 'dmore') : ''}${F ? txt(`Повторить неудачные: ${nn(F + O)}`, 'dagain') : ''}${A ? txt(`Запустить не сыгравшие ещё раз: ${A}`, 'dretry') : ''}${T && yes ? txt(`Записать итоги: ${nn(yes)}`, 'dmark') : ''}</div>
      ${T ? '<p class="sub">Ответ площадки ещё не значит, что видео играет. ' + (reel() ? 'Запуск включит каждый фильм на несколько секунд без звука.' : 'Выборочный запуск сыграет первую, среднюю и последнюю серии каждой озвучки и всё подозрительное.') + '</p>' : ''}
      ${q.f ? `<h3>${q.f === 'warn' ? 'Обрати внимание' : MANY[q.f]}</h3><div class="bt" id="drows">${L.slice(0, q.n).join('')}</div><div class="acts">${L.length > q.n ? txt(`Показать ещё ${Math.min(PAGE * 4, L.length - q.n)}`, 'dnext') : ''}${K ? txt(`Спросить эти ещё раз: ${nn(K)}`, 'dthese') : ''}</div>` : ''}
      <div class="acts">${txt('Скачать таблицу', 'dcsv')}${txt('Скачать JSON', 'djson')}${txt('Закрыть', 'dclose')}</div>${tells()}`;
  }
  // чего площадка не говорит сама: пишем то, что относится к проверенному
  const tells = () => { const U = new Set(now().map(s => modern(s).provider)), T = v.kinds.filter(k => U.has(k[0]) && k[1].tells).map(k => k[1].tells); return T.length ? `<p class="sub">${T.map(esc).join(' ')}</p>` : ''; };

  // ——— выборочный запуск ———
  const picked = () => todo().filter(p => q.kind === 'all' || p[q.kind]);
  function ready() {
    const all = todo(), P = picked(), base = all.filter(p => p.base).length, odd = all.filter(p => p.odd).length; return `<h2>Выборочный запуск</h2><p>Каждая серия несколько секунд поиграет без звука тем же плеером, что у зрителей. Источники от этого не поменяются.</p>${base && odd ? `<div class="ws">${[['all', 'Все', all.length], ['base', 'Первая, средняя, последняя', base], ['odd', 'Подозрительные', odd]].map(([k, t, n]) => chip(`${t} ${n}`, q.kind === k, 'dkind', k)).join('')}</div>` : ''}
      <p class="sub">Займёт ${mins(P.length * 8)}. Если площадки молчат, дольше: каждую жду до 25 секунд.</p><div class="acts">${cta(`Запустить: ${P.length}`, 'drun')}${txt('Назад', 'dback')}</div>
      <div class="bt" id="dlist">${P.slice(0, q.n).map(({ s, why }) => `<div class="br"><span>${glue(spot([s]))}<small>${esc([voiceName(s), h.name(s)].filter(Boolean).join(', '))}</small></span><span>${esc(why.join('; '))}</span></div>`).join('')}</div>${P.length > q.n ? `<div class="acts">${txt(`Показать ещё ${Math.min(PAGE * 4, P.length - q.n)}`, 'dnext')}</div>` : ''}`;
  }

  function draw() {
    const e = $('#gdiag'); if (!e) return; const show = q.go || q.run || live(raw()).length > (q.tid && !S.is(q.tid) ? 1 : 0); e.hidden = !show; if (!show) { e.innerHTML = ''; return; } if (q.go && $('#dnow')) return tick();
    e.innerHTML = q.go ? moving(q.go) : q.run && q.step === 'try' ? (count(), ready()) : q.run ? view() : intro();
  }
  const to = () => $('#gdiag')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  // ——— работа: итоги по ходу ложатся в файл, поэтому закрытая вкладка их не теряет ———
  const solo = f => globalThis.navigator?.locks ? navigator.locks.request(LOCK, { ifAvailable: true }, l => l ? f() : toast('В другой вкладке уже идёт проверка. Дождись её конца')) : f();
  function book(run) { // журнал: копим и пишем раз в секунду
    let wait = [], line = Promise.resolve(), t = 0; const flush = () => { clearTimeout(t); t = 0; const L = wait; wait = []; if (!L.length || !run.kept) return line; return line = line.then(() => api('/api/diag/note', { id: run.id, ev: L })).catch(e => { run.kept = false; if (q.run === run) Object.assign(q, { keep: false, why: e.message }); }); };
    return { put(e) { run.ev.push(e); wait.push(e); if (wait.length > 200) flush(); else t ||= setTimeout(flush, 1000); }, flush };
  }
  const event = (t, s, r) => ({ t, id: s.id, st: r.st, why: r.why, at: r.at, ...(r.warn ? { warn: r.warn } : {}), ...(r.odd ? { odd: true } : {}), ...(r.shy ? { shy: true } : {}), ...(r.win ? { win: true } : {}), ...(r.lock ? { lock: true } : {}), ...(r.http ? { http: r.http } : {}), ...(r.len ? { len: r.len } : {}) });
  async function work(L, box, run = q.run) {
    if (q.go || !L.length) return; if (h.busy()) return toast('Дождись конца массовой правки'); await solo(async () => {
      const g = q.go = { n: 0, all: L.length, c: {}, box, stop: false, now: '', cut: new AbortController() }, B = book(run); q.step = ''; q.f = ''; q.n = PAGE; const e = $('#gdiag'); if (e) e.innerHTML = ''; draw(); to(); let stop = '';
      const got = (s, r) => { B.put(event(box ? 'run' : 'ask', s, r)); g.n++; g.c[r.st] = (g.c[r.st] || 0) + 1; if (q.go === g) tick(); };
      try {
        if (!box) stop = (await sweep(L, { owners: v.owners, on: got, halt: () => g.stop })).stop;
        else { h.halt(); for (const s of L) { if (g.stop) { stop = 'остановлено'; break; } g.now = [spot([s]), voiceName(s)].filter(Boolean).join(', '); if (q.go === g) tick(); const b = document.createElement('div'); $('#dbox')?.replaceChildren(b); const r = s.veil ? { st: 'open', why: 'в адресе ключ, на этом устройстве такой не хранится', at: Date.now() } : await trial(modern(s), b, g.cut.signal); if (r.halt) { stop = 'остановлено'; break; } got(s, r); if (r.off) { stop = r.why; break; } } }
      } catch (e) { stop = 'проверка сбилась'; console.warn('диагностика:', e?.message || e); }
      B.put({ t: 'end', at: Date.now(), ...(stop ? { stop } : {}) }); await B.flush(); if (q.go !== g) return; q.go = null; const n = count().n; q.f = ['down', 'format', 'dim'].find(k => n[k]) || ''; draw(); to(); toast(stop ? `${stop[0].toUpperCase()}${stop.slice(1)}. Проверено ${g.n} из ${g.all}` : box ? `Запустил: ${g.n}, сыграли ${g.c.ok || 0}` : 'Проверка закончена');
    }); if (!q.go) past();
  }
  const other = async () => !!(await navigator.locks?.query?.().catch(() => null))?.held.some(l => l.name === LOCK); // в соседней вкладке
  // all — фильмы: каждый сам по себе, поэтому после быстрой проверки сразу запускаем все
  async function begin(L, where, all) {
    if (q.go) return toast('Проверка уже идёт'); if (h.busy()) return toast('Дождись конца массовой правки'); if (await other()) return toast('В другой вкладке уже идёт проверка. Дождись её конца'); L = L.filter(Boolean).sort(order); if (!L.length) return toast('Проверять нечего'); if (L.length > MOST) return toast(`За раз не больше ${nn(MOST)} источников`); const owner = s => v.owners.get(s.origin)?.name || '';
    const run = { id: number(), at: Date.now(), tid: q.tid, where, items: L.map(s => ({ id: s.id, tid: s.tid, ...(s.e ? { s: s.s || 1, e: s.e } : {}), voice: s.voice || '', prov: h.name(s), own: owner(s) })), ev: [], kept: true }; Object.assign(q, { keep: true, why: '' });
    try { if (WEB) throw new Error('сайт открыт не с Мака'); await api('/api/diag', { id: run.id, tid: run.tid, where, items: run.items }); } catch (e) { run.kept = false; Object.assign(q, { keep: false, why: e.message }); } q.run = run; q.T = null; await work(L, false, run); if (!all || q.run !== run || q.go || tally(run).end?.stop) return; q.kind = 'all'; count(); await work(todo().map(p => p.s), true, run);
  }
  async function past() { if (WEB || !$('#gdiag')) return; const tid = q.tid; try { const r = await api('/api/diag' + (tid ? `?tid=${encodeURIComponent(tid)}` : '')); if (q.tid !== tid) return; q.past = r; if (!q.run && !q.go) draw(); } catch (e) { console.warn('диагностика:', e.message); } }
  const again1 = L => work(L, false), place = (t, L) => [q.tid ? h.titleOf(q.tid) : '', t].filter(Boolean).join(': '), hold = async (b, f) => { if (b) b.disabled = true; try { return await f(); } catch (e) { console.warn('диагностика:', e?.message || e); toast(e?.message || 'Не получилось'); } finally { if (b?.isConnected) b.disabled = false; } };
  const file = () => `Проверка источников ${today(new Date(q.run.at))}`;
  const act = {
    dpick: k => { q.pick = k; h.redraw(`[data-act="dpick"][data-v="${k}"]`, draw); }, dgo: (_, b) => hold(b, () => { const [t, , L] = chosen(); return begin(L, place(t === 'Все' ? 'все источники' : t.toLowerCase(), L)); }), dstop: () => { if (q.go) { q.go.stop = true; q.go.cut.abort(); tick(); } }, dpast: () => { q.more = true; h.redraw('', draw); },
    dopen: (id, b) => hold(b, async () => { const r = await api('/api/diag/' + id); q.run = { ...r, kept: true }; Object.assign(q, { keep: true, step: '', n: PAGE }); const n = count().n; q.f = ['down', 'format', 'dim'].find(k => n[k]) || ''; draw(); to(); }), dclose: () => { Object.assign(q, { run: null, T: null, step: '', f: '' }); h.redraw('[data-act="dgo"]', draw); past(); },
    df: k => { q.f = q.f === k ? '' : k; q.n = PAGE; h.redraw(`[data-act="df"][data-v="${k}"]`, draw); }, dnext: () => { q.n += PAGE * 4; h.redraw('', draw); }, dkind: k => { q.kind = k; q.n = PAGE; h.redraw(`[data-act="dkind"][data-v="${k}"]`, draw); },
    dmore: () => again1(of(['open'])), dagain: () => again1(of(FAIL)), dthese: () => again1(these()), dtry: () => { Object.assign(q, { step: 'try', kind: 'all', n: PAGE }); draw(); to(); }, dback: () => { q.step = ''; q.n = PAGE; draw(); to(); }, drun: () => work(picked().map(p => p.s), true), dretry: () => work(again(), true),
    dmark: (_, b) => hold(b, () => h.mark(mk)), dcsv: () => { save(file() + '.csv', csv(q.run, h.titleOf), 'text/csv'); toast('Скачал таблицу. Открывается в Excel и Numbers'); }, djson: () => { save(file() + '.json', json(q.run, h.titleOf)); toast('Скачал'); },
  };
  return {
    act, begin: (ids, t, all) => { const M = new Map(h.raw().map(s => [s.id, s])); q.f = ''; return begin(ids.map(id => M.get(id)), place(t), all); }, busy: () => !!q.go,
    open: tid => { if (!q.go) { if (q.tid !== tid) Object.assign(q, { run: null, T: null, step: '', f: '', pick: '', past: null, more: false }); q.tid = tid; } draw(); past(); },
    soft: () => { if (!q.go && $('#gdiag')) h.redraw('', draw); }, leave: () => { if (q.go) { q.go.stop = true; q.go.cut.abort(); q.go = null; q.run = null; } },
  };
}
