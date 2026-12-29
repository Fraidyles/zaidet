// Ядро плеера: озвучка и источник, переход при сбое, место и выбор зрителя, журнал сбоев.
// Как играет конкретный источник, знает только его адаптер в providers/, здесь о YouTube, HLS или iframe нет ни слова.
import { provider, place } from './registry.js';
import { spoil, bad, site, sites, keeper, report } from './store.js';
import { total, offset, where, done, back, key, same, episodes, after, queue, voice, voices, voiceName, shut, shaky, clock, epName } from './time.js';
// wait — сколько ждём ответа, brief — сколько ждём площадку, которая недавно молчала, stall — видео стоит: просим адаптер соединиться заново, give — сколько даём ему на это,
// ads — сколько терпим там, где может идти реклама, good — столько проиграло, значит источник живой
const PACE = { wait: 15000, brief: 7000, stall: 12000, give: 15000, ads: 45000, good: 10 }, HOPS = 5, MUM = new Set(['silent', 'frame-timeout']);
const Q = '~q', V = '~v:', P = '~p'; // под этими ключами в профиле рядом с местом просмотра лежат качество, озвучка тайтла и последняя площадка

// h: esc, pid(), prof(), write(pid, ключ, запись, в кабинет ли), start() — перед запуском; load и pace подменяет проверка
export function cinema(h) {
  let c = null, drag = false; const { esc, load = provider } = h, pace = { ...PACE, ...h.pace }, txt = (t, v, x = '') => `<button class="txt" data-act="film" data-v="${v}"${x}>${t}</button>`, pick = (t, v, on) => `<button class="w" data-act="film" data-v="${esc(v)}" aria-pressed="${!!on}">${esc(t)}</button>`, big = (t, v) => `<button class="go" data-act="film" data-v="${esc(v)}">${esc(t)}</button>`;
  const $ = s => c.box.querySelector(s), here = () => c && c.box.isConnected && c.box.closest('dialog')?.open !== false, can = k => c.can?.[k], rec = k => h.prof()?.play?.[k], saved = ep => rec(key(c.x.id, ep)), health = s => sites()[place(s)];
  const label = s => [s.site, s.q].filter(Boolean).join(', '), len = () => c.src ? total(c.src.parts) || (c.src.parts.length === 1 ? c.real : 0) || 0 : 0;
  const list = () => queue(c.list, c.ep, bad(), Date.now(), { by: c.voice, shut: s => shut(health(s)), like: c.place ? s => place(s) === c.place : null }); // то, что можно включить сейчас: только выбранная озвучка
  const named = k => voiceName(c.list.find(s => voice(s) === k) || { voice: c.name });

  // here: карточка ещё открыта. Смотрим сами каждую секунду: пока вкладка в фоне, событие о закрытии окна браузер придерживает, и фильм играл бы дальше
  function open(box, x, L, ep) {
    stop(); h.start?.(); const m = rec(V + x.id); c = { box, x, list: L, voice: null, pref: m?.v ?? null, alt: m?.a ?? null, name: m?.n || '', place: m?.p || rec(P)?.p || '', run: 0, tried: new Set(), hops: [], t: 0, d: 0, msg: '', log: [], q: rec(Q)?.h || 0, keep: keeper(h.pid(), h.write) };
    box.innerHTML = '<section class="blk vw"><div class="vb"></div><div class="vk"></div><div class="vm" role="status"></div><div class="vc"></div></section>'; bar(); go(ep || episodes(L)[0] || null);
  }
  function go(ep) {
    rest(); const q = saved(ep); Object.assign(c, { ep, season: ep?.s, marked: '', src: null, over: false, twice: false, t: q && !q.ok ? back(q.t) : 0 }); c.tried.clear(); if (!c.list.some(s => same(s, ep))) return say('Для этой серии источника пока нет.');
    // pref — любимая озвучка, alt — замена, на которую зритель уже согласился. Любимая есть в этой серии — берём её, нет — замену, второй раз не спрашивая. Ещё не выбирали — ту, что стоит первой
    c.voice = null; c.pref ??= voice(list()[0]); const has = (k, up) => k != null && c.list.some(s => same(s, ep) && voice(s) === k && !(up && shut(health(s)))), swap = !has(c.pref, true) && has(c.alt, true); c.voice = swap ? c.alt : c.pref;
    next(swap ? `Озвучка «${named(c.pref)}» ${has(c.pref) ? 'сейчас не отвечает' : 'в этой серии не найдена'}, включаю «${named(c.alt)}»` : '');
  }
  // следующий источник в той же озвучке. Нет такого — спрашиваем, сами озвучку не меняем
  function next(why = '', e) { const s = list().find(q => !c.tried.has(q.id)); if (s) return start(s, c.t, why);
    // плеер промолчал, а включить больше нечего: один раз пробуем его же заново. Вживую у VK так зависала загрузка здоровых роликов, и повтор помогал
    const q = c.src; if (e && MUM.has(e.code) && !c.twice && list().includes(q)) { start(q, c.t, '', true); c.twice = true; return say(`${label(q)} молчит. Пробую ещё раз…`); } lack(e);
  }
  function lack(e) {
    const mine = list().length, was = c.live, o = voices(c.list, c.ep), n = o.filter(v => v.k !== c.voice).length, name = named(c.voice); rest(); if (!mine) c.src = null;
    const why = e ? `${was ? 'Остановилось' : 'Не запустилось'}: ${e.text}. ` : '', none = !mine ? c.ep ? `Этой серии в озвучке «${name}» нет.` : `Озвучки «${name}» здесь больше нет.` : n ? `В озвучке «${name}» других источников нет.` : mine > 1 ? 'Все источники перепробованы.' : 'Других источников пока нет.';
    say(why + none + (n ? ' Включить другую?' : ''), n ? `<div class="acts">${o.map((v, i) => v.k === c.voice ? '' : big(v.n, 'swap|' + i)).join('')}</div>` : '');
  }
  // что выбрал зритель, помним: озвучку и согласованную замену по тайтлу, площадку по тайтлу и последнюю вообще
  function remember(site) {
    const k = V + c.x.id, m = rec(k), at = Date.now(), p = site ? c.place : m?.p; if (m?.v !== c.pref || (m?.a ?? null) !== c.alt || (m?.p || '') !== (p || '')) h.write(h.pid(), k, { v: c.pref, n: named(c.pref), ...(c.alt != null ? { a: c.alt } : {}), ...(p ? { p } : {}), at }, true);
    if (site && rec(P)?.p !== c.place) h.write(h.pid(), P, { p: c.place, at }, true);
  }

  // ——— запуск. run растёт с каждым пуском, поэтому опоздавшие события прошлого источника никуда не попадают. full — зритель попросил сам, ждём сколько положено
  async function start(src, at, why = '', full) {
    halt(); const run = c.run, me = c, now = Date.now(), { i, t } = where(src.parts, at), v = document.createElement('div'), mine = f => (...a) => { if (c === me && c.run === run) here() ? f(...a) : stop(); };
    const r = health(src), short = !full && (shut(r) || shaky(r) && list().some(q => q !== src && !c.tried.has(q.id))), late = ms => { clearTimeout(c.timer); c.timer = setTimeout(mine(() => fail({ stage: 'запуск', code: 'timeout', http: 0, soft: true, text: `не ответил за ${Math.round((Date.now() - now) / 1000)} секунд` })), ms); };
    Object.assign(c, { src, part: i, t: at, ad: 0, hush: false, deaf: false, alien: false, real: 0, live: false, on: false, want: false, good: 0, hold: t, since: now, over: false, off: false, can: null, levels: null, last: t, moved: now, tock: now, nudge: 0, healing: false, lost: false }); $('.vb').replaceChildren(v); say(why || 'Запускаю…'); tick(); late(short ? pace.brief : pace.wait);
    const on = { ready: mine(n => { clearTimeout(c.timer); if (n && src.parts.length === 1) c.real = n; c.live = true; c.moved = Date.now(); if (!can('time')) site(place(src), true); if (!why && !c.healing) say(''); else draw(); tick(); }), time: mine(time), state: mine(state), fail: mine(fail), note: mine(e => { write(e, true); draw(); }),
      heal: mine(t => { if (!c.live && !c.healing && !short) late(pace.give); c.healing = true; say(t); }), levels: mine((all, set, now) => { c.levels = { all, set, now }; draw(); }), ad: mine(yes => { c.ad = yes ? Date.now() : 0; c.moved = Date.now(); draw(); }), mute: mine(yes => { c.hush = !!yes; draw(); }), other: mine(other), end: mine(() => { if (src.parts[i + 1]) { note(true); start(src, offset(src.parts, i + 1)); } else finish(); }) };
    c.beat = setInterval(mine(watch), 1000);
    try { const p = await load(src.provider); if (c !== me || c.run !== run) return; c.can = p.can; c.page = p.page(src.parts[i].ref); draw(); const ctl = await p.mount(v, src.parts[i].ref, { at: t, q: c.q, on }); if (c === me && c.run === run) c.ctl = ctl; else ctl.stop(); }
    catch (e) { mine(fail)({ stage: 'запуск', code: e?.name || 'ошибка', http: 0, soft: e?.soft, text: String(e?.message || 'не загрузился').slice(0, 80) }); }
  }
  // В окне плеера включили другое видео: место в фильме больше не трогаем. Вернулись к своему — запускаем заново: сам плеер начал бы его сначала
  function other(yes) { if (!yes) return start(c.src, c.t, '', true); note(true); Object.assign(c, { alien: true, want: false, on: false, ad: 0 }); say(`В плеере включилось другое видео. Место в ${c.ep ? 'серии' : 'фильме'} сохранено.`, `<div class="acts">${big(`Вернуться к ${c.ep ? 'серии' : 'фильму'}`, 'again')}</div>`); tick(); }
  function halt() { clearTimeout(c.timer); clearInterval(c.beat); c.run++; c.ctl?.stop(); c.ctl = null; c.on = false; }
  function rest() { halt(); c.live = false; $('.vb').replaceChildren(); tick(); } // экран пуст, ждём зрителя
  function time(t) {
    if (c.alien) return; const now = Date.now(), step = t - c.last; if (Math.abs(step) > .04) { c.moved = now; c.last = t; } if (c.hold && t < c.hold - 10 && now - c.since < 15000) return; c.hold = 0; // первые секунды плеер ещё не дошёл до сохранённого места
    c.t = offset(c.src.parts, c.part) + t; c.d = len(); if (step > 0 && step < 3) { const was = c.good; c.good += step; if (was < pace.good && c.good >= pace.good) well(); if ((c.nudge || c.healing || c.lost) && (c.ran = (c.ran || 0) + step) > 1.5) { Object.assign(c, { nudge: 0, healing: false, lost: false, ran: 0 }); say(''); } } tick(); note();
  }
  function well() { c.tried.clear(); c.twice = false; spoil(c.src.id, false); site(place(c.src), true); if (c.msg && !c.nudge) say(''); if (new Set(c.list.map(voice)).size > 1) remember(); } // играет — источник и площадка живы, озвучка зрителю подошла
  function state(s) { if (c.alien) return; const want = s !== 'pause'; if (want && !c.want) c.moved = Date.now(); c.want = want; c.on = s === 'play'; if (!want) note(true); tick(); }
  // Раз в секунду: идёт ли видео. Пауза, свёрнутая вкладка и спящий компьютер — не зависание. Кто о времени не сообщает, о том и не гадаем
  function watch() {
    const now = Date.now(), slept = now - c.tock > 5000; c.tock = now; if (!can('time') || !c.live || !c.want || document.hidden || drag || slept || (c.ad && now - c.ad < 3e5)) { c.moved = now; return; } if (now - c.moved < pace.stall) return;
    if (!navigator.onLine) { if (!c.lost) { c.lost = true; c.ran = 0; say('Нет интернета. Продолжу сам, когда он появится.'); } return; }
    if (can('ads')) { if (!c.nudge && now - c.moved > pace.ads) { c.nudge = now; c.ran = 0; say('Видео стоит на месте. Если это не реклама, нажми «Не играет».'); } return; }
    if (!c.nudge) { c.nudge = now; c.ran = 0; write({ stage: 'зависание', code: 'stall', http: 0, text: `видео стоит ${Math.round((now - c.moved) / 1000)} секунд` }, true); say('Видео встало, восстанавливаю…'); return c.ctl?.retry?.(); }
    if (now - c.nudge > pace.give) { const l = c.log.filter(e => e.src === c.src.id && e.code !== 'stall').at(-1); fail({ stage: 'зависание', code: 'stall', http: l?.http || 0, soft: true, text: l && now - l.at < 6e4 ? l.text : 'видео встало и не пошло' }); }
  }
  addEventListener('online', () => { if (!here()) return; if (c.off) return start(c.src, c.t, '', true); if (c.lost) { Object.assign(c, { moved: Date.now(), nudge: 0 }); say('Интернет вернулся, продолжаю…'); c.ctl?.retry?.(); } });
  function write(e, soft) { const r = { at: Date.now(), src: c.src.id, by: c.src.provider, site: c.src.site, sec: Math.round(c.t), ...e, soft: !!soft }; c.log.push(r); if (c.log.length > 30) c.log.shift(); if (!soft) report({ ...r, id: c.x.id }); }
  // Источник не сработал. Временное — отдыхает вся площадка, сломан сам источник — помним его одного. Без интернета не виноват никто
  function fail(e) {
    note(true); const s = c.src, now = Date.now(); if (!navigator.onLine) { write({ ...e, text: 'нет интернета' }); rest(); c.off = true; return say('Нет интернета. Место сохранено, продолжу сам, когда он появится.'); }
    write(e); if (e.soft) site(place(s), false); else if (e.soft === false) spoil(s.id, true); c.tried.add(s.id);
    if (e.code !== 'user') { c.hops = c.hops.filter(t => now - t < 3e5); if (c.hops.push(now) > HOPS) { c.hops = []; rest(); return say('Источники обрываются один за другим. Место сохранено, попробуй позже или выбери другой.'); } }
    next(`${label(s)}: ${e.text}. Включил другой источник с того же места${voices(c.list, c.ep).length > 1 ? ', озвучка та же' : ''}.`, e);
  }

  // ——— место просмотра: по произведению и серии, источник на него не влияет. hand — место назвал сам зритель: у окна без вестей другого способа нет
  function note(now, hand) {
    if (!c?.src || c.over || (!c.live && !c.good) || (!can('time') && !hand)) return; const t = Math.round(c.t), d = Math.round(len()); if (done(t, d)) return seen(); if (t < 30 && !saved(c.ep)) return;
    c.keep(key(c.x.id, c.ep), { t, d, at: Date.now(), ...(can('time') ? {} : { est: 1 }) }, now);
  }
  function seen() { const k = key(c.x.id, c.ep); if (c.marked === k) return; c.marked = k; const at = Date.now(), n = after(c.list, c.ep), q = n && saved(n); c.keep(k, { ok: 1, at }, true); if (n && !q?.ok) c.keep(key(c.x.id, n), { t: q?.t || 0, d: q?.d || 0, at: at + 1 }, true); } // «Продолжить» покажет следующую серию
  function finish() { seen(); rest(); c.over = true; const n = after(c.list, c.ep); say(n ? 'Серия закончилась.' : 'Досмотрел. Как тебе?', n ? big(`Дальше: ${epName(n)}`, `ep|${n.s}|${n.e}`) : `<button class="go" data-act="rate" data-v="${c.x.id}">Поставить оценку</button>`); }
  function stop() { if (!c) return; note(true); const o = c; halt(); c = null; o.box.replaceChildren(); }
  function seek(t) { const d = len(); t = Math.max(0, d ? Math.min(t, d - 3) : t); const { i, t: s } = where(c.src.parts, t); if (!c.ctl?.seek || i !== c.part) { note(true); return start(c.src, t); } Object.assign(c, { hold: 0, t, last: s, moved: Date.now(), nudge: 0, marked: '' }); c.ctl.seek(s); tick(); note(true, true); }

  // ——— вид: одно управление для всех адаптеров. Поверх чужого плеера ничего не кладём, всё под ним
  function bar() {
    $('.vk').innerHTML = `${txt('Пауза', 'toggle', ' id="vp"')}${txt('−10 с', 'jump|-10')}${txt('+10 с', 'jump|10')}<input type="range" min="0" step="1" aria-label="Место в фильме"><span class="vt"></span>`; const r = $('.vk input');
    r.addEventListener('input', () => { drag = true; $('.vt').textContent = `${clock(+r.value)} / ${clock(len())}`; r.style.setProperty('--v', r.value / (r.max || 1)); }); r.addEventListener('change', () => { drag = false; seek(+r.value); });
  }
  function tick() {
    if (!here()) return; const d = len(), b = $('.vk'), r = $('.vk input'), live = c.live && !c.over && !c.alien && (can('time') || d > 0); b.hidden = !live; if (!live) return; const p = $('#vp'), w = c.want ? 'Пауза' : 'Играть'; p.hidden = !can('pause'); for (const j of b.querySelectorAll('[data-v^="jump"]')) j.hidden = !can('time'); if (p.textContent !== w) p.textContent = w; r.hidden = !d;
    if (!drag) { r.max = Math.floor(d); r.value = c.t; r.style.setProperty('--v', d ? Math.min(1, c.t / d) : 0); r.setAttribute('aria-valuetext', clock(c.t)); $('.vt').textContent = clock(c.t) + (d ? ' / ' + clock(d) : ''); }
  }
  function say(t, extra = '') { c.msg = t; $('.vm').innerHTML = t ? `<p>${esc(t)}</p>${extra}` : ''; draw(); }
  const row = (t, b) => `<div class="vs"><h4>${t}</h4><div class="ws">${b}</div></div>`;
  function draw() {
    const s = c.src, eps = episodes(c.list), sea = [...new Set(eps.map(e => e.s))], L = c.levels, open = $('.vd')?.open, vo = voices(c.list, c.ep), q = queue(c.list, c.ep, {}, 0, { by: c.voice }), log = c.log; $('.vb').hidden = c.over || !$('.vb').firstChild; const hint = !s || !c.live || c.alien ? '' : c.ad ? 'Идёт реклама площадки, потом продолжится видео.' : !c.hush ? '' : c.ctl?.loud && !c.deaf ? 'Браузер начал видео без звука.' : 'Видео идёт без звука. Включи его кнопкой громкости внутри плеера.';
    $('.vc').innerHTML = `${hint ? `<p class="vh">${hint}</p>` : ''}${hint && !c.ad && c.ctl?.loud && !c.deaf ? `<div class="acts">${big('Включить звук', 'loud')}</div>` : ''}${s ? `<div class="acts">${c.over ? txt('Посмотреть ещё раз', 'zero') : `${c.live || c.ctl ? txt('Не играет', 'bad') : ''}${txt('Запустить ещё раз', 'again')}${can('time') === false && c.live ? txt('Досмотрел', 'done') : ''}${c.t > 30 || c.part ? txt('Сначала', 'zero') : ''}`}</div>` : ''}
      ${sea.length > 1 ? `<div class="ws">${sea.map(n => pick(n + ' сезон', 'sea|' + n, n === c.season)).join('')}</div>` : ''}${eps.length > 1 ? `<div class="ws eps">${eps.filter(e => e.s === c.season).map(e => pick((saved(e)?.ok ? '✓ ' : '') + e.e + ' серия', `ep|${e.s}|${e.e}`, same(e, c.ep))).join('')}</div>` : ''}
      ${s?.parts.length > 1 ? `<div class="ws">${s.parts.map((_, i) => pick('Часть ' + (i + 1), 'part|' + i, i === c.part)).join('')}</div>` : ''}
      ${vo.length > 1 ? row('Озвучка', vo.map((v, i) => pick(v.n, 'voice|' + i, v.k === c.voice)).join('')) : ''}
      ${q.length > 1 ? row('Источник', q.map((a, i) => pick(`${i + 1}. ${label(a)}${a !== s && shut(health(a)) ? ', не отвечает' : ''}`, 'src|' + a.id, a === s)).join('')) : ''}
      ${L && c.live ? row('Качество', pick('Авто' + (!L.set && L.now ? `, сейчас ${L.now}p` : ''), 'level|0', !L.set) + L.all.map(n => pick(n + 'p', 'level|' + n, n === L.set)).join('')) : ''}
      ${s ? `<p class="sub">${s.mine ? 'Видно только тебе. ' : ''}${esc(s.site)}, ${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.by)}</a>` : esc(s.by)}.${c.page ? ` <a href="${esc(c.page)}" target="_blank" rel="noopener">Открыть там</a>${can('time') === false ? '.' : ''}` : ''}${can('time') === false ? ` Это окно площадки: включай и ставь на паузу внутри него. Идёт ли видео и на каком оно месте, сайт не знает.${len() ? ' Чтобы запомнить место, передвинь ползунок.' : ''}` : ''}</p>` : ''}
      ${log.length ? `<details class="vd"${open ? ' open' : ''}><summary>Что случилось, подробно</summary><ul>${[...log].reverse().map(e => `<li>${new Date(e.at).toTimeString().slice(0, 8)}, ${esc(e.site)} (${esc(e.by)}), ${esc(e.stage)}, на ${clock(e.sec)}: ${esc(e.text)} <code>${esc(e.code)}${e.http ? ' ' + e.http : ''}</code></li>`).join('')}</ul></details>` : ''}`;
  }
  const DO = {
    bad: () => fail({ stage: 'зритель', code: 'user', http: 0, soft: false, text: 'отмечено «Не играет»' }), again: () => { c.tried.clear(); start(c.src, c.t, '', true); }, zero: () => { c.marked = ''; c.tried.clear(); start(c.src, 0, '', true); }, done: () => finish(),
    loud: () => { const me = c, run = c.run; c.ctl?.loud?.(); setTimeout(() => { if (c === me && c.run === run && c.hush) { c.deaf = true; draw(); } }, 1500); }, // deaf — нажали, а звука всё нет: отправляем к кнопке внутри плеера
    toggle: () => c.want ? c.ctl?.pause?.() : c.ctl?.play?.(), jump: n => seek(c.t + +n), level: n => { c.q = +n; h.write(h.pid(), Q, { h: +n, at: Date.now() }, true); c.ctl?.level?.(+n); },
    voice: i => { const v = voices(c.list, c.ep)[i]; if (!v || (v.k === c.voice && c.live)) return; note(true); c.voice = c.pref = v.k; c.alt = null; c.tried.clear(); remember(); next(); },
    swap: i => { const v = voices(c.list, c.ep)[i]; if (!v) return; if (rec(V + c.x.id)?.v == null) return DO.voice(i); c.voice = c.alt = v.k; c.tried.clear(); remember(); next(); }, // согласие на замену: любимую не забываем, в следующей серии она снова первая
    src: id => { const s = c.list.find(q => q.id === id); if (!s || (s === c.src && c.live)) return; note(true); c.voice = voice(s); c.place = place(s); c.tried.clear(); remember(true); start(s, c.t, '', true); }, part: i => { note(true); start(c.src, offset(c.src.parts, +i)); },
    sea: n => { c.season = +n; draw(); }, ep: (s, e) => { note(true); go({ s: +s, e: +e }); },
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden && c) note(true); }); addEventListener('pagehide', () => { if (c) note(true); });
  return { open, stop, here, pause: () => c?.ctl?.pause?.(), id: () => c?.x.id, act: v => { if (!here()) return; const [k, ...a] = v.split('|'); DO[k]?.(...a); },
    peek: () => c && { t: +c.t.toFixed(1), d: Math.round(len()), src: c.src?.id, voice: c.voice, part: c.part, live: c.live, on: c.on, want: c.want, msg: c.msg, ad: !!c.ad, hush: c.hush, alien: c.alien, ep: c.ep, over: c.over, levels: c.levels, mode: c.ctl?.mode, log: c.log.map(e => `${e.soft ? '~' : '!'} ${e.stage}: ${e.text} [${e.code}${e.http ? ' ' + e.http : ''}]`) } };
}
