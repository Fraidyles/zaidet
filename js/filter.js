// Фильтры выпадающими списками: одно поле — один вопрос. Одни и те же в «Подборе» и в «Каталоге».
// Рядом с каждым вариантом число: сколько останется, если его выбрать. Пустые варианты не показываем.
import { GROUPS } from './catalog.js';
import * as people from './people.js';
const G = new Map(GROUPS.map(g => [g.id, g])), num = n => n.toLocaleString('ru');
const cap = s => s && s[0].toUpperCase() + s.slice(1);

// ——— люди ———
const ids = (p, role) => role === 'dir' ? [...new Set([...people.works(p, 'dir'), ...people.works(p, 'own')])] : people.works(p, 'cast');
export const chosen = (on, role) => Object.keys(on[role] || {}).map(people.byKey).filter(Boolean);
export const needPeople = on => !!(Object.keys(on.cast || {}).length || Object.keys(on.dir || {}).length);
// Два актёра — играют вместе, два режиссёра — любой из них: вдвоём фильмы снимают редко
export function folk(on) {
  const C = chosen(on, 'cast').map(p => new Set(ids(p, 'cast'))), D = chosen(on, 'dir').map(p => new Set(ids(p, 'dir')));
  return C.length || D.length ? x => C.every(s => s.has(x.id)) && (!D.length || D.some(s => s.has(x.id))) : null;
}

// ——— поля ———
// env: on() — что выбрано, pool(без какой группы) — что подходит под остальное, ctx() — кто смотрит
export function group(env, id, t, o = {}) {
  const g = G.get(id), list = g.o.filter(q => !o.only || o.only.includes(q[0])), all = k => g.every || g.all?.includes(k);
  return { id, t, any: 'Неважно', ...o, opts: () => list.map(q => [q[0], q[1], env.on()[id]?.[q[0]] > 0]),
    set: k => { const s = env.on()[id] ??= {}, was = s[k] > 0; if (o.one || o.must) env.on()[id] = {}; if (was && !o.must) delete env.on()[id][k]; else env.on()[id][k] = 1; },
    clear: () => { delete env.on()[id]; if (o.must) env.on()[id] = { [o.must]: 1 }; },
    counts: () => { const c = env.ctx(), A = env.pool(g.every ? '' : id), B = g.all ? env.pool('') : A; return k => { const f = list.find(q => q[0] === k)[2]; return (all(k) ? B : A).reduce((n, x) => n + !!f(x, c), 0); }; } };
}
// «Чего не надо»: те же условия с минусом
export function minus(env, id, t, refs, o = {}) {
  const L = refs.map(([g, k]) => [g, k, G.get(g).o.find(q => q[0] === k)[1]]);
  return { id, t, any: 'Всё можно', ...o, opts: () => L.map(([g, k, n]) => [g + '|' + k, n, env.on()[g]?.[k] < 0]), set: v => { const [g, k] = v.split('|'), s = env.on()[g] ??= {}; if (s[k] < 0) delete s[k]; else s[k] = -1; }, clear: () => { for (const [g, k] of L) if (env.on()[g]?.[k] < 0) delete env.on()[g][k]; } };
}
export function person(env, role, t, o = {}) {
  return { id: role, t, any: 'Любой', who: role, ...o, opts: () => chosen(env.on(), role).map(p => [String(p.i), p.name, true]),
    set: i => { const s = env.on()[role] ??= {}, k = people.key(people.byI(+i)); if (s[k]) delete s[k]; else s[k] = 1; }, clear: () => { delete env.on()[role]; },
    // без текста — те, кто часто был в понравившемся, и самые известные; с текстом — все, чьё имя так начинается
    find: text => {
      const L = env.pool(role === 'dir' ? 'dir' : ''), pool = new Set(L.map(x => x.id)), have = new Set(chosen(env.on(), role).map(p => p.i)), n = p => ids(p, role).reduce((a, i) => a + pool.has(i), 0), row = p => ({ p, n: n(p) });
      if (text.trim().length > 1) return [['', people.like(text, role, 24).filter(p => !have.has(p.i)).map(row).sort((a, b) => !a.n - !b.n).slice(0, 14)]];
      const few = L.length < 1500, liked = few ? [] : env.liked(role).filter(p => !have.has(p.i)).map(row).filter(a => a.n).slice(0, 6), had = new Set([...have, ...liked.map(a => a.p.i)]), out = [];
      for (const p of people.famous(role, env.byId())) { if (had.has(p.i)) continue; const k = n(p); if (k > (few ? 0 : 1)) out.push({ p, n: k }); if (!few && out.length > 13) break; }
      if (few) out.sort((a, b) => b.n - a.n || a.p.i - b.p.i);
      return [[liked.length ? 'Из того, что тебе зашло' : '', liked], [liked.length ? 'Самые известные' : '', out.slice(0, 14)]].filter(g => g[1].length);
    } };
}
// одно из списка: порядок показа, с кем смотрим и всё, что считается не фильтром
export const choice = (id, t, opts, set, o = {}) => ({ id, t, any: 'Неважно', ...o, opts, set });

