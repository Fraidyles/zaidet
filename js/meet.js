// Знакомство: что смотришь → что видел → как тебе → что не зашло → почему → что ближе → чего не надо.
// Одни «огонь» вкуса не показывают (проверка на 400 зрителях): учат контраст, причины и выбор из двух. Поэтому здесь все три.
import { kind, BANS, PLUS, MINUS, stories, watched } from './engine.js';
import { duel, answer, samples, sameTaste } from './pick.js';
const KIND = [['film', 'Фильмы', 'Начало'], ['series', 'Сериалы', 'Во все тяжкие'], ['anime', 'Аниме', 'Наруто'], ['toon', 'Мультфильмы', 'Шрек']];
const MARK = [[10, 'Огонь'], [8, 'Зашло'], [6, 'Так себе'], [4, 'Не зашло']], STEPS = ['kinds', 'seen', 'rate', 'low', 'why', 'duel', 'stop', 'done'];
const FEW = 8, CAP = 18, DUELS = 6;
export function meet({ sheet, P, M, save, cat, byId, known, poster, pic, esc, qt, cta, chip, aspects, meta, tint, toast, say, top, pct, done }) {
  let s = null;
  const bar = () => { const n = STEPS.indexOf(s.step), f = s.step === 'rate' ? s.i / s.queue.length : s.step === 'why' ? s.wi / s.why.length : s.step === 'duel' ? s.dn / s.dmax : 0, w = [0, 6, 26, 56, 62, 74, 92, 100]; return Math.round(w[n] + (n < 7 ? (w[n + 1] - w[n]) * f : 0)); };
  // известное, вперемешку по разделам, по одному тайтлу из истории
  const lineup = n => { const p = P(), told = stories(cat(), [p]), shown = new Set(s.ids), fam = new Set(s.ids.map(i => byId().get(i).fam).filter(Boolean)), ks = KIND.map(k => k[0]).filter(k => !s.kinds.size || s.kinds.has(k)), best = new Set(known());
    const free = x => x.img && !x.pre && !x.rec && !shown.has(x.id) && !watched(p, x.id) && !(x.fam && (told.has(x.fam) || fam.has(x.fam))) && !(p.meta['no:cn'] && x.c === 'CN' && x.k === 'anime');
    const rows = ks.map(k => { const l = cat().filter(x => kind(x) === k && free(x) && (best.has(x.id) || x.y >= 1994)), r = new Map(known().map((i, n) => [i, n])); return l.sort((a, b) => (r.get(a.id) ?? 1e3 - a.pop) - (r.get(b.id) ?? 1e3 - b.pop)); }), out = [];
    for (let i = 0; out.length < n && i < 400; i++) for (const r of rows) { const x = r[i]; if (!x || out.length >= n || (x.fam && fam.has(x.fam))) continue; if (x.fam) fam.add(x.fam); out.push(x.id); } s.ids.push(...out); return out; };
  const nope = act => `<button class="txt nope" data-act="${act}" data-v="none">Ничего из этого</button>`; // прячется, как только что-то отмечено
  const gt = (i, on, t) => `<button class="gt" data-act="mtap" data-v="${i}" aria-pressed="${on}" aria-label="${esc(byId().get(i).t)}">${poster(byId().get(i))}<em>${t}</em></button>`;
  const low = () => Object.values(P().ratings).filter(r => r.s <= 6).length;
  function pickWhy() { // два любимых, непохожих друг на друга, и самое неудачное
    const l = Object.entries(P().ratings).filter(([i, r]) => r.s && byId().has(i) && !r.plus?.length && !r.minus?.length).map(([i, r]) => ({ x: byId().get(i), s: r.s })).sort((a, b) => b.s - a.s), hi = l.filter(o => o.s >= 8).slice(0, 7), a = hi[0], b = a && hi.slice(1).sort((u, v) => sameTaste(u.x, a.x) - sameTaste(v.x, a.x))[0], bad = l.filter(o => o.s <= 6).slice(-1)[0]; return [a, b, bad].filter(Boolean); }
  const go = step => { s.step = step;
    if (step === 'seen' && !s.ids.length) s.first = lineup(innerWidth < 861 ? 36 : 48);
    if (step === 'rate') { s.queue = [...s.seen].slice(0, CAP); s.i = 0; const rest = [...s.seen].slice(CAP); if (rest.length) save(rest.map(k => ({ c: 'skip', k, v: { why: 'seen', at: Date.now() } }))); if (!s.queue.length) return go('low'); }
    if (step === 'low') { if (low() >= 2) return go('why'); s.lows = lineup(24); }
    if (step === 'why') { s.why = pickWhy(); s.wi = 0; if (!s.why.length) return go('duel'); }
    if (step === 'duel') { s.dn = 0; s.dmax = DUELS; if (!duel(M(), P())) return go('stop'); }
    draw(); };
  const marks = () => [...sheet.querySelectorAll('#mw .w[aria-pressed="true"][data-act="dchip"]')].map(b => b.dataset.v);
  function draw() {
    const p = P(); let h = '', c = '';
    if (s.step === 'kinds') h = `<h2>Что смотришь?</h2><p class="sub">Выбери одно или несколько. Лишнее предлагать не буду.</p><div class="pans kinds">${KIND.map(([k, t, ex]) => { const x = cat().find(q => q.t === ex && kind(q) === k && q.img) || cat().find(q => kind(q) === k && q.img); return `<button class="pan" data-act="mkind" data-v="${k}" data-c="${x.id}" aria-pressed="${s.kinds.has(k)}"><img src="${esc(pic(x, 'b'))}" alt=""><span><b>${t}</b></span></button>`; }).join('')}</div><div class="acts stick">${cta('Дальше', 'mnext')}</div>`;
    if (s.step === 'seen') h = `<h2>Что из этого видел?</h2><p class="sub">Нажми на всё, что смотрел, даже если не понравилось. Оценки поставишь потом.</p><div class="grid">${s.first.map(i => gt(i, s.seen.has(i), 'видел')).join('')}</div><button class="txt" data-act="mmore">Показать ещё</button><div class="acts stick">${cta('Дальше', 'mnext')}${nope('mother')}<span id="mn"></span></div>`;
    if (s.step === 'rate') { const x = byId().get(s.queue[s.i]), was = p.ratings[x.id]?.s; c = x.id; h = `<div class="one">${poster(x, '', true)}<div><p class="sub">${s.i + 1} из ${s.queue.length}</p><h2>${esc(x.t)}</h2><p>${esc(meta(x))}</p><div class="verd">${MARK.map(([v, t]) => `<button data-act="mrate" data-v="${v}" aria-pressed="${was === v}">${t}</button>`).join('')}</div><div class="acts">${s.i ? '<button class="txt" data-act="mback">Назад</button>' : ''}<button class="txt" data-act="mrate" data-v="0">Не помню</button></div></div></div>`; }
    if (s.step === 'low') h = `<h2>А что не зашло?</h2><p class="sub">Бросил, скучал или ждал большего. Без этого я знаю твой вкус наполовину.</p><div class="grid">${s.lows.map(i => gt(i, s.low.has(i), 'не зашло')).join('')}</div><div class="acts stick">${cta('Дальше', 'mnext')}${nope('mnext')}</div>`;
    if (s.step === 'why') { const { x, s: y } = s.why[s.wi], hi = y >= 7; c = x.id; h = `<div class="one">${poster(x, '', true)}<div><h2>${qt(x.t)}: ${hi ? 'что зацепило' : 'что не так'}?</h2><p>Одного-двух пунктов хватит.</p><div class="ws" id="mw">${aspects(x, hi ? PLUS : MINUS, new Set(), 'dchip')}</div><div class="acts stick">${cta('Дальше', 'mnext')}${nope('mskip')}</div></div></div>`; }
    if (s.step === 'duel') { const q = s.q = duel(M(), p), [A, B] = samples(q, cat(), k => !s.kinds.size || s.kinds.has(k)), pan = (v, x, t) => `<button class="pan" data-act="mduel" data-v="${v}" ${x ? `data-c="${x.id}"` : ''}>${x ? `<img src="${esc(pic(x, 'b'))}" alt="">` : ''}<span><b>${esc(t)}</b>${x ? `<small>например, ${esc(x.t)}</small>` : ''}</span></button>`; h = `<p class="sub">${s.dn + 1} из ${s.dmax}</p><h2>Что тебе ближе?</h2><div class="pans">${pan(1, A, q.ta)}${pan(-1, B, q.tb)}</div><div class="acts"><button class="txt" data-act="mduel" data-v="0">Одинаково</button>${nope('mduel')}</div>`; }
    if (s.step === 'stop') { const k = s.kinds, any = !k.size, on = { 'no:cn': any || k.has('anime'), 'no:isekai': any || k.has('anime'), 'no:kor': any || k.has('series') || k.has('film') }; h = `<h2>Чего точно не предлагать?</h2><p class="sub">Нажми на лишнее. Вернуть можно на экране «Вкус».</p><div class="ws stops">${BANS.filter(b => !b[3] && on[b[0]] !== false).map(b => chip(b[1], p.meta[b[0]], 'ban', b[0])).join('')}</div><div class="acts">${cta('Дальше', 'mnext')}${nope('mnext')}</div>`; }
    if (s.step === 'done') { const n = Object.values(p.ratings).filter(r => r.s).length; h = `<h2>${esc(say())}</h2><p class="big-p">${n < FEW ? 'Оценок пока мало, поэтому проценты будут осторожными. Отмечай, что смотрел, и они станут точнее.' : 'Это первые выводы. Каждая новая оценка их уточняет.'}</p><h3>С этого начни</h3><div class="grid first">${top().map(q => `<button class="gt" data-act="title" data-v="${q.x.id}">${poster(q.x)}<em>${pct(q.p)}%</em><small>${esc(q.x.t)}</small></button>`).join('')}</div><div class="acts">${cta('Весь подбор', 'close')}${n < FEW ? '<button class="txt" data-act="mseen">Отметить ещё</button>' : ''}${duel(M(), p) ? '<button class="txt" data-act="mextra">Ещё пять вопросов</button>' : ''}</div>`; }
    sheet.innerHTML = `<div class="sh wide mee" data-step="${s.step}" ${c ? `data-c="${c}"` : ''}><div class="mtop"><i style="--w:${bar()}%"></i><button class="x" data-act="close">${s.step === 'done' ? 'Закрыть' : 'Закончить позже'}</button></div>${h}</div>`; sheet.scrollTop = 0; count(); tint(sheet);
  }
  const count = () => { const e = sheet.querySelector('#mn'); if (e) e.textContent = !s.seen.size ? 'Хотя бы восемь, лучше пятнадцать' : s.seen.size < FEW ? `Отмечено ${s.seen.size}, хорошо бы ещё ${FEW - s.seen.size}` : `Отмечено ${s.seen.size}`; };
  const keepWhy = async () => { const w = s.why?.[s.wi], a = marks(); if (w && a.length) await save([{ c: 'ratings', k: w.x.id, v: { ...P().ratings[w.x.id], [w.s >= 7 ? 'plus' : 'minus']: a } }]); };
  const keepLow = async () => { if (s.low.size) { await save([...s.low].map(k => ({ c: 'ratings', k, v: { s: 4, at: Date.now() } }))); s.low.clear(); } };
  const nextWhy = () => { s.wi++; s.wi < s.why.length ? draw() : go('duel'); };
  const act = {
    mkind: (v, b) => { s.kinds.has(v) ? s.kinds.delete(v) : s.kinds.add(v); b.setAttribute('aria-pressed', s.kinds.has(v)); },
    mtap: (v, b) => { const t = s.step === 'low' ? s.low : s.seen; t.has(v) ? t.delete(v) : t.add(v); b.setAttribute('aria-pressed', t.has(v)); count(); },
    mmore: () => { const add = lineup(24); s.first.push(...add); sheet.querySelector('.grid').insertAdjacentHTML('beforeend', add.map(i => gt(i, false, 'видел')).join('')); tint(sheet); if (!add.length) toast('Известное кончилось. Остальное найдёшь через поиск в «Оценках»'); },
    mother: () => { const add = lineup(innerWidth < 861 ? 36 : 48); if (!add.length) return go('rate'); s.first = add; draw(); toast('Вот другие'); }, // ничего из этого не видел — другая пачка
    mnext: async () => {
      if (s.step === 'kinds') { const all = !s.kinds.size || s.kinds.size === KIND.length; await save(KIND.map(([k]) => ({ c: 'meta', k: 'no:' + k, v: all || s.kinds.has(k) ? null : 1 }))); s.ids = []; go('seen'); }
      else if (s.step === 'seen') go('rate'); else if (s.step === 'low') { await keepLow(); go('why'); } else if (s.step === 'why') { await keepWhy(); nextWhy(); } else if (s.step === 'stop') go('done'); },
    mskip: nextWhy, mseen: () => { s.ids = []; s.seen.clear(); go('seen'); },
    mrate: async v => { const k = s.queue[s.i]; await save(+v ? [{ c: 'ratings', k, v: { s: +v, at: Date.now() } }, ...(P().skip[k] ? [{ c: 'skip', k, v: null }] : [])] : [{ c: 'ratings', k, v: null }, { c: 'skip', k, v: { why: 'seen', at: Date.now() } }]); s.i++; s.i < s.queue.length ? draw() : go('low'); },
    mback: () => { if (s.i) { s.i--; draw(); } },
    mduel: async v => { const q = s.q; await save(answer(q, v)); s.dn++; s.dn < s.dmax && duel(M(), P()) ? draw() : go(s.more ? 'done' : 'stop'); },
    mextra: () => { s.more = true; go('duel'); s.dmax = 5; draw(); }
  };
  return { act, on: () => !!s,
    open(step = 'kinds') { const p = P(), off = KIND.filter(([k]) => p.meta['no:' + k]); s = { ids: [], seen: new Set(), low: new Set(), kinds: new Set(off.length ? KIND.map(k => k[0]).filter(k => !p.meta['no:' + k]) : []) }; sheet.classList.add('meet'); go(step); if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; },
    async end() { // закрыл на полпути — всё отмеченное остаётся
      const q = s; if (q.step === 'why') await keepWhy(); await keepLow(); const p = P(), left = [...q.seen].filter(k => !p.ratings[k] && !p.skip[k]); if (left.length) await save(left.map(k => ({ c: 'skip', k, v: { why: 'seen', at: Date.now() } }))); s = null; sheet.classList.remove('meet'); done(); } };
}
