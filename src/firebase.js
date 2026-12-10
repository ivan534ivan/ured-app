import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch, getDocs } from 'firebase/firestore';
import { firebaseConfig } from './config.js';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const prijava = () => signInWithPopup(auth, new GoogleAuthProvider());
export const odjava = () => signOut(auth);
export const naPromjenuKorisnika = (cb) => onAuthStateChanged(auth, cb);

export const prati = (kolekcija, cb, err) =>
  onSnapshot(collection(db, kolekcija), (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), err);

export const spremi = (kolekcija, id, podaci) => setDoc(doc(db, kolekcija, id), podaci);
export const azuriraj = (kolekcija, id, podaci) => updateDoc(doc(db, kolekcija, id), podaci);
export const obrisi = (kolekcija, id) => deleteDoc(doc(db, kolekcija, id));

export async function uveziPocetno(seed) {
  const postojeci = await getDocs(collection(db, 'projekti'));
  if (!postojeci.empty) throw new Error('Baza već sadrži projekte. Uvoz je moguć samo u praznu bazu.');
  const batch = writeBatch(db);
  seed.investitori.forEach(({ id, ...x }) => batch.set(doc(db, 'investitori', id), x));
  seed.projekti.forEach(({ id, ...x }) => batch.set(doc(db, 'projekti', id), x));
  await batch.commit();
}

export const pratiDokument = (kolekcija, id, cb, err) =>
  onSnapshot(doc(db, kolekcija, id), (d) => cb(d.exists() ? d.data() : null), err);
