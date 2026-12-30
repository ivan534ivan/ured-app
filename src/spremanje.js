// Spremanje u bazu bez tihog pregazivanja i s poviješću promjena.
// Svaki zapis nosi oznaku verzije. Prije spremanja provjerava se je li u bazi ona verzija iz koje su izmjene krenule;
// ako ju je u međuvremenu promijenio netko drugi, spremanje se odbija. Podaci i povijest zapisuju se zajedno ili nikako.
import { usporedi } from './povijest.js';

export const oznakaVerzije = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
const NEMA = Symbol('nema'); // zapis prije toga nije postojao
const jeste = (x) => x !== undefined && x !== null;

export class Sukob extends Error {
  constructor(obrisano) {
    super(obrisano ? 'zapis je u međuvremenu obrisan.' : 'podatke je u međuvremenu promijenio netko drugi (ili drugi otvoreni prozor).');
    this.name = 'Sukob';
  }
}

// Aplikacija na jednom mjestu prikazuje neuspjela spremanja
const slusaci = new Set();
export const pratiGreske = (f) => { slusaci.add(f); return () => slusaci.delete(f); };

// transakcija(fn): fn dobiva { citaj(kolekcija, id), pisi(kolekcija, id, podaci), brisi(kolekcija, id), sada() }
export function napraviSpremanje(transakcija, tko) {
  const preth = new Map(); // moja verzija → verzija na kojoj je nastala
  let red = Promise.resolve();

  // Verzija u bazi prihvatljiva je ako je polazna ili ako od nje vode samo moja spremanja
  const potjece = (uBazi, polazna) => {
    for (let v = uBazi; ; v = preth.get(v)) {
      if (v === polazna) return true;
      if (!preth.has(v)) return false;
    }
  };

  async function izvrsi(zapisi) {
    const nove = [];
    await transakcija(async (t) => {
      nove.length = 0; // transakcija se smije ponoviti
      const stanja = [];
      for (const z of zapisi) stanja.push(await t.citaj(z.kolekcija, z.id)); // sva čitanja moraju biti prije pisanja
      zapisi.forEach((z, i) => {
        const staro = stanja[i], polazna = z.podaci?.verzija;
        if (z.brisi) {
          if (!jeste(staro)) return;
          if ('verzija' in z && !potjece(staro.verzija, z.verzija)) throw new Sukob(false);
        } else {
          if (!jeste(staro) && polazna !== undefined) throw new Sukob(true);
          if (jeste(staro) && !potjece(staro.verzija, polazna)) throw new Sukob(false);
        }
      });
      zapisi.forEach((z, i) => {
        const staro = stanja[i];
        if (z.brisi && !jeste(staro)) return;
        const novo = z.brisi ? null : { ...z.podaci, verzija: z.novaVerzija || oznakaVerzije() };
        if (z.brisi) t.brisi(z.kolekcija, z.id); else { t.pisi(z.kolekcija, z.id, novo); nove.push([novo.verzija, jeste(staro) ? staro.verzija : NEMA]); }
        const promjene = usporedi(z.kolekcija, staro || null, novo);
        if (promjene.length) t.pisi('povijest', oznakaVerzije(), { vrijeme: t.sada(), tko: tko(), kolekcija: z.kolekcija, dokument: z.id, naziv: naziv(novo || staro), promjene });
      });
    });
    nove.forEach(([v, p]) => preth.set(v, p));
  }

  // Spremanja idu jedno po jedno, redom kojim su zatražena
  const spremiZajedno = (zapisi) => { const r = red.then(() => izvrsi(zapisi)); red = r.catch((e) => slusaci.forEach((f) => f(e))); return r; };
  return {
    spremiZajedno,
    spremi: (kolekcija, id, podaci, novaVerzija) => spremiZajedno([{ kolekcija, id, podaci, novaVerzija }]),
    obrisi: (kolekcija, id) => spremiZajedno([{ kolekcija, id, brisi: true }])
  };
}
const naziv = (x) => [x.brojProjekta || (x.naziv ? '' : x.broj), x.naziv || x.narucitelj || x.ime].filter(Boolean).join(' · ');
