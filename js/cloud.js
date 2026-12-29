// Кабинет: вход, одни и те же оценки на всех устройствах, друзья и советы. Без входа сайт этим не пользуется вовсе.
import { CONFIG, SITE } from './firebase.js';
export const ON = !!CONFIG, project = CONFIG?.projectId || '';
export const LISTS = ['ratings', 'pairs', 'traits', 'watch', 'skip', 'nodub', 'meta', 'play', 'custom'], LATE = ['play'];
const ID = /^[a-zA-Z0-9]{2,24}$/, CODE = /^[A-Za-z0-9_-]{22}$/, DAY = 864e5;
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('z:' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('z:' + k, JSON.stringify(v)); return true; } catch { return false; } }, del: k => { try { localStorage.removeItem('z:' + k); } catch {} } };
const flat = v => v && typeof v === 'object' ? Array.isArray(v) ? '[' + v.map(flat).join() + ']' : '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + flat(v[k])).join() + '}' : JSON.stringify(v) ?? '';

// Сводим три копии: что было при прошлой сверке, что сейчас здесь и что в базе. Поэтому правка без интернета или с другого телефона не теряется
export function merge(base, mine, cloud) {
  const out = {}, ops = []; let push = false; for (const c of Object.keys(cloud)) if (!LISTS.includes(c)) out[c] = cloud[c]; // списки, которых эта версия не знает, не выбрасываем
  for (const c of LISTS) { out[c] = {}; const lost = LATE.includes(c) && !cloud[c], B = base[c] || {}, M = mine[c] || {}, C = lost ? B : cloud[c] || {}; // старая вкладка сохранила кабинет без нового списка: это «не знаю», а не «стёрто»
    if (lost && Object.keys(B).length + Object.keys(M).length) push = true;
    for (const k of new Set([...Object.keys(M), ...Object.keys(C)])) {
      const b = flat(B[k]), m = flat(M[k]), r = flat(C[k]); let v;
      if (m === r) v = M[k]; else if (m === b) v = C[k]; else if (r === b) v = M[k]; // менялось с одной стороны
      else v = M[k] === undefined ? C[k] : C[k] === undefined ? M[k] : (C[k].at || 0) > (M[k].at || 0) ? C[k] : M[k]; // с обеих: свежее, а стёртое уступает живому
      if (v !== undefined) out[c][k] = v; if (flat(v) !== m) ops.push({ c, k, v: v === undefined ? null : v }); if (flat(v) !== r) push = true;
    } }
  return { out, ops, push };
}

// state: wait — вспоминаю, вошёл ли; out — не вошёл; name — нужно имя; ask — и здесь, и в кабинете есть оценки; in — всё готово
export const my = { admin: '', state: ON && ls.get('in', false) ? 'wait' : 'out', user: null, pid: null, friends: [], got: [], sent: [], code: '', ask: null, invite: null, fail: '' };
let db, host, loading, first, typed = '';
const links = () => ls.get('links', {}), link = (uid, v) => { const L = links(); L[uid] = { ...L[uid], ...v }; if (!ls.set('links', L)) throw new Error('memory'); };
export const connect = h => { host = h; const c = ls.get('mates', null), uid = ls.get('in', ''); if (ON && c && c.uid === uid) { my.friends = c.list.map(person).filter(Boolean); my.pid = links()[uid]?.pid || null; } };
export const load = () => loading ??= import('./fire.js').then(async m => { let ok; const known = new Promise(r => { ok = r; }); first = known; db = await m.start(CONFIG, u => { onUser(u).catch(trouble).finally(ok); }); return db; }).catch(e => { loading = null; throw e; });
export const loaded = () => !!db; export const base = () => db;
// Администратор ли вошедший. Отвечает база: yes, no или closed (правила панели ещё не опубликованы). Страница по этому ответу только прячет кнопки, сами права держат правила
async function role() { const u = my.user?.uid; let a = ''; try { a = (await db.get('admins/' + u))?.role === 'admin' ? 'yes' : 'no'; } catch (e) { a = e?.code === 'permission-denied' ? 'closed' : 'lost'; my.oops = e?.code || ''; } if (my.user?.uid !== u) return; if (a === 'no') tidy(); if (a === my.admin || (a === 'lost' && my.admin === 'yes')) return; my.admin = a; say(); } // lost — спросить не вышло: нет связи или кончился лимит
// копия источников на этом устройстве (play/cache.js) нужна только вошедшему администратору: вышел или лишился прав — стираем. Незаписанное не трогаем
const tidy = () => { try { if (localStorage.getItem('z:copy')) import('./play/cache.js').then(m => m.wipe()).catch(() => {}); } catch {} };
export const last = () => my.user?.uid || ls.get('in', ''); // кто входил на этом устройстве последним: без связи вход проверить нельзя
// связь пропала: пробуем ещё раз с того места, где остановились
export async function retry() { try { if (!db) { my.state = 'wait'; await wake(); } else if (my.user && my.state !== 'in') { my.state = 'wait'; await attach(); } if (my.user && my.state === 'in' && my.admin !== 'yes') await role(); } catch (e) { trouble(e); } return my.state === 'in' && my.admin === 'yes'; }
const say = () => host?.changed();

