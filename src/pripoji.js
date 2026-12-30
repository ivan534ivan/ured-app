// Pripajanje jednog projekta drugom, npr. nadzora ili interijera koji su kasnije ponuđeni i prihvaćeni.
// Faze se sele sa svim obrocima, računima i statusima; iznosi se ne diraju. Izvorni zapis ostaje sačuvan, pa se projekt može odvojiti.
import { uredFaze } from './calc.js';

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
