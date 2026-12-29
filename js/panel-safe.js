// Копия истории массовых правок: цела ли она, выгрузка в файл и возврат из файла. Файлы сверяет и чинит ops.py, здесь только экран.
import { save, today } from './save.js'; import { many } from './play/grid.js';
const op = n => many(n, 'операция', 'операции', 'операций'), of = n => many(n, 'операции', 'операций', 'операций');

export function keeper(h) {
  const { $, esc, txt, cta, toast, api, WEB } = h, q = { H: null, io: null, sum: '' };
  // что не так, словами. Пустая строка — всё цело
  const ills = s => !s || s.ok ? [] : [s.dead && `У ${of(s.dead)} испорчены оба файла. Вернуть по ним прежние значения нельзя, поможет только выгрузка, если ты её скачивал.`, s.lost && `Из папки data/ops пропало: ${op(s.lost)}. Вторая копия цела.`, s.bad && `Испорчены файлы в data/ops: ${op(s.bad)}. Вторая копия цела.`, s.miss && `Нет второй копии: ${op(s.miss)}.`, s.torn && `Вторая копия испорчена: ${op(s.torn)}.`, s.late && `Вторая копия отстала: ${op(s.late)}.`].filter(Boolean);
  const cure = s => (s.lost || 0) + (s.bad || 0) + (s.miss || 0) + (s.torn || 0) + (s.late || 0), warn = (more = '') => { const s = q.H?.safe, L = ills(s); return L.length ? `<div class="scopy lost" role="alert" data-safe><p><b>Копия истории не в порядке.</b> ${L.map(esc).join(' ')}${more}</p><div class="acts">${cure(s) ? cta('Починить', 'ofix') : ''}</div></div>` : ''; };
  function draw() {
    const e = $('#gsafe'); if (!e) return; if (WEB || !q.H || q.H.fail) { e.hidden = true; e.innerHTML = ''; return; } e.hidden = false; const n = q.H.safe?.n || 0, pick = `<label class="txt">Загрузить историю<input class="off" type="file" id="ofile" accept=".json,application/json"></label>`, o = q.io;
    e.innerHTML = `<h2>Копия истории</h2>${o?.err ? `<p class="bad" role="alert">${esc(o.err)}</p>` : ''}${o?.r ? plan(o) : `<p>${n ? q.H.safe.ok ? `${op(n)}, у каждой есть вторая копия, обе целы.${q.sum ? ' ' + q.sum : ''}` : 'Что не так, написано выше, над историей.' : 'Массовых правок пока не было. Если история осталась в файле, её можно вернуть.'}</p>${n ? '<p class="sub">Файлы лежат на этом Маке в папках data/ops и data/backup/ops. Если сломается диск, пропадут обе, поэтому иногда скачивай историю и держи файл в другом месте.</p>' : ''}<div class="acts">${n ? txt('Скачать историю', 'oout') : ''}${pick}${n ? txt('Проверить ещё раз', 'olook') : ''}</div>`}`;
  }
  const plan = ({ r, name }) => { const add = r.new + r.more, row = (n, t, w) => n ? `<div class="gwl"><span><b>${t}</b><br><small>${w}</small></span><b>${n}</b></div>` : ''; return `<p>Файл «${esc(name)}»${r.at ? `, выгружен ${h.when(r.at)}` : ''}. Пока ничего не записал.</p>${r.torn ? '<p class="bad" role="alert">Файл обрезан или его правили: контрольная сумма не сошлась. Целые операции из него взять можно, каждая проверена отдельно.</p>' : ''}
    <div class="gwls">${row(r.new, 'Добавлю', 'здесь таких операций нет или их файлы испорчены')}${row(r.more, 'Допишу', 'в файле они полнее, чем здесь')}${row(r.same, 'Уже есть', 'точно такие же')}${row(r.less, 'Оставлю здешние', 'здесь они полнее')}${row(r.differ, 'Расходятся', 'операция с тем же номером здесь другая. Здешнюю не трогаю')}${row(r.alien, 'Из другой базы', 'к этой базе они не относятся, не возьму')}${row(r.broken, 'Повреждены', 'не возьму')}</div>
    <div class="acts">${add ? cta(`Вернуть в историю: ${add}`, 'ogo') : '<p>Добавлять нечего.</p>'}${txt(add ? 'Отмена' : 'Закрыть', 'ooff')}</div><p class="sub">Вернётся только история. Сами источники не поменяются, пока не нажмёшь у операции «Вернуть как было».</p>`; };
  const hold = async (b, f) => { if (b) b.disabled = true; try { return await f(); } catch (e) { console.warn('копия истории:', e?.message || e); toast(e?.message || 'Не получилось'); } finally { if (b?.isConnected) b.disabled = false; } };
  const send = go => api('/api/ops/import', { data: q.io.data, go, base: h.base() });
  return {
    warn, set: H => { q.H = H; draw(); }, draw, bad: () => ills(q.H?.safe).length > 0,
    async file(f) { if (!f) return; q.io = null; try { if (f.size > 6e7) throw new Error('Файл слишком большой'); let data; try { data = JSON.parse(await f.text()); } catch { throw new Error('Это не файл истории правок'); } q.io = { data, name: f.name }; q.io.r = await send(false); } catch (e) { q.io = { err: e.message }; } draw(); $('#gsafe')?.scrollIntoView({ block: 'nearest' }); },
    act: {
      ofix: (_, b) => hold(b, async () => { const r = await api('/api/ops/repair', {}); await h.again(); toast(r.fail.length ? `Починил ${r.copy + r.back}, не вышло ${r.fail.length}` : r.back ? `Вернул из копии: ${op(r.back)}${r.copy ? `, сделал копий: ${r.copy}` : ''}` : `Сделал копий: ${r.copy}`); }),
      oout: (_, b) => hold(b, async () => { const d = await api('/api/ops/export'); save(`История правок ${today()}.json`, JSON.stringify(d)); toast(d.skip.length ? `Скачал ${op(d.n)}. Испорченные не вошли: ${d.skip.length}` : `Скачал: ${op(d.n)}`); }),
      olook: (_, b) => hold(b, async () => { q.sum = 'Проверил только что.'; await h.again(); if (!ills(q.H?.safe).length) toast('Обе копии целы'); }),
      ogo: (_, b) => hold(b, async () => { const r = await send(true); q.io = null; await h.again(); toast(`Вернул в историю: ${op(r.new + r.more)}`); }), ooff: () => { q.io = null; h.redraw('', draw); },
    },
  };
}
