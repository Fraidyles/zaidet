// Обёртка над Firebase: вход и простые действия с базой. Грузится только у тех, кто открыл кабинет или уже вошёл.
const at = n => `https://www.gstatic.com/firebasejs/13.5.1/firebase-${n}.js`;
export async function start(config, onUser) {
  const [{ initializeApp }, A, F] = await Promise.all([import(at('app')), import(at('auth')), import(at('firestore-lite'))]);
  const app = initializeApp(config), auth = A.getAuth(app), db = F.getFirestore(app), ref = p => F.doc(db, p); auth.languageCode = 'ru';
  const person = u => u && { uid: u.uid, email: u.email || '', name: (u.displayName || '').trim().split(/\s+/)[0].slice(0, 24), google: u.providerData.some(p => p.providerId === 'google.com') };
  const google = () => { const g = new A.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); return g; };
  A.onAuthStateChanged(auth, u => onUser(person(u)));
  return {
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
    // прочитать и записать так, чтобы правка с другого устройства не потерялась
    swap: (p, fn) => F.runTransaction(db, async t => { const s = await t.get(ref(p)), v = fn(s.exists() ? s.data() : null); if (v) t.set(ref(p), v); })
  };
}
