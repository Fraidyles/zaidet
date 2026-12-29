// Личный кабинет и страница друга: только разметка и нажатия. Данные держит cloud.js, вкусы сравнивает match.js.
import { my, ON, load, loaded, auth, choose, named, invite, rotate, accept, decline, part, advise, waiting, mate, refresh, why, sync } from './cloud.js';
import { match, best, gifts } from './match.js';
import { stories, watched, train, mark } from './engine.js';
const SECS = [['', 'Всё'], ['film', 'Фильмы'], ['anime', 'Аниме'], ['series', 'Сериалы'], ['toon', 'Мультфильмы']];
const inApp = () => /; wv\)|FBAN|Instagram|Telegram/i.test(navigator.userAgent) || (/iPhone|iPad/.test(navigator.userAgent) && !/Safari\//.test(navigator.userAgent)); // внутри мессенджера Google вход не пускает
const and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' и ' + l.at(-1);
const LOVE = { интрига: 'интригу', романтика: 'романтику', постановка: 'красивую картинку', крючок: 'когда цепляет с первой серии', странность: 'странное', темп: 'быстрый темп', 'сильный герой': 'сильного героя', 'герой в центре': 'истории про одного героя' };
export function club(d) {
  const { app, sheet, P, M, byId, cat, esc, qt, chip, cta, poster, tile, tint, toast, pct, pl, open, own } = d;
  const v = { sec: '', full: false, mode: '', link: '', sure: '', note: '' }; // что раскрыто на странице
  const $ = s => document.querySelector(s), self = () => P(my.pid) || P(), count = p => Object.values(p.ratings).filter(r => r.s).length, on = () => my.state === 'in';
  const fail = e => { const t = why(e); if (t) toast(t); }, busy = async (b, fn) => { if (b) b.disabled = true; try { return await fn(); } catch (e) { fail(e); } finally { if (b?.isConnected) b.disabled = false; } };
  const txt = (t, act, val = '', more = '') => `<button class="txt" data-act="${act}" data-v="${esc(val)}" ${more}>${t}</button>`, blk = (h, body) => `<section class="cb"><h2>${h}</h2>${body}</section>`;

  // ——— вход ———
  function door() {
    if (!ON) return '';
    if (my.state === 'wait') return '<section class="cb"><p class="wait">Открываю кабинет…</p></section>';
    if (my.state === 'lost') return `<section class="cb"><h2>Кабинет не открылся</h2><p>${esc(my.fail)}. Оценки на месте, сайт работает как обычно.</p><div class="acts">${cta('Попробовать ещё раз', 'creload')}</div></section>`;
    if (my.state === 'name') return blk('Как тебя зовут?', '<p>Это имя увидят друзья.</p><form class="newp" data-form="cname"><input name="name" maxlength="24" autocomplete="given-name" placeholder="Имя" aria-label="Имя" required><button class="go">Дальше</button></form>');
    if (my.state === 'ask') return blk('Чьи это оценки?', `<p>В кабинете уже ${pl(my.ask.there, 'оценка', 'оценки', 'оценок')}. На этом устройстве ещё ${my.ask.here}, имя: ${esc(my.ask.name)}.</p><div class="acts">${cta('Всё моё, сложить', 'cask', 'join')}${cta('Это другой человек', 'cask', 'new', 'alt')}</div>`);
    if (on()) return my.fail ? `<section class="cb"><p>${esc(my.fail)}. Оценки пока сохраняются на этом устройстве.</p></section>` : '';
    const mode = v.mode || 'new', p = P(), inv = my.invite && !my.invite.gone;
    return `<section class="cb door"><h2>${inv ? 'Войди, чтобы ответить' : 'Войди и зови друзей'}</h2><p>Увидите топы друг друга, сможете советовать и подбирать на двоих. А твои оценки откроются на любом устройстве.</p>
      ${inApp() ? '<p><b>Ты внутри мессенджера, Google здесь войти не даст.</b> Открой ссылку в Safari или Chrome либо войди по почте.</p>' : ''}
      <div class="acts">${cta('Войти через Google', 'cgoogle')}${txt('Войти по почте', 'cmail', '', `aria-expanded="${!!v.mode}"`)}</div>
      ${v.mode ? `<form class="mail" data-form="cmail"><div class="ws">${chip('Я здесь впервые', mode === 'new', 'cmode', 'new')}${chip('Кабинет уже есть', mode === 'old', 'cmode', 'old')}</div>
        ${mode === 'new' && !p ? '<label>Имя<input name="name" maxlength="24" autocomplete="given-name" required></label>' : ''}<label>Почта<input name="email" type="email" autocomplete="email" required></label><label>Пароль<input name="pass" type="password" minlength="6" autocomplete="${mode === 'new' ? 'new' : 'current'}-password" required></label>
        <div class="acts"><button class="go">${mode === 'new' ? 'Создать кабинет' : 'Войти'}</button>${mode === 'old' ? txt('Забыл пароль', 'creset2') : ''}</div></form>` : ''}
      <p class="sub">Друзья увидят имя, оценки и что ты смотрел. Почту, причины оценок и ответы на вопросы не увидят.</p></section>`;
  }
  const call = () => { const i = my.invite; if (!i) return ''; // открыли ссылку-приглашение
    if (i.gone) return `<section class="cb call"><h2>Ссылка больше не работает</h2><p>Попроси друга прислать новую.</p><div class="acts">${txt('Понятно', 'cno')}</div></section>`;
    if (!i.name) return my.state === 'out' ? '<section class="cb call"><h2>Тебя зовут в друзья</h2></section>' : '';
    if (i.own) return `<section class="cb call"><h2>Это твоя ссылка</h2><p>Отправь её другу: он откроет, войдёт, и вы увидите топы друг друга.</p><div class="acts">${txt('Понятно', 'cno')}</div></section>`;
    if (i.old) return `<section class="cb call"><h2>${esc(i.name)} уже у тебя в друзьях</h2><div class="acts">${txt('Понятно', 'cno')}</div></section>`;
    return `<section class="cb call"><h2>${esc(i.name)} зовёт тебя в друзья</h2>${on() ? `<p>Вы увидите оценки друг друга.</p><div class="acts">${cta('Добавить в друзья', 'cyes')}${txt('Не сейчас', 'cno')}</div>` : ''}</section>`; };

  // ——— кабинет ———
  const chance = (x, pid) => pct(M(pid || (P(my.pid) ? my.pid : undefined)).predict(x).p);
  function inbox() { const l = waiting(); if (!l.length) return ''; const by = new Map(); for (const s of l) by.set(s.item, [...(by.get(s.item) || []), s]);
    return blk('Тебе советуют', `<div class="recs">${[...by].slice(0, 12).map(([id, L]) => { const x = byId().get(id); return `<article class="rec" data-c="${id}"><button data-act="title" data-v="${id}" aria-label="${esc(x.t)}">${poster(x)}</button><div><h3>${esc(x.t)}</h3><p class="odds"><b>${chance(x)}%</b> что зайдёт</p>${L.map(s => `<p><b>${esc(mate(s.from).name)}</b>${s.note ? ': ' + esc(s.note) : ' советует'}</p>`).join('')}<div class="acts">${cta('Буду смотреть', 'watch', id)}${txt('Не моё', 'skip', id + '|no')}</div></div></article>`; }).join('')}</div>`); }
  // сравниваем то, что видно обоим, то есть одни баллы: тогда процент у двоих одинаковый
  let lean = {}; const plain = p => { const k = p.id + JSON.stringify(Object.entries(p.ratings).map(([i, r]) => [i, r.s])); if (lean.k !== k) { const q = { ...p, pairs: {}, traits: {}, meta: {}, ratings: Object.fromEntries(Object.entries(p.ratings).filter(a => a[1].s).map(([i, r]) => [i, { s: r.s }])) }; lean = { k, q, m: train(q, byId()) }; } return lean; };
  const fit = f => { const a = plain(self()); return match(a.q, f.prof, a.m, M(f.id), cat(), byId()); };
  function mates() {
    if (!on() || my.invite && !my.friends.length) return ''; const rows = my.friends.map(f => { const m = fit(f), top = best(f.prof, M(f.id), byId())[0]?.x, n = my.got.filter(s => s.from === f.uid && waiting().includes(s)).length;
      return `<button class="mate" data-act="cfriend" data-v="${f.uid}" ${top ? `data-c="${top.id}"` : ''}>${top ? poster(top) : '<span class="po"></span>'}<span><b>${esc(f.name)}</b><small>${[m ? `вкусы совпадают на ${pct(m.p)}%` : 'мало оценок, чтобы сравнить', pl(count(f.prof), 'оценка', 'оценки', 'оценок'), n ? pl(n, 'совет', 'совета', 'советов') + ' тебе' : ''].filter(Boolean).join(', ')}</small></span></button>`; }).join('');
    return blk(my.friends.length ? 'Друзья' : 'Друзей пока нет', `${rows ? `<div class="mates">${rows}</div>` : '<p>Отправь ссылку: друг откроет её, войдёт, и вы увидите топы друг друга.</p>'}<div class="acts">${cta('Позвать друга', 'cinvite', '', rows ? 'alt' : '')}</div>${v.link ? `<div class="linkb"><p id="clink">${esc(v.link)}</p><div class="acts">${cta('Скопировать', 'ccopy')}${navigator.share ? txt('Отправить', 'cshare') : ''}${txt('Сделать новую', 'crotate')}</div><p class="sub">Кто откроет ссылку, сможет стать твоим другом и увидеть оценки. Новая ссылка отключает старую.</p></div>` : ''}`); }
  const fate = s => { const p = mate(s.to).prof, r = p.ratings[s.item]?.s; return r ? `<b>${mark(r)}</b>` : watched(p, s.item) ? 'смотрено, без оценки' : s.st === 'watch' ? 'в планах' : s.st === 'no' ? 'мимо' : 'пока без ответа'; };
  const given = (l, who) => { l = l.filter(s => byId().has(s.item)); if (!l.length) return ''; const done = l.filter(s => mate(s.to).prof.ratings[s.item]), hit = done.filter(s => mate(s.to).prof.ratings[s.item].s >= 7).length;
    return blk('Твои советы', `${done.length ? `<p>Зашло ${hit} из ${done.length}.</p>` : ''}<ol class="parts gave">${[...done, ...l.filter(s => !done.includes(s))].slice(0, 30).map(s => `<li><button data-act="title" data-v="${s.item}">${esc(byId().get(s.item).t)}</button><small>${who ? esc(mate(s.to).name) + ': ' : ''}${fate(s)}</small></li>`).join('')}</ol>`); };
  const secs = p => { const has = SECS.filter(s => !s[0] || best(p, M(p.id), byId(), s[0], 1).length); return has.length > 2 ? `<div class="ws">${has.map(s => chip(s[1], v.sec === s[0], 'csec', s[0])).join('')}</div>` : ''; };
  function top(p, mine) {
    if (v.sec && !best(p, M(p.id), byId(), v.sec, 1).length) v.sec = '';
    const all = v.full ? Object.entries(p.ratings).map(([id, r]) => ({ x: byId().get(id), s: r.s })).filter(q => q.x && q.s && (!v.sec || d.kind(q.x) === v.sec)).sort((a, b) => b.s - a.s) : best(p, M(p.id), byId(), v.sec).slice(0, 12), me = self();
    const note = x => { if (mine) return ''; const r = me?.ratings[x.id]?.s; return r ? 'у тебя ' + mark(r) : me && watched(me, x.id) ? 'ты смотрел' : me ? 'тебе ' + chance(x) + '%' : ''; };
    return blk(v.full ? 'Все оценки' : mine ? 'Твой топ' : 'Топ', `${secs(p)}${all.length ? `<div class="${v.full ? 'shelf' : 'strip'}">${all.map(q => tile(q.x, { s: q.s }, 'title', q.x.id, note(q.x))).join('')}</div>` : `<p>${mine ? 'Здесь будут твои оценки от 7 и выше.' : 'Высоких оценок пока нет.'}</p>`}<div class="acts">${mine ? '<a class="txt" href="#rated">Все мои оценки</a>' : txt(v.full ? 'Только топ' : 'Все оценки: ' + count(p), 'cfull')}</div>`); }
  function account() {
    if (!on()) return `<div class="acts foot">${txt('Профили и перенос', 'people')}</div>`;
    const u = my.user; return `<div class="acts foot">${my.admin === 'yes' ? '<a class="txt" href="#sources">Источники видео</a>' : ''}${txt('Настройки кабинета', 'fold', 'cset', 'aria-expanded="false"')}${txt('Профили и перенос', 'people')}</div><section class="fold cb" id="cset" hidden><p>Вход: ${u.google ? 'Google' : 'почта'}${u.email ? ', ' + esc(u.email) : ''}. Оценки одинаковые на всех устройствах, где ты вошёл.</p><p class="sub">Друзья видят имя, оценки, что ты смотрел и что просил не предлагать. Почту, причины и ответы на вопросы не видят.</p>
      <div class="acts">${txt('Выйти', 'cleave')}${txt('Удалить кабинет', 'ckill')}</div>${v.sure === 'kill' ? `<form class="mail" data-form="ckill"><p><b>Удалить кабинет насовсем?</b> Из общей базы исчезнут оценки, друзья и советы. На этом устройстве оценки останутся.</p>${u.google ? '<p>Google попросит подтвердить, что это ты.</p>' : '<label>Пароль<input name="pass" type="password" autocomplete="current-password" required></label>'}<div class="acts"><button class="go">Удалить</button>${txt('Не удалять', 'ckeep')}</div></form>` : ''}</section>`; }
  function view() {
    const p = self(), n = p ? count(p) : 0; if (ON && my.state === 'out') load().catch(() => {}); // заранее: окно Google откроется только сразу по нажатию
    app.innerHTML = `<section class="page club"><div class="who"><h1>${esc(p?.name || 'Кабинет')}</h1>${p ? `<p>${pl(n, 'оценка', 'оценки', 'оценок')}${on() && my.friends.length ? ', ' + pl(my.friends.length, 'друг', 'друга', 'друзей') : ''}</p>` : ''}</div>
      ${call()}${door()}${on() && n < 5 ? blk('Расскажи о своём вкусе', `<p>Пара минут вопросов, и заработают советы и сравнение с друзьями.</p><div class="acts">${cta('Начать', 'chello')}</div>`) : ''}${inbox()}${mates()}${p && n ? top(p, true) : ''}${on() ? given(my.sent, true) : ''}${account()}</section>`;
    d.dress(p && best(p, M(p.id), byId())[0]?.x); tint(app);
  }

  // ——— страница друга ———
  function friend(uid) {
    const f = mate(uid), me = self(); if (!f || !me) return my.state === 'wait' ? (app.innerHTML = '<section class="page club"><p class="wait cb">Открываю…</p></section>') : (location.hash = 'me');
    const m = fit(f), like = gifts(f.prof, me, M(me.id), byId(), stories(cat(), [me])).filter(q => !me.watch[q.x.id] && !me.skip[q.x.id]).slice(0, 12), name = esc(f.name);
    const talk = m ? [m.same.length ? `Оба любите ${and(m.same.map(t => LOVE[t] || t))}.`.replace('любите когда', 'любите, когда') : '', m.diff.length ? `Поспорите: ${m.diff.map(q => `${q.name === 'крючок' ? 'нужно ли цеплять сразу' : q.name} (${q.a > 0 ? 'ты за' : 'ты против'})`).join(', ')}.` : ''].filter(Boolean).join(' ') : '';
    app.innerHTML = `<section class="page club"><div class="who">${txt('Все друзья', 'cab')}<h1>${name}</h1>${m ? `<p class="odds"><b>${pct(m.p)}%</b> вкусы совпадают <span>${m.n ? pl(m.n, 'общая оценка', 'общие оценки', 'общих оценок') : 'общих оценок нет, сужу по вкусам'}</span></p>` : `<p>Чтобы сравнить вкусы, нужно хотя бы по пять оценок у каждого.</p>`}${talk ? `<p class="pt">${esc(talk)}</p>` : ''}
      <div class="acts">${cta('Подобрать на двоих', 'cduo', f.id)}${cta('Посоветовать', 'cgift', f.uid, 'alt')}</div></div>
      ${top(f.prof)}
      ${like.length && !v.full ? blk('Из любимого, что ты не видел', `<div class="strip">${like.map(q => tile(q.x, { s: q.s }, 'title', q.x.id, 'тебе ' + pct(q.p) + '%')).join('')}</div>`) : ''}
      ${m?.fight.length ? blk('Тут вы не сошлись', `<ol class="parts gave">${m.fight.slice(0, 6).map(r => `<li><button data-act="title" data-v="${r.x.id}">${esc(r.x.t)}</button><small>ты: <b>${r.a}</b>, ${name}: <b>${r.b}</b></small></li>`).join('')}</ol>`) : ''}
      ${given(my.sent.filter(s => s.to === f.uid))}
      <div class="acts foot">${v.sure === f.uid ? `<p><b>Убрать из друзей?</b> Вы перестанете видеть оценки друг друга, советы сотрутся у обоих.</p>${cta('Убрать', 'cpart', f.uid)}${txt('Оставить', 'ckeep')}` : txt('Убрать из друзей', 'csure', f.uid)}</div></section>`;
    d.dress(best(f.prof, M(f.id), byId())[0]?.x); tint(app);
  }

  // ——— в карточке тайтла ———
  const extra = id => { if (!on()) return ''; const l = my.friends.map(f => [f, f.prof.ratings[id]?.s]).filter(a => a[1]), r = waiting().filter(s => s.item === id); return `${r.map(s => `<p><b>${esc(mate(s.from).name)} советует.</b> ${esc(s.note)}</p>`).join('')}${l.length ? `<p><b>Друзья.</b> ${l.map(([f, s]) => `${esc(f.name)}: ${mark(s)}`).join(', ')}.</p>` : ''}`; };
  const button = id => on() && !own(id) ? txt('Посоветовать', 'cadvise', id, 'aria-expanded="false"') : '';
  function panel(id, uid) {
    const e = $('#adv'); if (!e) return; const x = byId().get(id), free = [], no = [];
    for (const f of my.friends) { const s = my.sent.find(q => q.to === f.uid && q.item === id), r = f.prof.ratings[id]?.s; if (r || watched(f.prof, id)) no.push(`${f.name}: ${r ? 'уже есть оценка ' + mark(r) : 'уже смотрено'}`); else if (s) no.push(`${f.name}: ты уже советовал`); else free.push(f); }
    const pick = uid && free.some(f => f.uid === uid) ? uid : free.length === 1 ? free[0].uid : '';
    e.innerHTML = !my.friends.length ? `<h3>Друзей пока нет</h3><p>Позови кого-нибудь, и сможешь советовать.</p><div class="acts">${cta('Позвать друга', 'cab')}</div>` : `<h3>Кому посоветовать?</h3>${free.length ? `<form data-form="cadvise" data-v="${id}"><div class="ws">${free.map(f => chip(`${f.name}, ${chance(x, f.id)}%`, f.uid === pick, 'cto', f.uid)).join('')}</div><p class="sub">Процент: насколько это зайдёт другу.</p><label>Пара слов, если хочешь<input name="note" maxlength="140" autocomplete="off"></label><div class="acts"><button class="go">Отправить совет</button></div></form>` : ''}${no.length ? `<p class="sub">${esc(no.join('. '))}.</p>` : ''}`;
    e.hidden = false; $('[data-act="cadvise"]')?.setAttribute('aria-expanded', true); if (uid) e.scrollIntoView({ block: 'nearest' });
  }
  function present(uid) { // что из моего любимого подойдёт другу
    const f = mate(uid), me = self(), sent = new Set(my.sent.filter(s => s.to === uid).map(s => s.item)), l = gifts(me, f.prof, M(f.id), byId(), stories(cat(), [f.prof])).filter(q => !sent.has(q.x.id) && !own(q.x.id)).slice(0, 18);
    sheet.innerHTML = `<div class="sh"><button class="x" data-act="close">Закрыть</button><h2>${esc(f.name)}: что посоветовать</h2><p>${l.length ? `Это твоё любимое, чего твой друг ещё не видел. Процент: насколько зайдёт.` : 'Всё твоё любимое другу уже знакомо.'} Другое ищи в каталоге: в карточке есть кнопка «Посоветовать».</p><div class="shelf">${l.map(q => tile(q.x, { s: pct(q.p) + '%' }, 'cgive', uid + '|' + q.x.id, 'у тебя ' + mark(q.s))).join('')}</div></div>`; tint(sheet); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  }

  const go = h => { if (sheet.open) sheet.close(); if (location.hash.slice(1) === h) d.render(); else location.hash = h; };
  const copy = async () => { try { await navigator.clipboard.writeText(v.link); toast('Ссылка скопирована. Отправь её другу'); } catch { getSelection().selectAllChildren($('#clink')); toast('Скопируй выделенную ссылку'); } };
  const act = {
    cab: () => { v.full = false; v.sec = ''; v.sure = ''; go('me'); }, cfriend: u => { v.full = false; v.sec = ''; v.sure = ''; go('u=' + u); }, creload: () => location.reload(), chello: () => d.hello(),
    cgoogle: (_, b) => { const job = loaded() ? auth.google() : load().then(() => auth.google()); return busy(b, async () => { await job; scrollTo(0, 0); }); }, cmail: () => { v.mode = v.mode ? '' : 'new'; d.render(true); if (v.mode) $('.mail input')?.focus(); }, cmode: m => { const e = $('.mail [name=email]')?.value; v.mode = m; d.render(true); if (e) $('.mail [name=email]').value = e; },
    creset2: (_, b) => { const e = $('.mail [name=email]'); if (!e.reportValidity()) return; return busy(b, async () => { await load(); await auth.reset(e.value.trim()); toast('Если такой кабинет есть, письмо уже в пути. Проверь и «Спам»'); }); },
    cask: (c, b) => busy(b, () => choose(c)), cno: () => decline(), cyes: (_, b) => busy(b, async () => { const f = await accept(); toast(f ? `${f.name} теперь у тебя в друзьях` : 'Готово'); if (count(self()) < 5) d.hello(); else if (f) act.cfriend(f.uid); }),
    cinvite: (_, b) => v.link ? (v.link = '', d.render(true)) : busy(b, async () => { v.link = await invite(); d.render(true); $('.linkb')?.scrollIntoView({ block: 'nearest' }); }), ccopy: copy, cshare: () => navigator.share({ title: 'Зайдёт?', text: 'Давай сравним, что нам нравится смотреть', url: v.link }).catch(() => {}), crotate: (_, b) => busy(b, async () => { v.link = await rotate(); d.render(true); toast('Старая ссылка больше не работает'); }),
    csec: s => { v.sec = s; d.render(true); }, cfull: () => { v.full = !v.full; d.render(true); }, cduo: id => d.duo(my.pid, id), cgift: u => present(u), cgive: k => { const [u, id] = k.split('|'); open(id); panel(id, u); },
    cadvise: id => { const e = $('#adv'); if (e.hidden) panel(id); else { e.hidden = true; $('[data-act="cadvise"]').setAttribute('aria-expanded', false); } }, cto: (_, b) => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'),
    csure: u => { v.sure = u; d.render(true); }, ckeep: () => { v.sure = ''; d.render(true); if ($('#cset')) $('#cset').hidden = false; }, cpart: (u, b) => busy(b, async () => { await part(u); v.sure = ''; v.link = ''; toast('Убрал. Твоя ссылка-приглашение сменилась'); act.cab(); }),
    ckill: () => { v.sure = 'kill'; d.render(true); $('#cset').hidden = false; $('#cset').scrollIntoView({ block: 'nearest' }); }, cleave: (_, b) => busy(b, async () => { await auth.leave(); v.link = ''; toast('Вышел. Оценки остались на этом устройстве'); })
  };
  const form = async (f, e) => {
    const D = new FormData(e.target), b = e.target.querySelector('.go');
    if (f === 'cname') { const n = String(D.get('name')).trim(); if (n) await busy(b, () => named(n)); }
    else if (f === 'cmail') await busy(b, async () => { await load(); const m = String(D.get('email')).trim(), p = String(D.get('pass')); if (v.mode === 'old') await auth.enter(m, p); else await auth.join(m, p, String(D.get('name') || '').trim()); v.mode = ''; scrollTo(0, 0); });
    else if (f === 'ckill') await busy(b, async () => { await auth.kill(D.get('pass')); v.sure = ''; toast('Кабинет удалён'); });
    else if (f === 'cadvise') { const to = [...e.target.querySelectorAll('[data-act="cto"][aria-pressed="true"]')].map(c => c.dataset.v); if (!to.length) return toast('Выбери, кому'), true; await busy(b, async () => { for (const u of to) await advise(u, e.target.dataset.v, String(D.get('note') || '')); toast('Совет отправлен'); $('#adv').hidden = true; $('[data-act="cadvise"]')?.setAttribute('aria-expanded', false); }); }
    else return false; return true;
  };
  return { act, form, view, friend, extra, button, badge: () => waiting().length, seen: () => { refresh().catch(() => {}); sync().catch(() => {}); } };
}
