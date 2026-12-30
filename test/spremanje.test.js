// Provjere da nijedan korisnik ni prozor ne može neprimjetno pregaziti tuđe izmjene
import { beforeEach, describe, expect, test } from 'vitest';
import { pripoji, odvoji, podijeli } from '../src/pripoji.js';
import { zbroj, dioUreda } from '../src/calc.js';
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
describe('pripajanje projekta', () => {
  const ob = (id, iznos, status = 'nije', racun = '') => ({ id, opis: '1. obrok', iznos, status, racun });
  const cilj = { id: 'c', brojProjekta: 'bl-33/2026', broj: '239/2026', naziv: 'Kuća', nositelj: 'Studio Bokalab', napomena: '', zadaci: [], faze: [{ id: 'cA', oznaka: 'A', iznos: 100, obroci: [ob('1', 100, 'placeno', '9-01-1')] }] };
  const izvor = { id: 'i', broj: '252/2026', naziv: 'Kuća – interijer', nositelj: 'Aksilap534', napomena: 'x', zadaci: [{ id: 'z', faza: 'iA', tekst: 't' }], faze: [{ id: 'iA', oznaka: 'A', iznos: 40.55, suradnici: [{ struka: 'S', iznos: 10 }], obroci: [ob('1', 20.55, 'izdano', '5'), ob('2', 20)] }, { id: 'iB', oznaka: 'B', iznos: 5, obroci: [ob('1', 5)] }] };
  const primijeni = (l, zap) => { const m = new Map(l.map((x) => [x.id, x])); zap.filter((z) => z.kolekcija === 'projekti').forEach((z) => m.set(z.id, { id: z.id, ...z.podaci })); return [...m.values()]; };
  const zbrojevi = (l) => ['Aksilap534', 'Studio Bokalab'].map((u) => zbroj({ faze: l.filter((p) => !p.obrisano).flatMap((p) => dioUreda(p, u).faze) }));
  const prije = [cilj, izvor];
  test('zbrojevi po uredu, računi i statusi ostaju isti', () => {
    const l = primijeni(prije, pripoji(izvor, cilj));
    expect(zbrojevi(l)).toEqual(zbrojevi(prije));
    expect(usporediStanja(stanjeObroka(prije), stanjeObroka(l))).toEqual([]);
    expect(l[0].faze.map((f) => f.oznaka)).toEqual(['A', 'INT 1', 'INT 2']);
    expect(l[1]).toMatchObject({ pripojenU: 'c', faze: izvor.faze });
    expect(l[0].napomena).toContain('252/2026');
  });
  test('ista oznaka faze dobiva broj ponude', () => expect(pripoji({ ...izvor, naziv: 'Dodatak' }, cilj)[0].podaci.faze.map((f) => f.oznaka)).toEqual(['A', 'A / 252', 'B']));
  test('odvajanje vraća projekt s naplatom unesenom u međuvremenu', () => {
    const l = primijeni(prije, pripoji(izvor, cilj)); l[0] = k(l[0]); l[0].faze[1].obroci[1].status = 'placeno';
    const n = primijeni(l, odvoji(l[1], l[0]));
    expect(zbrojevi(n)).toEqual(zbrojevi(l)); expect(n[0].faze).toEqual(cilj.faze); expect(n[1].obrisano).toBeUndefined();
    expect(n[1].faze.map((f) => f.oznaka)).toEqual(['A', 'B']); expect(n[1].faze[0].obroci[1].status).toBe('placeno'); expect(n[1].zadaci).toEqual(izvor.zadaci);
  });
  test('ponude prelaze na zajednički projekt i vraćaju se', () => {
    const po = { id: 'po', broj: '252/2026', projektId: 'i' }, zap = pripoji(izvor, cilj, [po]), z = zap[2];
    expect(z).toMatchObject({ kolekcija: 'ponude', id: 'po', podaci: { projektId: 'c' } });
    expect(odvoji(izvor, { id: 'c', ...zap[0].podaci }, [{ id: 'po', ...z.podaci }])[2].podaci).toEqual({ broj: '252/2026', projektId: 'i' });
  });
  test('ne može se pripojiti samome sebi ni dvaput', () => { expect(() => pripoji(cilj, cilj)).toThrow(); const c = primijeni(prije, pripoji(izvor, cilj))[0]; expect(() => pripoji(izvor, c)).toThrow(); expect(() => pripoji(c, { ...cilj, id: 'd', faze: [] })).toThrow('Prvo'); });
  test('odvajanje ne gubi podatke kad zajedničkog projekta ili faza više nema', () => { const i = primijeni(prije, pripoji(izvor, cilj))[1]; expect(odvoji(i, undefined)[0].podaci.faze).toEqual(izvor.faze); expect(() => odvoji(i, cilj)).toThrow('uklonjene'); });
});