// ——— вид ———
export function box({ id, host, fields, esc, change }) {
  let open = '', text = '', wide = false, busy = false; const all = () => fields().filter(Boolean), at = k => all().find(f => f.id === k), el = () => host()?.querySelector('.dd');
  const on = f => f.opts().filter(o => o[2]), said = f => { const l = on(f); return f.must && l[0]?.[0] === f.must ? '' : l.map(o => o[1]).join(', '); };
  const btn = f => { const v = said(f), shown = f.value?.() || v || (f.must ? on(f)[0]?.[1] : ''); return `<button class="ff${v && !f.always ? ' on' : ''}" type="button" data-act="ff" data-v="${id}|${f.id}" aria-haspopup="listbox" aria-expanded="${open === f.id}"><small>${f.t}</small><b>${esc(shown ? cap(shown) : f.any)}</b></button>`; };
  const opt = (f, k, t, sel, n, sub = '') => `<button class="fo" type="button" role="option" aria-selected="${!!sel}" data-act="fo" data-v="${id}|${f.id}|${esc(k)}"${n === 0 && !sel ? ' disabled' : ''}><span>${esc(t)}${sub ? ` <i>${esc(sub)}</i>` : ''}</span>${n == null ? '' : `<small>${num(n)}</small>`}</button>`;
  function rows(f) {
    if (f.who) {
      const have = on(f).map(o => opt(f, o[0], o[1], true, null, 'убрать')).join(''); if (!people.ready()) return have + `<p>${busy ? 'Загружаю имена…' : 'Имена не загрузились, открой ещё раз'}</p>`;
      const L = f.find(text), any = L.some(g => g[1].length); return have + (any ? L.map(([t, l]) => (t ? `<h4>${t}</h4>` : '') + l.map(a => opt(f, a.p.i, a.p.name, false, a.n, a.p.dir.length || f.who !== 'dir' ? '' : 'автор')).join('')).join('') : `<p>${text.trim().length > 1 ? 'Такого имени в базе нет' : 'Под остальные условия никого'}</p>`);
    }
    const n = f.counts?.(), L = f.opts().map(o => [o[0], o[1], o[2], n ? n(o[0]) : null]).filter(o => o[2] || o[3] !== 0); let g = '';
    return L.map(o => (f.heads?.[o[0]] && f.heads[o[0]] !== g ? `<h4>${g = f.heads[o[0]]}</h4>` : '') + opt(f, o[0], o[1], o[2], o[3])).join('') || '<p>Под остальные условия вариантов нет</p>';
  }
  const label = f => `<div class="fls" role="listbox" aria-label="${esc(f.t)}"${f.one || f.must || f.always ? '' : ' aria-multiselectable="true"'}>${rows(f)}</div>`;
  function place() { // под своим полем и не ниже края окна
    const d = el(), b = host().querySelector(`.ff[data-v="${id}|${open}"]`); if (!d || !b) return; const w = host().clientWidth, W = Math.min(w, Math.max(b.offsetWidth, w < 560 ? w : 300));
    d.style.width = W + 'px'; d.style.left = Math.max(0, Math.min(b.offsetLeft, w - W)) + 'px'; d.style.top = b.offsetTop + b.offsetHeight + 'px';
    const bar = parseFloat(getComputedStyle(document.querySelector('.top')).position === 'fixed' ? document.querySelector('.top').offsetHeight : 0), room = () => innerHeight - bar - 10 - b.getBoundingClientRect().bottom;
    if (room() < 230) scrollBy({ top: 230 - room() + 60 }); d.style.setProperty('--h', Math.max(200, Math.min(430, room())) + 'px');
  }
  function pop() {
    const d = el(), f = at(open); if (!d) return; d.hidden = !f; if (!f) { d.innerHTML = ''; return; }
    d.innerHTML = (f.who ? `<input class="ffq" id="${id}-ffq" autocomplete="off" enterkeyhint="search" placeholder="${f.who === 'dir' ? 'Имя режиссёра или автора' : 'Имя актёра'}" aria-label="${esc(f.t)}: имя" value="${esc(text)}">` : '') + label(f) + (on(f).length && !f.must && !f.always ? `<button class="ffx" type="button" data-act="ffx" data-v="${id}|${f.id}">Сбросить</button>` : ''); place();
  }
  const list = () => { const d = el(), f = at(open), l = d?.querySelector('.fls'); if (l && f) { l.innerHTML = rows(f); l.scrollTop = 0; } };
  function draw() {
    const h = host(); if (!h) return; const F = all(), hot = f => said(f) && !f.always, main = F.filter(f => !f.fine || wide || hot(f)), rest = F.length - main.length, y = el()?.querySelector('.fls')?.scrollTop || 0;
    h.classList.add('ffs'); if (open && !main.some(f => f.id === open)) open = '';
    h.innerHTML = `<div class="fff">${main.map(btn).join('')}${rest || wide ? `<button class="ff fm" type="button" data-act="ffm" data-v="${id}" aria-expanded="${wide}">${wide ? 'Свернуть' : 'Ещё фильтры'}</button>` : ''}</div><div class="dd" hidden></div>`; if (open) { pop(); const l = el().querySelector('.fls'); if (l) l.scrollTop = y; }
  }
  const shut = back => { if (!open) return; const b = host()?.querySelector(`.ff[data-v="${id}|${open}"]`); open = ''; text = ''; pop(); b?.setAttribute('aria-expanded', false); if (back) b?.focus({ preventScroll: true }); };
  async function show(k) {
    if (open === k) return shut(true); open = k; text = ''; draw(); const f = at(k), i = host().querySelector('.ffq'); if (i) i.focus({ preventScroll: true }); else (host().querySelector('.fo[aria-selected="true"]') || host().querySelector('.fo'))?.focus({ preventScroll: true });
    if (f?.who && !people.ready()) { busy = true; list(); await people.load(); busy = false; if (open === k) list(); }
  }
  function pick(k, v) { const f = at(k); if (!f) return; f.set(v); const one = f.one || f.must || f.always || f.who; if (one) { open = ''; text = ''; } draw(); (host().querySelector(one ? `.ff[data-v="${id}|${k}"]` : `.fo[data-v="${id}|${k}|${CSS.escape(v)}"]`) || host().querySelector(`.ff[data-v="${id}|${k}"]`))?.focus({ preventScroll: true }); change(k); }
  document.addEventListener('pointerdown', e => { if (open && !(e.target.closest('.ffs') === host() && e.target.closest('.dd, .ff'))) shut(); });
  addEventListener('resize', () => { if (open) place(); });
  document.addEventListener('input', e => { if (open && e.target.id === id + '-ffq') { text = e.target.value; list(); } });
  document.addEventListener('keydown', e => {
    if (!open || !host()?.contains(e.target)) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return shut(true); }
    if (e.key === 'Enter' && e.target.matches('.ffq')) { e.preventDefault(); return host().querySelector('.fo:not([aria-selected="true"], :disabled)')?.click(); }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const L = [...el().querySelectorAll('.fo:not(:disabled)')], i = L.indexOf(document.activeElement), t = L[i + (e.key === 'ArrowDown' ? 1 : -1)]; e.preventDefault(); if (t) t.focus(); else if (i === 0) el().querySelector('.ffq')?.focus();
  });
  // всё выбранное по одному: [поле, значение, подпись] — чтобы убрать лишнее одним нажатием
  const tags = () => all().filter(f => !f.always && said(f)).flatMap(f => on(f).filter(o => o[0] !== f.must).map(o => [f.id, o[0], (f.id === 'no' ? 'без: ' : '') + o[1]]));
  return { draw, shut, show, pick, tags, off: (k, v) => at(k)?.set(v), clear: k => { at(k)?.clear?.(); open = ''; draw(); change(k); }, more: () => { wide = !wide; draw(); }, count: () => tags().length, isOpen: () => !!open };
}
