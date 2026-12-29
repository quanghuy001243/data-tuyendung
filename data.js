// Tuyển dụng WASU — lớp dữ liệu (Firebase Auth + Firestore, chung dự án với Văn phòng WASU)
// hr_access/{uid}: tài khoản cơ sở · hr_candidates/{id}: ứng viên · hr_settings/main: danh mục
function firebaseStore() {
  const cfg = {
    apiKey: 'AIzaSyAlm0Nio8WSBdxYSL6xRCh9SmTmQM2sajk', authDomain: 'chamcong-wasu.firebaseapp.com',
    projectId: 'chamcong-wasu', storageBucket: 'chamcong-wasu.firebasestorage.app',
    messagingSenderId: '841862989122', appId: '1:841862989122:web:38ec38d46a535fbe0934db',
  };
  firebase.initializeApp(cfg);
  const auth = firebase.auth(), db = firebase.firestore();
  const rows = s => s.docs.map(d => ({ ...d.data(), id: d.id }));
  const cands = () => db.collection('hr_candidates');
  return {
    onAuth: cb => auth.onAuthStateChanged(cb),
    login: (e, p) => auth.signInWithEmailAndPassword(e, p),
    logout: () => auth.signOut(),
    reset: e => auth.sendPasswordResetEmail(e),
    async access(uid) {
      const [a, u, h] = await Promise.all([`admins/${uid}`, `users/${uid}`, `hr_access/${uid}`].map(p => db.doc(p).get()));
      const prof = u.exists ? u.data() : {}, hr = h.exists ? h.data() : null;
      if (a.exists) return { role: 'admin', branch: '*', name: prof.name || 'Quản trị' };
      if (hr && hr.active) return { role: 'branch', branch: hr.branch, name: hr.name };
      if (prof.active === true && prof.role === 'viewer') return { role: 'viewer', branch: '*', name: prof.name || '' };
      return null;
    },
    watchSettings: (cb, err) => db.doc('hr_settings/main').onSnapshot(s => cb(s.exists ? s.data() : {}), err),
    saveSettings: d => db.doc('hr_settings/main').set(d, { merge: true }),
    // Cơ sở: lấy toàn bộ của cơ sở mình rồi lọc ngày trên máy (khỏi cần tạo chỉ mục); quản trị: lọc ngày trên máy chủ
    watchCandidates(branch, from, to, cb, err) {
      const q = branch === '*' ? cands().where('date', '>=', from).where('date', '<=', to) : cands().where('branch', '==', branch);
      return q.onSnapshot(s => cb(rows(s).filter(r => r.date >= from && r.date <= to)), err);
    },
    async byPhone(phone, branch) {
      let q = cands().where('phone', '==', phone);
      if (branch !== '*') q = q.where('branch', '==', branch);
      return rows(await q.get());
    },
    newId: () => cands().doc().id,
    save: (id, d) => cands().doc(id).set(d),
    remove: id => cands().doc(id).delete(),
    watchAccounts: (cb, err) => db.collection('hr_access').onSnapshot(s => cb(rows(s)), err),
    setAccount: (id, d) => db.doc(`hr_access/${id}`).update(d),
    async addAccount({ name, email, password, branch }) {
      let uid;
      const app2 = firebase.apps.find(a => a.name === 'secondary') || firebase.initializeApp(cfg, 'secondary');
      try {
        uid = (await app2.auth().createUserWithEmailAndPassword(email, password)).user.uid;
        await app2.auth().signOut();
      } catch (e) {
        if (e.code !== 'auth/email-already-in-use') throw e;
        // Email đã có tài khoản trong Văn phòng WASU: cấp thêm quyền, giữ nguyên mật khẩu cũ
        const s = await db.collection('users').where('email', '==', email).get();
        if (s.empty) throw e;
        uid = s.docs[0].id;
        await db.doc(`hr_access/${uid}`).set({ name, email, branch, active: true, createdAt: Date.now() });
        return 'linked';
      }
      await db.doc(`hr_access/${uid}`).set({ name, email, branch, active: true, createdAt: Date.now() });
      return 'created';
    },
  };
}
