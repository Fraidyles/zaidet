// Обёртка над Firebase: вход и простые действия с базой. Грузится только у тех, кто открыл кабинет или уже вошёл.
const at = n => `https://www.gstatic.com/firebasejs/13.5.1/firebase-${n}.js`;
export async function start(config, onUser) {
  const [{ initializeApp }, A, F] = await Promise.all([import(at('app')), import(at('auth')), import(at('firestore-lite'))]);
  const app = initializeApp(config), auth = A.getAuth(app), db = F.getFirestore(app), ref = p => F.doc(db, p); auth.languageCode = 'ru';
  const person = u => u && { uid: u.uid, email: u.email || '', name: (u.displayName || '').trim().split(/\s+/)[0].slice(0, 24), google: u.providerData.some(p => p.providerId === 'google.com') };
  const google = () => { const g = new A.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); return g; };
  A.onAuthStateChanged(auth, u => onUser(person(u)));
  // документы раздела, у которых отметка времени at не раньше a и раньше b; без границ — весь раздел
  const span = (col, a, b) => F.query(F.collection(db, col), ...(a === undefined ? [] : [F.where('at', '>=', a)]), ...(b === undefined ? [] : [F.where('at', '<', b)])), rows = q => F.getDocs(q).then(r => r.docs.map(s => ({ id: s.id, ...s.data() })));
  // нет связи: облегчённая библиотека называет это «unknown», а нам важно отличить обрыв от отказа
  const clear = o => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, k === 'google' ? f : (...a) => { const r = f(...a); return r?.catch ? r.catch(e => { if (e?.code === 'unknown') e.code = 'unavailable'; throw e; }) : r; }]));
  return clear({
    google: () => A.signInWithPopup(auth, google()), // вызывать сразу по нажатию, иначе браузер не даст открыть окно
    enter: (email, pass) => A.signInWithEmailAndPassword(auth, email, pass),
    join: async (email, pass, name) => { const c = await A.createUserWithEmailAndPassword(auth, email, pass); if (name) await A.updateProfile(c.user, { displayName: name }); return c; },
    reset: email => A.sendPasswordResetEmail(auth, email), leave: () => A.signOut(auth),
    // перед удалением Google просит подтвердить, что это ты
    prove: pass => pass ? A.reauthenticateWithCredential(auth.currentUser, A.EmailAuthProvider.credential(auth.currentUser.email, pass)) : A.reauthenticateWithPopup(auth.currentUser, google()),
    kill: () => A.deleteUser(auth.currentUser),
    get: async p => { const s = await F.getDoc(ref(p)); return s.exists() ? s.data() : null; },
    put: (p, v) => F.setDoc(ref(p), v), patch: (p, v) => F.updateDoc(ref(p), v), drop: p => F.deleteDoc(ref(p)),
    list: async (col, k, op, v) => (await F.getDocs(F.query(F.collection(db, col), F.where(k, op, v)))).docs.map(s => ({ id: s.id, ...s.data() })),
    // раздел целиком, страницами по номеру: молча обрезанный список хуже медленного
    all: async (col, page = 2000) => { const out = []; for (let last;;) { const d = (await F.getDocs(F.query(F.collection(db, col), F.orderBy(F.documentId()), ...(last ? [F.startAfter(last)] : []), F.limit(page)))).docs; out.push(...d.map(s => ({ id: s.id, ...s.data() }))); if (d.length < page) return out; last = d.at(-1); } },
    since: (col, a, b) => rows(span(col, a, b)), some: async (col, ids) => { const out = []; for (let i = 0; i < ids.length; i += 30) out.push(...await rows(F.query(F.collection(db, col), F.where(F.documentId(), 'in', ids.slice(i, i + 30))))); return out; },
    // сколько документов и сумма их отметок времени, сами документы не скачиваются: одно чтение за тысячу. По ним видно, изменилось ли что-то
    tally: async (col, a, b) => { const r = (await F.getAggregate(span(col, a, b), { n: F.count(), at: F.sum('at') })).data(); return { n: r.n, at: r.at }; },
    // несколько документов одной записью: или меняется всё, или ничего. fn(старое) → { путь: данные или null — удалить }
    tx: (paths, fn) => F.runTransaction(db, async t => { const old = {}; for (const p of paths) { const s = await t.get(ref(p)); old[p] = s.exists() ? s.data() : null; } for (const [p, v] of Object.entries(fn(old))) v ? t.set(ref(p), v) : t.delete(ref(p)); }),
    // прочитать и записать так, чтобы правка с другого устройства не потерялась
    swap: (p, fn) => F.runTransaction(db, async t => { const s = await t.get(ref(p)), v = fn(s.exists() ? s.data() : null); if (v) t.set(ref(p), v); })
  });
}
