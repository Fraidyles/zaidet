// Стол администратора: читает и меняет источники в Firebase. Права проверяет сама база (tools/firestore.next.rules), здесь только порядок действий.
//   sources/<номер>  источник целиком: ссылка, статус, владелец, заметки. Видит только администратор
//   origins/<номер>  владелец и основание для показа. Видит только администратор
//   play/<0…255>     витрина: что можно показать зрителям, частями. play/have — какие части менялись, play/titles — добавленные произведения
import { part, open, place, badSource, badOwner, sid, slug, entry, work, pure } from './source.js'; import { modern } from './registry.js';
const J = (d, v) => { try { return JSON.parse(d?.data) ?? v; } catch { return v; } }, ptr = d => { const h = J(d, null); return h?.v && typeof h.v === 'object' ? { v: h.v } : { v: {} }; }, size = s => new TextEncoder().encode(s).length, LIMIT = 9e5, PACK = 8; // по 8 источников за раз: у Google предел на проверки в одной записи
// почему не записалось. На эти ответы есть смысл пробовать по одной; на остальные (нет связи, кончился лимит) — нет, там не пройдёт и одна
const WHY = { 'permission-denied': 'база не приняла запись', 'invalid-argument': 'база не приняла запись', aborted: 'запись перебила другая вкладка', 'failed-precondition': 'запись перебила другая вкладка', 'resource-exhausted': 'кончился дневной лимит базы', unavailable: 'нет связи с базой', 'deadline-exceeded': 'база не ответила вовремя', unauthenticated: 'вход устарел, войди ещё раз' }, SPLIT = ['permission-denied', 'invalid-argument', 'aborted', 'failed-precondition'];
const cause = e => e?.plain ? e.message : WHY[e?.code] || 'запись не прошла', blank = () => ({ done: [], had: [], clash: [], fail: [], one: false, stop: null }), some = R => R.done.length + R.had.length + R.clash.length + R.fail.length > 0;
const fail = t => Object.assign(new Error(t), { plain: t }), GONE = 'Этот источник уже удалили в другой вкладке или на другом устройстве', MOVED = 'Этот источник только что изменили в другой вкладке или на другом устройстве', dispute = (id, now) => Object.assign(fail(now ? MOVED : GONE), { clash: { id, now } });
export { cause, GONE, MOVED };