describe('podjela projekta', () => {
  const f = (o, st = 'placeno') => ({ id: 'f' + o, oznaka: o, naziv: 'Kuća ' + o, iznos: 10.55, suradnici: [{ struka: 'Statika', suradnikId: 's', iznos: 2 }], obroci: [{ id: '1', opis: '1. obrok', iznos: 5.55, status: st, racun: st === 'nije' ? '' : 'R' + o }, { id: '2', opis: '2. obrok', iznos: 5, status: 'nije', racun: '' }] });
  const p = { id: 'p', broj: '209/2025', brojProjekta: '', naziv: 'Četiri kuće', nositelj: 'Aksilap534', investitorId: 'i', napomena: 'n', verzija: 'v1', zadaci: [{ id: 'z', faza: 'fP', tekst: 't' }], faze: ['O', 'P', 'R', 'S'].map((o) => f(o)) };
  const l = (zap) => zap.map((z) => ({ id: z.id, ...z.podaci }));
  const svi = (x) => zbroj({ faze: x.flatMap((y) => y.faze) });
  const cent = (z) => Object.fromEntries(Object.entries(z).map(([a, b]) => [a, Math.round(b * 100)]));
  test('svaka faza u svoj projekt: iznosi, računi i statusi ostaju isti', () => {
    const n = l(podijeli(p, ['O', 'P', 'R', 'S'].map((o, i) => ({ broj: 'a534-' + (82 + i) + '/2024', naziv: 'Kuća ' + o })), { fO: 0, fP: 1, fR: 2, fS: 3 }));
    expect(n.map((x) => [x.brojProjekta, x.faze.map((y) => y.oznaka).join()])).toEqual([['a534-82/2024', 'O'], ['a534-83/2024', 'P'], ['a534-84/2024', 'R'], ['a534-85/2024', 'S']]);
    expect(cent(svi(n))).toEqual(cent(svi([p]))); expect(usporediStanja(stanjeObroka([p]), stanjeObroka(n))).toEqual([]);
    expect(n[0]).toMatchObject({ id: 'p', verzija: 'v1', zadaci: [] }); expect(n[1]).toMatchObject({ investitorId: 'i', broj: '209/2025', zadaci: p.zadaci }); expect(n[1].verzija).toBeUndefined();
    expect(new Set(n.map((x) => x.id)).size).toBe(4);
  });
  test('faza u svakom projektu: iznosi ostaju u prvom, u drugom su 0 €', () => {
    const n = l(podijeli(p, [{ broj: '', naziv: 'A' }, { broj: '', naziv: 'B' }], { fO: 'svi', fP: 'svi', fR: 'svi', fS: 'svi' }));
    expect(n[0].faze).toEqual(p.faze); expect(n[1].faze.map((x) => x.oznaka)).toEqual(['O', 'P', 'R', 'S']);
    expect(svi([n[1]])).toEqual({ ugovoreno: 0, fakturirano: 0, naplaceno: 0, suradnici: 0, naplSur: 0, preostalo: 0 });
    expect(n[1].faze.flatMap((x) => x.obroci).every((o) => o.status === 'nije' && !o.racun)).toBe(true);
    expect(n[1].faze[0].suradnici).toEqual([{ struka: 'Statika', suradnikId: 's', iznos: 0 }]);
  });
  test('neraspoređena faza zaustavlja podjelu', () => expect(() => podijeli(p, [{ naziv: 'A' }, { naziv: 'B' }], { fO: 0 })).toThrow());
});
