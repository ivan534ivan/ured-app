// Provjere da nijedan korisnik ni prozor ne može neprimjetno pregaziti tuđe izmjene
import { beforeEach, expect, test } from 'vitest';
import { napraviSpremanje } from '../src/spremanje.js';
import { usporedi, stanjeObroka, usporediStanja } from '../src/povijest.js';

let baza;
const k = (x) => structuredClone(x);
const transakcija = async (fn) => { const w = []; await fn({ citaj: async (a, id) => (baza[a + '/' + id] ? k(baza[a + '/' + id]) : null), pisi: (a, id, x) => w.push(() => (baza[a + '/' + id] = k(x))), brisi: (a, id) => w.push(() => delete baza[a + '/' + id]), sada: () => 1 }); w.forEach((f) => f()); };
const projekt = (iznos = 100, status = 'nije') => ({ naziv: 'P', nositelj: 'Aksilap534', faze: [{ id: 'f', oznaka: 'A', iznos, obroci: [{ id: 'o', opis: '1. obrok', iznos, status, racun: '' }] }] });
const povijest = () => Object.entries(baza).filter(([x]) => x.startsWith('povijest/')).map(([, x]) => x);
let ivan, marko;
beforeEach(() => { baza = { 'projekti/p': projekt() }; ivan = napraviSpremanje(transakcija, () => 'ivan'); marko = napraviSpremanje(transakcija, () => 'marko'); });

test('stari zapis bez verzije sprema se i dobiva verziju', async () => {
  await ivan.spremi('projekti', 'p', projekt(150));
  expect(baza['projekti/p'].faze[0].iznos).toBe(150); expect(baza['projekti/p'].verzija).toBeTruthy();
});
test('tko sprema iz zastarjelog stanja, biva odbijen i ništa se ne mijenja', async () => {
  const markovo = k(baza['projekti/p']);
  await ivan.spremi('projekti', 'p', projekt(150));
  markovo.faze[0].obroci[0].iznos = 999;
  const prije = k(baza);
  await expect(marko.spremi('projekti', 'p', markovo)).rejects.toThrow('promijenio netko drugi');
  expect(baza).toEqual(prije);
});
test('vlastita uzastopna spremanja iz istog obrasca prolaze', async () => {
  await ivan.spremi('projekti', 'p', projekt(1)); await ivan.spremi('projekti', 'p', projekt(2)); await ivan.spremi('projekti', 'p', projekt(3));
  expect(baza['projekti/p'].faze[0].iznos).toBe(3);
});
test('zastarjeli obrazac ne prolazi ni kad sam poslije tuđe izmjene i sam spremao', async () => {
  const mojObrazac = projekt(5);
  await ivan.spremi('projekti', 'p', projekt(1));
  await marko.spremi('projekti', 'p', { ...projekt(2), verzija: baza['projekti/p'].verzija });
  await ivan.spremi('projekti', 'p', { ...projekt(3), verzija: baza['projekti/p'].verzija });
  await expect(ivan.spremi('projekti', 'p', mojObrazac)).rejects.toThrow();
});
test('kad prva izmjena u nizu ne uspije, ne prolaze ni one koje se na nju nastavljaju', async () => {
  await marko.spremi('projekti', 'p', projekt(7));
  const a = ivan.spremi('projekti', 'p', projekt(1), 'v1'), b = ivan.spremi('projekti', 'p', { ...projekt(2), verzija: 'v1' }, 'v2');
  expect((await Promise.allSettled([a, b])).map((x) => x.status)).toEqual(['rejected', 'rejected']);
  expect(baza['projekti/p'].faze[0].iznos).toBe(7);
});
test('zajedničko spremanje: ako jedan zapis ne prođe, ne zapisuje se nijedan', async () => {
  baza['ponude/x'] = { broj: '1', verzija: 'marko' }; const prije = k(baza);
  await expect(ivan.spremiZajedno([{ kolekcija: 'projekti', id: 'p', podaci: projekt(8) }, { kolekcija: 'ponude', id: 'x', podaci: { broj: '1' } }])).rejects.toThrow();
  expect(baza).toEqual(prije);
});
test('novi zapis ne može zamijeniti postojeći', async () => {
  await ivan.spremi('ponude', 'n', { broj: '273' });
  await expect(ivan.spremi('ponude', 'n', { broj: '273' })).rejects.toThrow();
  await expect(marko.spremi('ponude', 'n', { broj: '273' })).rejects.toThrow();
});
test('obrisani zapis ne oživljava zastarjelim spremanjem', async () => {
  await ivan.spremi('projekti', 'p', projekt(1)); const v = baza['projekti/p'].verzija;
  await marko.obrisi('projekti', 'p');
  await expect(ivan.spremi('projekti', 'p', { ...projekt(2), verzija: v })).rejects.toThrow('obrisan');
});
test('povijest bilježi tko je i što promijenio, a zadaci je ne pune', async () => {
  await marko.spremi('projekti', 'p', projekt(100, 'placeno'));
  await marko.spremi('projekti', 'p', { ...projekt(100, 'placeno'), zadaci: [{ tekst: 'x' }] });
  expect(povijest()).toHaveLength(1);
  expect(povijest()[0]).toMatchObject({ tko: 'marko', dokument: 'p', promjene: [{ opis: 'A · 1. obrok: status', staro: 'Nije fakturirano', novo: 'Plaćeno' }] });
});
test('povijest bilježi uklonjenu fazu i trajno brisanje s iznosima', () => {
  const p = projekt(100, 'placeno');
  expect(usporedi('projekti', p, { ...p, faze: [] })[0]).toMatchObject({ staro: '100 € · Plaćeno', novo: 'uklonjeno' });
  expect(usporedi('projekti', p, null).map((x) => x.novo)).toEqual(['trajno obrisan', 'uklonjeno']);
});
test('kontrola otkriva promjenu iznosa, statusa, računa, ureda i nestali obrok', () => {
  const p = { id: 'p', ...projekt(100, 'placeno') }, s = stanjeObroka([p]);
  expect(usporediStanja(s, stanjeObroka([k(p)]))).toEqual([]);
  const izm = (fn) => { const x = k(p); fn(x, x.faze[0].obroci[0]); return usporediStanja(s, stanjeObroka([x])); };
  for (const fn of [(x, o) => (o.iznos = 100.01), (x, o) => (o.status = 'nije'), (x, o) => (o.racun = '7'), (x) => (x.nositelj = 'Studio Bokalab'), (x) => (x.faze = []), (x) => (x.obrisano = '2026')]) expect(izm(fn)).toMatchObject([{ fakturirano: true }]);
});
test('drukčiji redoslijed istih podataka iz baze nije promjena', () => {
  const p = (d) => ({ broj: '1/2026', status: 'nacrt', faze: ['A', 'B'], stavke: [], dinamika: d }), a = [{ p: 75 }, { p: 25 }], b = [{ p: 100 }];
  expect(usporedi('ponude', p({ B: b, A: a }), p({ A: a, B: b }))).toEqual([]);
});
