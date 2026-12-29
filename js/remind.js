// «Напомни, что было»: минутный пересказ до места, где человек остановился. Тексты — tools/remind.py. Пока место не выбрано, ничего не показываем: вдруг ещё не дошёл
import { api } from './net.js';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let all = null; const load = () => all ??= api('/api/remind').catch(() => { all = null; return {}; });
const key = (x, D) => x ? D[x.fam] ? x.fam : D[x.id] ? x.id : '' : '';
// поставить блок в карточку; где нечего вспоминать, он останется пустым
export async function put(e, x) {
  if (!e || !x) return; const D = await load(), k = key(x, D); if (!k || !e.isConnected) return; const S = D[k].stops;
  e.innerHTML = `<section class="blk rem"><h3>Напомнить, что было</h3><p>Где ты остановился? Дальше этого места ничего не выдам.</p><div class="ws">${S.map((s, i) => `<button class="w" aria-pressed="false" data-act="rem" data-v="${k}|${i}">${esc(s.name)}</button>`).join('')}</div><div class="remo" hidden></div></section>`;
}
export async function show(v, b) {
  const [k, i] = v.split('|'), s = (await load())[k]?.stops[+i], r = b.closest('.rem'), o = r?.querySelector('.remo'); if (!s || !o) return;
  const off = b.getAttribute('aria-pressed') === 'true'; r.querySelectorAll('.w').forEach(w => w.setAttribute('aria-pressed', w === b && !off)); o.hidden = off; if (off) return;
  o.innerHTML = `<div><p>${esc(s.story)}</p>${s.maybe ? '<p class="sub">Подробных источников по этому месту мало, в мелочах могу ошибиться.</p>' : ''}</div><div>${s.keep?.length ? `<h4>Держи в голове</h4><ul>${s.keep.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<h4>Кто есть кто</h4><ul>${s.who.map(([n, w]) => `<li><b>${esc(n)}</b> ${esc(w)}</li>`).join('')}</ul></div>`;
}
