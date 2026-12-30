// Pripajanje jednog projekta drugom, npr. nadzora ili interijera koji su kasnije ponuđeni i prihvaćeni.
// Faze se sele sa svim obrocima, računima i statusima; iznosi se ne diraju. Izvorni zapis ostaje sačuvan, pa se projekt može odvojiti.
import { uredFaze, uid } from './calc.js';

const bez = ({ id, ...x }) => x;
const dodajTekst = (a, b) => [a, b].filter((x) => x && x.trim()).join('\n');

export function pripoji(izvor, cilj, ponude = []) {
  if (izvor.id === cilj.id || izvor.obrisano || cilj.obrisano) throw new Error('projekt se ne može pripojiti.');
  if (izvor.faze.some((f) => f.izProjekta)) throw new Error('projekt već sadrži pripojene faze. Prvo ih odvojite u kartici Postavke.');
  const postojece = new Set(cilj.faze.map((f) => f.oznaka)), ids = new Set(cilj.faze.map((f) => f.id));
  if (izvor.faze.some((f) => ids.has(f.id))) throw new Error('faze su već u tom projektu.');
  let n = Math.max(0, ...cilj.faze.map((f) => +/^INT (\d+)$/.exec(f.oznaka)?.[1] || 0));
  const interijer = /interijer/i.test(izvor.naziv);
  const faze = izvor.faze.map((f) => {
    const x = { ...structuredClone(f), nositelj: uredFaze(izvor, f), ponudaBroj: f.ponudaBroj || izvor.broj || '', izProjekta: izvor.id, izvornaOznaka: f.oznaka };
    if (f.dodatno === 'interijer' || (interijer && !f.mjesecno)) Object.assign(x, { oznaka: 'INT ' + ++n, dodatno: 'interijer' });
    else if (postojece.has(f.oznaka)) x.oznaka = f.oznaka + ' / ' + (parseInt(x.ponudaBroj) || 'pripojeno');
    postojece.add(x.oznaka);
    return x;
  });
  const biljeska = 'Pripojeno: ' + izvor.naziv + ', ponuda ' + (izvor.broj || '—') + ' (' + izvor.nositelj + ').' + (izvor.napomena?.trim() ? ' ' + izvor.napomena.trim() : '');
  const novi = { ...cilj, faze: [...cilj.faze, ...faze], zadaci: [...(cilj.zadaci || []), ...(izvor.zadaci || [])], napomena: dodajTekst(cilj.napomena, biljeska) };
  for (const k of ['gradjevina', 'cestice', 'ko', 'lokacija', 'povrsina']) if (!novi[k] && izvor[k]) novi[k] = izvor[k];
  return [
    { kolekcija: 'projekti', id: cilj.id, podaci: bez(novi) },
    { kolekcija: 'projekti', id: izvor.id, podaci: { ...bez(izvor), obrisano: new Date().toISOString(), pripojenU: cilj.id } },
    ...ponude.filter((x) => x.projektId === izvor.id).map((x) => ({ kolekcija: 'ponude', id: x.id, podaci: { ...bez(x), projektId: cilj.id, izProjekta: izvor.id } }))
  ];
}

// Vraća pripojeni projekt kao zaseban, sa stanjem naplate kakvo je sada u zajedničkom projektu
export function odvoji(izvor, cilj, ponude = []) {
  const { obrisano, pripojenU, ...x } = bez(izvor);
  if (!cilj) return [{ kolekcija: 'projekti', id: izvor.id, podaci: x }]; // zajednički projekt je trajno obrisan: vraća se sačuvani zapis
  const moje = cilj.faze.filter((f) => f.izProjekta === izvor.id), ids = new Set(moje.map((f) => f.id));
  if (!moje.length && izvor.faze.length) throw new Error('faze tog projekta uklonjene su iz zajedničkog projekta.');
  const zad = (cilj.zadaci || []).filter((t) => ids.has(t.faza));
  x.faze = moje.map(({ izProjekta, izvornaOznaka, ...f }) => ({ ...f, oznaka: izvornaOznaka || f.oznaka }));
  x.zadaci = zad;
  return [
    { kolekcija: 'projekti', id: izvor.id, podaci: x },
    { kolekcija: 'projekti', id: cilj.id, podaci: { ...bez(cilj), faze: cilj.faze.filter((f) => !ids.has(f.id)), zadaci: (cilj.zadaci || []).filter((t) => !ids.has(t.faza)) } },
    ...ponude.filter((p) => p.projektId === cilj.id && p.izProjekta === izvor.id).map(({ id, izProjekta, ...p }) => ({ kolekcija: 'ponude', id, podaci: { ...p, projektId: izvor.id } }))
  ];
}

// Dijeli projekt: dijelovi = [{ broj, naziv }], kamo = { id faze: redni broj dijela | 'svi' }. Prvi dio je dosadašnji zapis.
// Faza koja prelazi zadržava sve; faza u svim dijelovima zadržava iznose samo u prvom, a u ostalima počinje od 0 €.
export function podijeli(p, dijelovi, kamo) {
  if (dijelovi.length < 2) throw new Error('upišite barem dva projekta.');
  if (p.faze.some((f) => !(kamo[f.id] === 'svi' || dijelovi[kamo[f.id]]))) throw new Error('nije odabrano kamo ide svaka faza.');
  if (p.faze.some((f) => f.izProjekta && kamo[f.id] !== 0)) throw new Error('pripojene faze ostaju u prvom projektu. Odvojite ih u kartici Postavke.');
  const { zadaci = [], faze, napomena, verzija, ...opce } = bez(p);
  const prazna = (f, pid) => ({ ...structuredClone(f), id: pid + 'f' + uid(), iznos: 0, suradnici: (f.suradnici || []).map((s) => ({ ...s, iznos: 0 })), obroci: f.obroci.map((o) => ({ ...o, id: uid(), iznos: 0, status: 'nije', racun: '' })) });
  return dijelovi.map((d, i) => {
    if (i === 0) {
      const moje = faze.filter((f) => kamo[f.id] === 'svi' || kamo[f.id] === 0), van = new Set(faze.filter((f) => !moje.includes(f)).map((f) => f.id));
      return { kolekcija: 'projekti', id: p.id, podaci: { ...bez(p), brojProjekta: d.broj, naziv: d.naziv, faze: moje, zadaci: zadaci.filter((t) => !van.has(t.faza)) } };
    }
    const id = 'p' + d.naziv.replace(/\W+/g, '_') + '_' + uid();
    return { kolekcija: 'projekti', id, podaci: { ...structuredClone(opce), brojProjekta: d.broj, naziv: d.naziv, napomena: dodajTekst(napomena, 'Izdvojeno iz projekta ' + p.naziv + ', ponuda ' + (p.broj || '—') + '.'),
      faze: faze.filter((f) => kamo[f.id] === 'svi' || kamo[f.id] === i).map((f) => (kamo[f.id] === 'svi' ? prazna(f, id) : { ...structuredClone(f), izvorniId: f.izvorniId || p.id })), zadaci: zadaci.filter((t) => kamo[t.faza] === i) } };
  });
}