async function onUser(u) {
  if (!u) { Object.assign(my, { admin: '', state: 'out', user: null, friends: [], got: [], sent: [], code: '', pid: null }); ls.del('in'); ls.del('mates'); tidy(); return say(); }
  my.user = u; ls.set('in', u.uid); await attach();
}
// Какой профиль на этом устройстве принадлежит вошедшему. Чужие оценки (общий компьютер) ни с чем не смешиваем
async function attach(choice, name) {
  const uid = my.user.uid, L = links()[uid]; let pid = L && host.prof(L.pid) ? L.pid : null;
  if (!pid) {
    const cloud = await db.get('users/' + uid), me = host.me(), taken = Object.values(links()).some(l => l.pid === me?.id), n = me ? Object.keys(me.ratings).length : 0;
    if (me && !taken && (!cloud || !n || choice === 'join')) pid = me.id;
    else if (me && !taken && !choice) { my.state = 'ask'; my.ask = { here: n, name: me.name, there: Object.keys(JSON.parse(cloud.data).ratings || {}).length }; return say(); }
    else { const nm = cloud?.name || name || my.user.name || typed; if (!nm) { my.state = 'name'; return say(); } pid = await host.create(nm); }
    link(uid, { pid, base: {} });
  }
  my.pid = pid; my.state = 'in'; my.ask = null; host.use(pid); say(); role(); await sync(); await refresh(true); if (my.invite) await look(my.invite.code);
}
export const choose = v => attach(v); export const named = n => attach('new', n);

// ——— одни и те же оценки везде ———
let run = null, again = false, timer;
export const touch = () => { if (my.state !== 'in') return; clearTimeout(timer); timer = setTimeout(() => sync().catch(trouble), 1500); };
export function sync() {
  if (my.state !== 'in') return Promise.resolve(); if (run) { again = true; return run; }
  run = work().finally(() => { run = null; if (again) { again = false; touch(); } }); return run;
}
async function work() {
  const uid = my.user.uid, L = links()[uid], p = host.prof(L.pid); if (!p) return; const mine = Object.fromEntries(LISTS.map(c => [c, c === 'custom' ? host.custom() : structuredClone(p[c] || {})])); let r;
  await db.swap('users/' + uid, old => { r = merge(L.base || {}, mine, old ? JSON.parse(old.data) : {}); my.code = old?.code || my.code || ''; return r.push || !old ? { v: 1, name: p.name, code: my.code, data: JSON.stringify(r.out), at: Date.now() } : null; });
  const still = r.ops.filter(o => flat((o.c === 'custom' ? host.custom() : host.prof(L.pid)[o.c] || {})[o.k]) === flat(mine[o.c][o.k])); // пока сверялись, человек мог поставить оценку
  if (still.length) await host.apply(L.pid, still);
  const c = card(p.name, r.out), k = flat(c); if (links()[uid].card !== k) await db.put('cards/' + uid, { v: 1, ...c, at: Date.now() });
  link(uid, { base: r.out, card: k }); my.fail = ''; for (const s of my.got) if (s.st === 'new' && host.prof(L.pid).watch[s.item]) mark(s.item, 'watch');
}
// что видят друзья: имя, оценки, просмотренное и «не предлагать». Причины и ответы на вопросы остаются у хозяина
const card = (name, p) => ({ name, r: JSON.stringify(Object.fromEntries(Object.entries(p.ratings).filter(a => a[1].s).map(([k, r]) => [k, r.s]))), seen: JSON.stringify(Object.keys(p.skip).filter(k => p.skip[k].why === 'seen')), ban: JSON.stringify(Object.keys(p.meta).filter(k => k.startsWith('no:') && p.meta[k])).slice(0, 400) });

