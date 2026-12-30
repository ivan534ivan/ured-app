// Provjere izračuna. Ako ijedna ne prođe, nova verzija se ne može izgraditi ni objaviti.
import { describe, expect, test, vi } from 'vitest';
vi.mock('../src/firebase.js', () => ({}));
vi.mock('../src/pdf.js', () => ({}));
import { zbroj, dioUreda, obrociIzDinamike, sljedeciBrojProjekta, zauzetBroj, idPonude, pomakniMjesec } from '../src/calc.js';
import { novaPonuda, ukupnoPonude, zbrojFaze, fazeIzPonude, pomakniBrojeve, novaDodatna, URED_PODACI } from '../src/Ponude.jsx';
import { fazaNadzora, ukupnoNadzor } from '../src/Nadzor.jsx';
import { fazeDodatne, ukupnoDodatno } from '../src/Dodatno.jsx';
import { kopijaKasni } from '../src/Zastita.jsx';
import { faktorCijene, postotakCijene, novaAnaliza, KVALITETA } from '../src/analiza-podaci.js';

const suma = (l) => Math.round(l.reduce((a, x) => a + x.iznos, 0) * 100) / 100;

describe('obroci', () => {
  test('zbroj obroka uvijek je jednak iznosu faze, na cent', () => {
    for (const o of ['A', 'B', 'C', 'D', 'E', 'X']) for (const iz of [0.01, 33.33, 100.01, 999.99, 2150, 12550.55, 7777.77]) expect(suma(obrociIzDinamike(o, iz))).toBe(iz);
  });
  test('faza A dijeli se 75/25', () => expect(obrociIzDinamike('A', 2150).map((o) => o.iznos)).toEqual([1612.5, 537.5]));
});

describe('zbroj projekta', () => {
  const p = { nositelj: 'Aksilap534', faze: [
    { iznos: 1000, suradnici: [{ iznos: 250 }], obroci: [{ iznos: 600, status: 'placeno' }, { iznos: 400, status: 'izdano' }] },
    { iznos: 500, nositelj: 'Studio Bokalab', obroci: [{ iznos: 500, status: 'nije' }] }] };
  test('ugovoreno, fakturirano, naplaćeno, preostalo i suradnici', () => expect(zbroj(p)).toEqual({ ugovoreno: 1500, fakturirano: 1000, naplaceno: 600, suradnici: 250, naplSur: 150, preostalo: 900 }));
  test('iznosi se dijele po uredu koji fakturira', () => {
    expect(zbroj(dioUreda(p, 'Aksilap534')).ugovoreno).toBe(1000);
    expect(zbroj(dioUreda(p, 'Studio Bokalab')).ugovoreno).toBe(500);
  });
});

describe('ponuda za projekt', () => {
  const po = { id: 'po', ...novaPonuda([], 'Aksilap534') };
  test('predložak za 200 m² iznosi 12.550 €', () => expect(ukupnoPonude(po)).toBe(12550));
  test('projekt iz ponude ima isti ukupni iznos i nijedan obrok nije fakturiran', () => {
    const faze = fazeIzPonude(po, 'p');
    faze.forEach((f) => { expect(suma(f.obroci)).toBe(zbrojFaze(po, f.oznaka)); });
    expect(zbroj({ faze })).toMatchObject({ ugovoreno: 12550, fakturirano: 0, naplaceno: 0 });
  });
  test('PDV obračunava samo Aksilap534', () => { expect(URED_PODACI.Aksilap534.pdv).toBe(true); expect(URED_PODACI['Studio Bokalab'].pdv).toBe(false); });
});

describe('stručni nadzor', () => {
  const d = { naziv: '', nositelj: 'Aksilap534', cijena: '300', od: '2026-11', mjeseci: 8, prijava: 100, izvjesce: 200, izvjesceGl: 200 };
  test('8 mjeseci po 300 €, prijava i dva izvješća = 2.900 €', () => { expect(ukupnoNadzor(d)).toBe(2900); expect(fazaNadzora(d, 'p').iznos).toBe(2900); });
  test('mjeseci prelaze u novu godinu', () => { expect(pomakniMjesec('2026-11', 2)).toBe('2027-01'); expect(fazaNadzora(d, 'p').obroci.filter((o) => o.mjesec).pop().mjesec).toBe('2027-06'); });
});

describe('interijer', () => {
  test('stavke bez iznosa ne ulaze, ostale zadržavaju iznos', () => {
    const po = { id: 'x', ...novaDodatna([], 'interijer', 'Studio Bokalab') };
    po.stavke[0].iznos = 2500.55; po.stavke[2].iznos = 200;
    const f = fazeDodatne(po, 'p');
    expect(f.map((x) => x.oznaka)).toEqual(['INT 1', 'INT 2']);
    expect(ukupnoDodatno(po)).toBe(2700.55);
    f.forEach((x) => expect(suma(x.obroci)).toBe(x.iznos));
  });
});

test('predložak interijera nema plan oplate ni plan armature', () => expect(JSON.stringify(novaDodatna([], 'interijer', 'Aksilap534').stavke)).not.toMatch(/oplat|armatur/i));

