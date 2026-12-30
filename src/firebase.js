import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, onSnapshot, setDoc, getDocs, runTransaction, serverTimestamp, deleteField, query, where, orderBy, limit } from 'firebase/firestore';
import { firebaseConfig } from './config.js';
import { napraviSpremanje } from './spremanje.js';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const prijava = () => signInWithPopup(auth, new GoogleAuthProvider());
export const odjava = () => signOut(auth);
export const naPromjenuKorisnika = (cb) => onAuthStateChanged(auth, cb);

export const prati = (kolekcija, cb, err) =>
  onSnapshot(collection(db, kolekcija), (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), err);

// Pisanje ide samo kroz transakciju: provjera verzije, podaci i povijest promjena zajedno (vidi spremanje.js)
const transakcija = (fn) => runTransaction(db, (t) => fn({
  citaj: async (k, id) => { const s = await t.get(doc(db, k, id)); return s.exists() ? s.data() : null; },
  pisi: (k, id, x) => t.set(doc(db, k, id), x),
  brisi: (k, id) => t.delete(doc(db, k, id)),
  sada: serverTimestamp
}));
export const { spremi, obrisi, spremiZajedno } = napraviSpremanje(transakcija, () => auth.currentUser?.email || '');
// Male postavke bez provjere verzije: mijenja se samo zadano polje (undefined ga uklanja)
export const postaviPolje = (kolekcija, id, polje, vrijednost) => setDoc(doc(db, kolekcija, id), { [polje]: vrijednost === undefined ? deleteField() : vrijednost }, { merge: true });

const redoslijed = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: 'estimate' }) })).map((x) => ({ ...x, vrijeme: x.vrijeme?.toDate ? x.vrijeme.toDate().toISOString() : x.vrijeme })).sort((a, b) => (a.vrijeme < b.vrijeme ? 1 : -1));
export const pratiPovijest = (dokument, cb, err) =>
  onSnapshot(dokument ? query(collection(db, 'povijest'), where('dokument', '==', dokument)) : query(collection(db, 'povijest'), orderBy('vrijeme', 'desc'), limit(100)), (snap) => cb(redoslijed(snap)), err);
export const dohvati = async (kolekcija) => redoslijed(await getDocs(collection(db, kolekcija)));

export const pratiDokument = (kolekcija, id, cb, err) =>
  onSnapshot(doc(db, kolekcija, id), (d) => cb(d.exists() ? d.data() : null), err);