// db — обёртка из fire.js, me() — номер вошедшего, told(произведение, да/нет) — записали; второе — поменялась ли витрина: новые и скрытые источники её не трогают
// near — копия источников на устройстве (cache.js): of(tid), from(владелец), owners() и kept([[раздел, номер, документ или null]]) — что теперь лежит в базе. Без неё всё спрашиваем у базы
export function desk(db, me, told = () => {}, near = {}) {
  let owners = null, alone = false; // alone — пачки эта база не принимает вовсе, дальше сразу по одной
  const now = () => Date.now(), box = v => { const data = JSON.stringify(v); if (size(data) > LIMIT) throw fail('Часть витрины переполнена. Напиши Claude: её пора дробить'); return { v: 1, data, at: now() }; };
  const own = async force => near.owners ? near.owners() : owners && !force ? owners : owners = new Map((await db.all('origins')).map(({ id, ...o }) => [id, o])), kept = L => near.kept?.(L), of = async tid => near.of ? near.of(tid) : db.list('sources', 'tid', '==', tid);
  const clean = ({ id, veil, ...s }) => JSON.parse(JSON.stringify(s)); // без undefined: их база не принимает

  const boss = async () => { try { return (await db.get('admins/' + me()))?.role === 'admin'; } catch (e) { return e?.code === 'permission-denied' ? false : null; } }; // null — спросить не вышло

  // Источник и витрина меняются одной записью: не бывает так, что источник отключён, а зрители его ещё видят.
  // fresh — запись новая: если такая уже есть, её не трогаем. Поэтому повторная отправка не плодит копий и не сбрасывает статус
  // was   — отметка времени, которую видел человек. В базе другая — источник успели изменить: не пишем поверх, а говорим об этом
  // from  — { id, was }: источник переезжает на другой номер серии. Старая запись уходит вместе с появлением новой или не уходит вовсе
  // strict — удаляем только то, что видели: уже удалено без нас — так и скажем, а не припишем себе
  // Владельца тоже берём из базы, а не из копии: его имя и страница уходят зрителям
  async function write(tid, L, atom, at = now()) {
    const n = part(tid), P = 'play/' + n, H = 'play/have', by = me(); let out, tries = 0, show = false;
    await db.tx([H, P, ...new Set(L.filter(c => c.v).map(c => 'origins/' + c.v.origin)), ...L.filter(c => c.fresh || c.was !== undefined).map(c => 'sources/' + c.id), ...L.filter(c => c.from).map(c => 'sources/' + c.from.id)], old => { tries++; show = false; out = { had: [], clash: [], miss: [], done: [], seen: [] };
      const W = {}, put = [], look = id => old['sources/' + id] || null, twice = o => o && tries > 1 && o.at === at && o.by === by; // twice — эту запись мы сами и сделали: ответ потерялся, и база повторила
      for (const c of L) { const o = look(c.id); if (twice(o)) out.done.push(c); else if (c.from && look(c.from.id)?.at !== c.from.was) out.clash.push(c); else if (c.fresh && o) out.had.push(c); else if (c.strict && !o && tries < 2) out.clash.push(c); else if (c.was !== undefined && (o ? o.at !== c.was : c.v)) out.clash.push(c); else if (c.v && !old['origins/' + c.v.origin]) out.miss.push(c); else { put.push(c); out.done.push(c); } }
      out.seen = [...out.had, ...out.clash].flatMap(c => [['sources', c.id, look(c.id)], ...(c.from ? [['sources', c.from.id, look(c.from.id)]] : [])]); if (atom && out.had.length) throw fail('Эта ссылка здесь уже есть'); if (atom && out.clash.length) throw dispute(out.clash[0].id, look(out.clash[0].id)); if (atom && out.miss.length) throw fail('Владельца нет в списке');
      if (!put.length) return W; const all = J(old[P], {}), was = JSON.stringify(all[tid] || []), Q = place(all[tid], put.flatMap(c => c.from ? [c.id, c.from.id] : [c.id]), put.map(c => c.v && open(c.id, c.v, old['origins/' + c.v.origin])));
      for (const c of put) { W['sources/' + c.id] = c.v ? { ...clean(c.v), v: 1, at, by } : null; if (c.from) W['sources/' + c.from.id] = null; }
      if (JSON.stringify(Q) !== was) { if (Q.length) all[tid] = Q; else delete all[tid]; const have = ptr(old[H]); have.v[n] = at; W[P] = box(all); W[H] = box(have); show = true; } return W; }); out.show = show;
    await kept([...out.done.flatMap(c => [...(c.from ? [['sources', c.from.id, null]] : []), ['sources', c.id, c.v && { ...clean(c.v), v: 1, at, by }]]), ...out.seen]); return out;
  }
  // Пачкой быстрее. Не приняла база пачку — пишем по одной, каждую со своей витриной, целиком или никак.
  // Отчёт: done — записаны, had — уже были, clash — их успели изменить, fail — не записаны и почему, one — пришлось по одной, stop — дальше пробовать не было смысла
  // Для массовой правки: size — сколько за раз, before(номера, отметка) — перед каждой пачкой, каждая со своей отметкой времени; each(итог) — после; halt() — человек остановил. later у ошибки — до записи очередь не дошла
  async function commit(tid, list, { atom = false, soft = list.length > 1, step, size: pack0 = PACK, before, each, halt } = {}) { // [{ id, v, fresh, was }], v = null — удалить
    const R = blank(), L = []; let show = false; R.one = alone && !atom; if (list.some(c => c.v?.veil)) throw fail('Адрес с ключом на устройстве не хранится, а из базы он ещё не прочитан. Нужна связь с базой');
    for (const c of new Map(list.map(c => [c.id, c])).values()) { const e = c.v ? badSource(c.v) : ''; if (!e) L.push(c); else if (soft) R.fail.push({ ...c, tid, why: e }); else throw fail(e); }
    const rest = (i, e, n = 0) => { R.stop = e; for (const [k, c] of L.slice(i).entries()) R.fail.push({ ...c, tid, why: cause(e), ...(k >= n ? { later: true } : {}) }); }; let last = 0;
    for (let i = 0; i < L.length;) { const pack = L.slice(i, i + (R.one ? 1 : pack0)), at = last = Math.max(now(), last + 1); if (halt?.()) { rest(i, fail('остановлено')); break; } if (before) try { await before(pack.map(c => c.id), at); } catch (e) { rest(i, e); break; }
      try { const r = await write(tid, pack, atom, at); show ||= r.show; const seen = new Map(r.seen.map(a => [a[1], a[2]])); if (!soft && r.miss.length) throw fail('Владельца нет в списке'); if (!soft && r.clash.length) throw dispute(r.clash[0].id, seen.get(r.clash[0].id)); R.had.push(...r.had.map(c => c.id)); R.done.push(...r.done.map(c => c.id)); R.clash.push(...r.clash.map(c => ({ ...c, tid, now: seen.get(c.from ? c.from.id : c.id) }))); R.fail.push(...r.miss.map(c => ({ ...c, tid, why: 'Владельца нет в списке' }))); }
      catch (e) {
        if (!soft || atom) { if (e.clash) await kept([['sources', e.clash.id, e.clash.now]]); throw e; } const no = e?.code === 'permission-denied' && await boss() === false; if (no && !some(R)) throw e; // не администратор: пробовать по одной незачем
        if (no || !SPLIT.includes(e?.code)) { rest(i, no ? fail('у кабинета больше нет прав администратора') : e, pack.length); break; }
        if (pack.length > 1) { R.one = true; continue; } R.fail.push({ ...pack[0], tid, why: cause(e) });
      }
      i += pack.length; each?.(R); step?.(i, R.one); }
    if (R.one && !R.fail.length && L.length > 1) alone = true; if (R.done.length) await told(tid, show); return R;
  }
  // то же для нескольких произведений сразу: [{ id, tid, v, fresh }]
  async function send(list, step) {
    const R = blank(), G = new Map(); for (const c of list) G.set(c.tid, [...(G.get(c.tid) || []), c]); let n = 0;
    for (const [tid, L] of G) {
      if (R.stop) R.fail.push(...L.map(c => ({ ...c, why: cause(R.stop) })));
      else try { const r = await commit(tid, L, { soft: list.length > 1, step: (i, one) => step?.(n + i, list.length, one) }); for (const k of ['done', 'had', 'clash', 'fail']) R[k].push(...r[k]); R.one ||= r.one; R.stop = r.stop; }
      catch (e) { if (list.length === 1 || !some(R)) throw e; R.stop = e; R.fail.push(...L.map(c => ({ ...c, why: cause(e) }))); }
      n += L.length; step?.(n, list.length, R.one);
    } return R;
  }
  const titles = fn => db.tx(['play/titles', 'play/have'], old => { const T = J(old['play/titles'], {}), have = ptr(old['play/have']); fn(T); have.v.titles = now(); return { 'play/titles': box(T), 'play/have': box(have) }; }).then(() => told());
  // владельца переименовали: в витрине меняем только подпись у его источников. Сами источники имени не хранят, их не трогаем
  async function relabel(id, o) {
    const mine = new Map(); for (const s of near.from ? await near.from(id) : await db.list('sources', 'origin', '==', id)) mine.set(s.tid, [...(mine.get(s.tid) || []), s.id]); const parts = new Map(); for (const tid of mine.keys()) parts.set(part(tid), [...(parts.get(part(tid)) || []), tid]);
    for (const [n, T] of parts) await db.tx(['play/have', 'play/' + n], old => { const all = J(old['play/' + n], {}), at = now(); let hit = 0; for (const tid of T) for (const e of all[tid] || []) if (mine.get(tid).includes(e.id) && (e.by !== o.name || e.site !== o.site || e.url !== o.url)) { Object.assign(e, { by: o.name, site: o.site, url: o.url }); hit++; } if (!hit) return {}; const have = ptr(old['play/have']); have.v[n] = at; return { ['play/' + n]: box(all), 'play/have': box(have) }; });
    if (parts.size) await told();
  }
  return {
    owners: own, commit, send,
    all: async () => (await db.all('sources')).map(modern).sort((a, b) => b.at - a.at), of: async tid => (await of(tid)).map(modern),
    add: (list, step) => send(list.map(({ id, ...s }) => ({ id: id || sid(s), tid: s.tid, v: s, fresh: true })), step),
    save: s => commit(s.tid, [{ id: s.id, v: s, was: s.at }]), drop: s => commit(s.tid, [{ id: s.id, v: null, was: s.at }]),
    // у источника поменяли ссылку или серию: у него будет другой номер, старая запись уходит в той же пачке
    move: (was, s) => { const id = sid(s); return commit(s.tid, id === was.id ? [{ id, v: s, was: was.at }] : [{ id: was.id, v: null, was: was.at }, { id, v: s, fresh: true }], { atom: true }).then(() => id); }, // целиком или никак: иначе старая пропала бы, а новая не появилась
    // seen — отметка времени владельца, которую видел человек. Новый владелец с тем же именем и площадкой поверх прежнего не пишется
    async owner(o, id, seen) {
      const e = o.veil ? 'Данные этого владельца ещё не прочитаны из базы, нужна связь' : badOwner(o); if (e) throw fail(e); const add = !id; id ||= slug(o); const { id: _, veil, at: a0, by: b0, ...v } = o, doc = { ...clean(v), v: 1, at: now(), by: me() }; let was, tries = 0;
      await db.tx(['origins/' + id], old => { was = old['origins/' + id]; if (was && ++tries > 1 && was.at === doc.at && was.by === doc.by) return {}; const same = was && Object.keys(v).every(k => k === 'v' || v[k] === was[k]); if (was && !same && (seen !== undefined ? was.at !== seen : add)) throw Object.assign(fail(add ? 'Такой владелец уже есть, выбери его из списка' : 'Этого владельца только что изменили в другой вкладке или на другом устройстве'), { clash: { id, now: was } }); return { ['origins/' + id]: doc }; }).catch(async x => { if (x.clash) await kept([['origins', id, was]]); throw x; });
      owners?.set(id, doc); await kept([['origins', id, doc]]);
      if (was) try { await relabel(id, doc); } catch (x) { throw fail(`Владельца сохранил, но зрители пока видят старое имя: ${cause(x)}. Сохрани ещё раз`); } return id;
    },
    async dropOwner(id) { if ((await db.list('sources', 'origin', '==', id)).length) throw fail('Сначала удали его источники или передай другому владельцу'); await db.drop('origins/' + id); owners?.delete(id); await kept([['origins', id, null]]); },
    title: x => { const t = pure(x); if (!work(t)) throw fail('Произведение заполнено не до конца или у постера закрытый адрес'); return titles(T => { T[t.id] = t; }); }, dropTitle: id => titles(T => { delete T[id]; }),
    // сразу много: одной записью. Что уже есть, не трогаем
    works: L => { const A = L.map(pure).filter(work); return titles(T => { for (const x of A) T[x.id] ||= x; }); }, dropWorks: ids => titles(T => { for (const id of ids) delete T[id]; }), titles: async () => J(await db.get('play/titles'), {}),
    // источники «только мне» — показываем их самому администратору прямо в карточке
    async mine(tid) { const [L, O] = [await of(tid), await own()]; return L.map(modern).filter(s => s.st === 'on' && !s.pub && O.has(s.origin) && !badSource(s)).map(s => ({ ...entry(s.id, s, O.get(s.origin)), mine: 1 })); },
  };
}