describe('analiza potreba', () => {
  test('do 200 m² vrijedi paušal, iznad raste s površinom', () => { expect(faktorCijene(150)).toBe(1); expect(faktorCijene(300)).toBe(1.5); });
  test('rekonstrukcija 10 % i zaštićeno područje 15 % se zbrajaju', () => expect(postotakCijene({ ...novaAnaliza(), zahvat: 'rekonstrukcija', zasticeno: 'da' })).toBe(25));
  test('kvaliteta gradnje 1.500 i 1.800 €/m²', () => expect(KVALITETA.map((k) => k[1])).toEqual([1500, 1800]));
});

describe('brojevi', () => {
  const pr = ['a534-118/2026', 'a534-100/2024', 'bl-37/26', 'bl-11/24', '', '5/2026'].map((brojProjekta, i) => ({ id: 'p' + i, brojProjekta }));
  test('svaki ured ima svoj niz projekata', () => { expect(sljedeciBrojProjekta(pr, 'Aksilap534', 2026)).toBe('a534-120/2026'); expect(sljedeciBrojProjekta(pr, 'Studio Bokalab', 2026)).toBe('bl-40/2026'); });
  test('niz projekata ne kreće od 1 u novoj godini', () => { expect(sljedeciBrojProjekta(pr, 'Aksilap534', 2027)).toBe('a534-120/2027'); expect(sljedeciBrojProjekta(pr, 'Studio Bokalab', 2027)).toBe('bl-40/2027'); });
  test('niz se nastavlja na najveći broj u aplikaciji', () => expect(sljedeciBrojProjekta([...pr, { id: 'x', brojProjekta: 'bl-40/2027' }], 'Studio Bokalab', 2027)).toBe('bl-41/2027'));
  test('bl-47/2021 ne pomiče Bokalabov niz niti zauzima budući bl-47', () => { const l = [...pr, { id: 'j', brojProjekta: 'bl-47/2021' }]; expect(sljedeciBrojProjekta(l, 'Studio Bokalab', 2027)).toBe('bl-40/2027'); expect(zauzetBroj(l, 'bl-47/2027')).toBeUndefined(); expect(zauzetBroj(l, 'bl-47/2021')?.id).toBe('j'); });
  test('zauzet je isti redni broj istog ureda, i s drugom godinom', () => { expect(zauzetBroj(pr, 'BL-37/2027')?.id).toBe('p2'); expect(zauzetBroj(pr, 'a534-37/2026')).toBeUndefined(); expect(zauzetBroj(pr, 'bl-37/26', 'p2')).toBeUndefined(); expect(zauzetBroj(pr, '')).toBeUndefined(); });
  test('ponude oba ureda idu u jedan niz: prva je 272/2026, a u novoj godini slijedi 273/2027', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-12-30T12:00:00')); expect(novaPonuda([], 'Aksilap534').broj).toBe('272/2026');
      vi.setSystemTime(new Date('2027-01-04T12:00:00')); expect(novaPonuda([{ broj: '272/2026' }], 'Studio Bokalab').broj).toBe('273/2027');
    } finally { vi.useRealTimers(); }
  });
  test('nova ponuda ne može dobiti zapis postojeće', () => expect(idPonude([{ id: 'po-270-2026' }], '270/2026')).not.toBe('po-270-2026'));
});

describe('brisanje nacrta ponude', () => {
  const p = (n, status = 'nacrt', x = {}) => ({ id: 'i' + n, broj: n + '/2026', status, ...x });
  const pomak = (l, i) => pomakniBrojeve(l, l[i]).map((x) => x.po.broj + '>' + x.broj);
  test('kasniji nacrti se pomiču, raniji ne', () => expect(pomak([p(275), p(273), p(274), p(272)], 1)).toEqual(['274/2026>273/2026', '275/2026>274/2026']));
  test('poslane, prihvaćene i odbijene zadržavaju broj', () => expect(pomak([p(273), p(274, 'poslana'), p(275), p(276, 'prihvacena'), p(277, 'odbijena'), p(278)], 0)).toEqual(['275/2026>273/2026', '278/2026>275/2026']));
  test('brisanje poslane ponude ne mijenja brojeve', () => expect(pomak([p(273, 'poslana'), p(274)], 0)).toEqual([]));
  test('nacrt koji je već postao projekt zadržava broj', () => expect(pomak([p(273), p(274, 'nacrt', { projektId: 'p' })], 0)).toEqual([]));
  test('godina ostaje uz svoju ponudu', () => expect(pomak([p(273), { id: 'n', broj: '274/2027', status: 'nacrt' }], 0)).toEqual(['274/2027>273/2027']));
  test('brojevi ponuda izdanih prije aplikacije ne dodjeljuju se ponovno', () => expect(pomak([p(268), p(270), p(271), p(273)], 0)).toEqual([]));
  test('nakon brisanja probnih ponuda prva prava dobiva 272', () => expect(pomak([p(273), p(272), p(271)], 1)).toEqual(['273/2026>272/2026']));
  test('dvostruki broj se ne oslobađa', () => expect(pomak([p(273), { ...p(273), id: 'd' }, p(274)], 0)).toEqual([]));
});

test('podsjetnik za sigurnosnu kopiju javlja se nakon 7 dana', () => {
  const sada = Date.parse('2027-01-08T10:00:00Z'), k = (vrijeme) => kopijaKasni({ vrijeme }, sada);
  expect([k('2027-01-01T10:01:00Z'), k('2027-01-01T09:59:00Z'), kopijaKasni(null, sada), kopijaKasni(undefined, sada)]).toEqual([false, true, true, false]);
});