// ——— друзья ———
const json = (t, d) => { try { return JSON.parse(t) ?? d; } catch { return d; } };
function person(c) { // чужим данным не верим: берём только то, что похоже на оценки
  if (!c?.uid) return null; const r = json(c.r, {}), R = {}; for (const [k, s] of Object.entries(r)) if (ID.test(k) && Number.isFinite(s) && s >= 1 && s <= 10) R[k] = { s };
  const seen = json(c.seen, []), ban = json(c.ban, []); const name = String(c.name || 'Друг').slice(0, 24), id = 'u:' + c.uid;
  return { id, uid: c.uid, name, raw: c, prof: { id, name, ratings: R, pairs: {}, traits: {}, watch: {}, nodub: {}, skip: Object.fromEntries((Array.isArray(seen) ? seen : []).filter(k => ID.test(k)).map(k => [k, { why: 'seen' }])), meta: Object.fromEntries((Array.isArray(ban) ? ban : []).filter(k => /^no:\w{1,12}$/.test(k)).map(k => [k, 1])) } };
}
export const mate = id => my.friends.find(f => f.id === id || f.uid === id);
let seenAt = 0, busy = null;
export function refresh(force) { if (my.state !== 'in' || (!force && Date.now() - seenAt < 6e4)) return Promise.resolve(); return busy ??= pull().finally(() => { busy = null; }); }
async function pull() {
  const uid = my.user.uid, [pairs, got, sent] = await Promise.all([db.list('pairs', 'u', 'array-contains', uid), db.list('recs', 'to', '==', uid), db.list('recs', 'from', '==', uid)]);
  const ids = pairs.map(p => p.u.find(x => x !== uid)).filter(Boolean), cards = await Promise.all(ids.map(id => db.get('cards/' + id).catch(() => null)));
  if (my.user?.uid !== uid) return; my.friends = cards.map((c, i) => person(c ? { ...c, uid: ids[i] } : { uid: ids[i], name: 'Друг' })).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const ok = s => ID.test(s.item) && typeof s.note === 'string'; my.got = got.filter(s => ok(s) && mate(s.from)).sort((a, b) => b.at - a.at); my.sent = sent.filter(s => ok(s) && mate(s.to)).sort((a, b) => b.at - a.at);
  ls.set('mates', { uid, list: my.friends.map(f => f.raw) }); seenAt = Date.now(); say();
}
const fresh = () => { const b = crypto.getRandomValues(new Uint8Array(16)); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').slice(0, 22); };
export async function invite() {
  if (!my.code) { const c = fresh(); await db.put('invites/' + c, { from: my.user.uid, name: host.prof(my.pid).name, at: Date.now() }); await db.patch('users/' + my.user.uid, { code: c }); my.code = c; }
  return SITE + '#f=' + my.code;
}
export async function rotate() { const old = my.code; if (old) { await db.drop('invites/' + old); my.code = ''; await db.patch('users/' + my.user.uid, { code: '' }); } return invite(); }
// открыли ссылку-приглашение: помним её, пока человек не вошёл и не ответил
export function invited(code) { if (!ON || !CODE.test(code || '')) return; my.invite = { code }; ls.set('invite', code); }
export const recall = () => { const c = ls.get('invite', ''); if (ON && CODE.test(c)) my.invite = { code: c }; return !!my.invite; };
export const decline = () => { my.invite = null; ls.del('invite'); say(); };
export async function look(code) {
  const v = await db.get('invites/' + code); if (!my.invite || my.invite.code !== code) return;
  my.invite = !v ? { code, gone: true } : { code, from: v.from, name: String(v.name || 'Друг').slice(0, 24), own: v.from === my.user?.uid, old: my.friends.some(f => f.uid === v.from) }; say();
}
const both = x => { const u = [my.user.uid, x].sort(); return { id: u.join('_'), u }; };
export async function accept() {
  const v = my.invite, { id, u } = both(v.from); await db.put('pairs/' + id, { u, by: my.user.uid, code: v.code, at: Date.now() }); my.invite = null; ls.del('invite'); await refresh(true); return mate(v.from);
}
export async function part(uid) { // старую ссылку меняем, иначе по ней можно вернуться
  await db.drop('pairs/' + both(uid).id); await Promise.all([...my.got.filter(s => s.from === uid), ...my.sent.filter(s => s.to === uid)].map(s => db.drop('recs/' + s.id).catch(() => {})));
  if (my.code) await rotate().catch(() => {}); await refresh(true);
}

// ——— советы ———
export async function advise(uid, item, note) {
  const me = my.user.uid, r = { from: me, to: uid, item, note: note.trim().slice(0, 140), st: 'new', at: Date.now() }, id = `${me}_${uid}_${item}`; await db.put('recs/' + id, r); my.sent.unshift({ id, ...r });
}
export function mark(item, st) { for (const s of my.got) if (s.item === item && s.st !== st) { s.st = st; db?.patch('recs/' + s.id, { st }).catch(() => {}); } }
export const waiting = () => { const p = host?.prof(my.pid); return p ? my.got.filter(s => s.st === 'new' && host.has(s.item) && !p.ratings[s.item] && !p.watch[s.item] && !p.skip[s.item]) : []; };

// ——— вход и выход ———
export const auth = {
  google: () => db.google(), enter: (e, p) => db.enter(e, p), join: (e, p, n) => { typed = n; return db.join(e, p, n); }, reset: e => db.reset(e),
  leave: async () => { await sync().catch(() => {}); await db.leave(); },
  async kill(pass) { await db.prove(pass); clearTimeout(timer); await run?.catch(() => {}); clearTimeout(timer); const uid = my.user.uid, go = p => db.drop(p).catch(() => {});
    await Promise.all([...await db.list('recs', 'to', '==', uid), ...await db.list('recs', 'from', '==', uid)].map(s => go('recs/' + s.id))); await Promise.all((await db.list('pairs', 'u', 'array-contains', uid)).map(p => go('pairs/' + p.id)));
    if (my.code) await go('invites/' + my.code); await db.drop('cards/' + uid); await db.drop('users/' + uid); const L = links(); delete L[uid]; ls.set('links', L); await db.kill(); }
};
const WHY = { 'auth/invalid-credential': 'Почта или пароль не подходят', 'auth/wrong-password': 'Почта или пароль не подходят', 'auth/user-not-found': 'Почта или пароль не подходят', 'auth/email-already-in-use': 'С этой почтой кабинет уже есть. Нажми «Войти»', 'auth/weak-password': 'Пароль слишком простой, нужно хотя бы 6 знаков', 'auth/password-does-not-meet-requirements': 'Пароль слишком простой', 'auth/invalid-email': 'Почта написана с ошибкой', 'auth/missing-password': 'Напиши пароль',
  'auth/popup-blocked': 'Браузер не дал открыть окно Google. Разреши всплывающие окна или войди по почте', 'auth/network-request-failed': 'Google не ответил. Проверь интернет', 'auth/too-many-requests': 'Слишком много попыток. Подожди пару минут', 'auth/unauthorized-domain': 'По этому адресу сайта Google не пускает. Войди по почте', 'auth/operation-not-allowed': 'Этот способ входа не включён в Firebase', 'auth/configuration-not-found': 'В Firebase ещё не включён вход', 'not-found': 'В Firebase ещё не создана база', 'auth/user-mismatch': 'Это другой аккаунт Google', 'permission-denied': 'База не пустила. Обнови страницу и попробуй ещё раз', 'resource-exhausted': 'Дневной лимит базы кончился. Завтра заработает само', unavailable: 'База не ответила. Проверь интернет', 'deadline-exceeded': 'База не ответила вовремя. Проверь интернет', memory: 'Браузер не даёт хранить данные' };
export const why = e => /popup-closed|cancelled-popup|user-cancelled/.test(e?.code || '') ? '' : WHY[e?.code] || WHY[e?.message] || 'Не получилось. Попробуй ещё раз';
function trouble(e) { console.warn('кабинет:', e?.code || e?.message || e); my.fail = why(e); my.oops = e?.code || ''; if (my.state === 'wait') my.state = 'lost'; say(); }
// при открытии сайта: если уже входил, тихо подключаемся; если открыл приглашение, показываем, кто зовёт
export async function wake() { if (!ON || !(ls.get('in', '') || my.invite)) return; try { await load(); await first; if (my.invite && !my.invite.name && !my.invite.gone) await look(my.invite.code); } catch (e) { trouble(e); } }
export const pulse = () => { if (my.state === 'in' && !document.hidden && Date.now() - seenAt > 6e4) Promise.all([sync(), refresh()]).catch(trouble); };
