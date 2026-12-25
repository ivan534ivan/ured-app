// Program prostorija i oblikovanje prema tablici ureda „Projektni zadatak - površine i oblikovanje”.
// v (vrsta površine) određuje koeficijent obračuna iz ponude ureda.
export const KOEF = { zatvoreno: 1, natkriveno: 0.5, otvoreno: 0.25, nadstresnica: 0.25, bazen: 1 };
export const VRSTA_NAZIV = { zatvoreno: 'zatvoreno', natkriveno: 'natkriveno', otvoreno: 'nenatkriveno', nadstresnica: 'nadstrešnica', bazen: 'bazen' };

// [id, naziv, od, do, zadano m², zadano kom, objašnjenje, vrsta]
const S = (id, naziv, od, najvise, m2, kom, opis, v = 'zatvoreno') => ({ id, naziv, od, do: najvise, m2, kom, opis, v });
export const PROGRAM = [
  ['Ulaz', [
    S('np', 'Natkriveni pristup', 0, 0, 4, 0, 'Zaklon od kiše pred ulaznim vratima.', 'natkriveno'),
    S('vj', 'Vjetrobran', 2, 3, 3, 1, 'Mali međuprostor koji zimi zadržava toplinu u kući.'),
    S('ul', 'Ulazni prostor s garderobom', 3, 5, 4, 1, 'Mjesto za kapute, cipele i dolazak s više ljudi odjednom.'),
    S('wc', 'WC za goste', 0, 4, 2, 1, 'Da gosti ne koriste obiteljsku kupaonicu.'),
    S('kpp', 'Kupaonica u prizemlju (umjesto WC-a)', 4, 6, 5, 0, 'Korisna ako je u prizemlju soba za starije ili goste.')
  ]],
  ['Dnevni trakt', [
    S('kh', 'Kuhinja', 6, 12, 10, 1, 'Veća ako se često kuha ili se želi otok.'),
    S('bl', 'Blagovaonica', 6, 12, 10, 1, 'Ovisi o broju ljudi za stolom u svakodnevici i za blagdane.'),
    S('db', 'Dnevni boravak', 20, 40, 30, 1, 'Najveći prostor kuće, obično okrenut vrtu ili pogledu.'),
    S('rs', 'Radna soba', 8, 12, 10, 1, 'Za rad od kuće, a po potrebi i kao gostinska soba.'),
    S('od', 'Ostalo (kutak za čitanje i sl.)', 0, 0, 6, 0, 'Sve što ne stane u gornje prostorije.')
  ]],
  ['Spavaći trakt', [
    S('rss', 'Roditeljska spavaća soba', 10, 15, 12, 1, 'Bez garderobe, koja se upisuje posebno.'),
    S('ds', 'Dječja soba', 10, 15, 13, 2, 'Krevet, radni stol i ormar u svakoj sobi.'),
    S('kp', 'Kupaonica', 4, 7, 5, 2, 'Česta podjela je roditeljska i obiteljska kupaonica.'),
    S('gd', 'Garderoba (walk-in ili ugradbeni ormari)', 4, 5, 4, 1, 'Posebna soba ili niša uz spavaću sobu.'),
    S('dod', 'Dodatna soba (gostinska, radna…)', 8, 15, 10, 0, 'Za goste, hobi ili promjene u obitelji.')
  ]],
  ['Gospodarski i ostali prostori', [
    S('ts', 'Tehnička soba', 5, 15, 12, 1, 'Dizalica topline, spremnik vode, perilica i sušilica.'),
    S('ga', 'Garaža (zatvorena)', 15, 35, 30, 1, 'Oko 15 do 18 m² po automobilu.'),
    S('iz', 'Izba (špajza)', 2, 4, 3, 1, 'Zalihe hrane uz kuhinju.'),
    S('pod', 'Podrum', 0, 0, 40, 0, 'Osjetno poskupljuje gradnju, ovisno o terenu i podzemnoj vodi.'),
    S('sp', 'Spremište', 0, 8, 4, 0, 'Bicikli, alat, vrtna oprema.'),
    S('gym', 'Teretana, sauna, playroom', 15, 25, 18, 0, 'Prostor za vježbanje, odmor ili igru.')
  ]],
  ['Vanjski prostor', [
    S('nt', 'Natkrivena terasa, lođa, veranda', 0, 0, 15, 0, 'Obračunava se s polovicom površine.', 'natkriveno'),
    S('ot', 'Otvorena terasa ili balkon', 0, 0, 15, 0, 'Obračunava se s četvrtinom površine.', 'otvoreno'),
    S('na', 'Nadstrešnica za automobil', 15, 35, 30, 0, 'Jeftinija zamjena za garažu. Obračunava se s četvrtinom površine.', 'nadstresnica'),
    S('bz', 'Vanjski bazen', 0, 0, 32, 0, 'Vodena površina, obračunava se u cijelosti.', 'bazen')
  ]]
];
export const SVE_SOBE = PROGRAM.flatMap(([g, l]) => l.map((s) => ({ ...s, grupa: g })));

const POVRSINE = ['beton', 'opločnici', 'šljunak'];
const STAZE = [...POVRSINE, 'keramičke pločice'];
// stavka: 'naziv' ili ['naziv', [moguće izvedbe]]
export const OBLIKOVANJE = [
  ['Vrsta gradnje', ['klasična gradnja (a.b. + opeka)', 'montažna kuća (drvo)', 'montažna kuća (čelik)', 'montažna kuća (čelik + sandwich paneli)', 'kombinirana gradnja']],
  ['Oblikovanje', ['moderno (suvremeno, stilski)', 'premoderno (svemirski)', 'tradicionalno (starinski način)', 'eklektično (pseudoistarsko, pseudoslavonsko…)']],
  ['Krov', ['kosi krov', 'ravni krov', 'kombinacija ravnog i kosog krova']],
  ['Katnost', ['prizemnica', 'visoka prizemnica (npr. teren u padu)', 'katnica', 'podrum']],
  ['Pročelja (završna obloga)', ['žbuka', 'kamen', 'drvo', 'metalne ili drvene obloge']],
  ['Otvori', ['ALU', 'PVC', 'drvo', 'kombinacija']],
  ['Zaštita od sunca', [['škure', ['zaokretne', 'harmonika']], ['grilje', ['zaokretne', 'harmonika']], ['rolete', ['ručne', 'na struju']]]],
  ['Parking', ['garaža', 'čvrsta nadstrešnica', 'lagana nadstrešnica (čelična konstrukcija)', 'pergola nad parkingom', 'otvoreni parking'], 'broj vozila…'],
  ['Sadržaji', ['balkon uz sobu', 'loggia uz sobu', 'ljetna kuhinja', 'natkrivena terasa', 'otvorena terasa', 'pergola', 'sunčalište', 'jacuzzi', 'playroom', 'teretana', 'sauna']],
  ['Bazen', ['vanjski bazen (skimmer)', 'vanjski bazen (infinity)', 'unutarnji bazen', 'strojarnica (podzemna)', 'strojarnica (nadzemna)'], 'oblik i dimenzije…'],
  ['Ograda', ['betonska', 'žičana', 'čelična', 'drvena', 'betonska (100 cm) + čelična', 'živica', 'kombinacija sa živicom']],
  ['Hortikultura', ['maslina', 'borovi', 'navodnjavanje']],
  ['Uređenje dvorišta', [['kolna staza', POVRSINE], ['natkriveni parking (završni sloj)', POVRSINE], ['otvoreni parking (završni sloj)', POVRSINE], ['pristupna staza do kuće', STAZE], ['staze oko kuće', STAZE], ['sunčalište (završni sloj)', ['beton', 'šljunak', 'keramičke pločice', 'decking']], ['ophod / zaštita oko kuće', ['oblutci', 'staza']]]],
  ['Grijanje, hlađenje i energija', [['grijanje', ['dizalica topline', 'multisplit']], 'podno grijanje (dizalica topline)', 'električno podno dogrijavanje (kupaonice)', ['solarni paneli', ['priprema', 'ugradnja']], 'hlađenje klimama', 'punjač za električna vozila'], 'broj klima, količina kW…']
].map(([naziv, stavke, savjet]) => ({ naziv, savjet: savjet || 'napomena…', stavke: stavke.map((s) => (Array.isArray(s) ? { naziv: s[0], izvedbe: s[1] } : { naziv: s })) }));

export const FAZE_OPIS = {
  A: 'Razgovaramo o željama, provjeravamo što prostorni plan dopušta i crtamo do dvije varijante kuće s radnim 3D prikazima. Odabrana varijanta služi za prikupljanje uvjeta (struja, voda, odvodnja).',
  B: 'Odabrano rješenje razrađujemo u projekt na temelju kojeg nadležni ured izdaje građevinsku dozvolu.',
  C: 'Projekti svih struka (arhitektura, statika, struja, voda, grijanje i hlađenje) potrebni za prijavu gradilišta.',
  D: 'Detaljni nacrti po kojima majstori grade. Zakon ga ne traži za svaku kuću, ali smanjuje improvizaciju na gradilištu.',
  E: 'Popis svih radova s količinama. S njim od izvođača tražite usporedive ponude.'
};

export const NAMJENE = { obiteljska: ['Obiteljska kuća', 'obiteljske kuće (stambene namjene)'], odmor: ['Kuća za odmor', 'kuće za odmor'], dvojna: ['Zgrada do dva stana', 'stambene zgrade s najviše dva stana'] };
// Paketi su brzi odabir faza ponude
export const PAKETI = [
  ['Do dozvole', ['A', 'B'], 'Rješenje kuće i projekt za građevinsku dozvolu. Glavni projekt ugovara se poslije.'],
  ['Osnovni', ['A', 'B', 'C'], 'Sve što zakon traži do prijave gradilišta.'],
  ['Prošireni', ['A', 'B', 'C', 'E'], 'Osnovni paket i troškovnici za usporedbu izvođača.'],
  ['Cjeloviti', ['A', 'B', 'C', 'D', 'E'], 'I detaljni nacrti po kojima se gradi.']
];
// Cijena gradnje €/m²: raspon 1400-1600 iz tablice ureda (2024.)
export const KVALITETA = [['Niža', 1400, 'jednostavnija izvedba'], ['Srednja', 1500, 'vrijednost iz tablice ureda'], ['Viša', 1600, 'bolji materijali i oprema']];
// Okolnosti koje mogu povećati cijenu projekta; postotke određuje ured
export const DODACI = { rekonstrukcija: 'Rekonstrukcija postojeće kuće', zasticeno: 'Zaštićeno područje', hitno: 'Hitan rok' };
export const PAR = { komunikacije: 20, zidovi: 15, cijenaM2: 1500, korekcija: 0, rekonstrukcija: 0, zasticeno: 0, hitno: 0 };
export const PAUSAL_DO = 200;    // m², iz teksta ponude: do 200 m² paušal, iznad toga €/m²
export const RASPON = [0.9, 1.15]; // raspon okvirne cijene

const n = (x) => +String(x ?? '').replace(',', '.') || 0;
export const novaAnaliza = () => ({
  namjena: 'obiteljska', zahvat: 'nova', zasticeno: 'ne', hitno: 'ne', rok: '',
  datum: new Date().toISOString().slice(0, 10), naziv: '', investitorId: '', ime: '', mob: '', mail: '',
  lokacija: '', cestice: '', ko: '', parcela: '', ukucana: '', budzet: '', pocetak: '', zelje: '',
  sobe: Object.fromEntries(SVE_SOBE.map((s) => [s.id, { kom: s.kom, m2: s.m2, nap: '' }])), dodatne: [],
  oblik: {}, oblikNap: {}, faze: ['A', 'B', 'C', 'D', 'E'], par: { ...PAR }, ponudaId: ''
});

export const sobeAnalize = (a) => [
  ...SVE_SOBE.map((s) => ({ ...s, ...(a.sobe?.[s.id] || { kom: 0, m2: s.m2 }) })),
  ...(a.dodatne || []).map((s) => ({ ...s, grupa: 'Dodatno', v: s.v || 'zatvoreno' }))
];

// Površine: neto → + komunikacije → + zidovi → bruto; vanjski dijelovi s koeficijentima iz ponude
export function obracun(sobe, par = PAR) {
  const z = { zatvoreno: 0, natkriveno: 0, otvoreno: 0, nadstresnica: 0, bazen: 0 };
  sobe.forEach((s) => { z[s.v] += n(s.kom) * n(s.m2); });
  const neto = z.zatvoreno;
  const kom = neto * n(par.komunikacije) / 100;
  const zid = (neto + kom) * n(par.zidovi) / 100;
  const bruto = neto + kom + zid;
  const vanjsko = z.natkriveno * KOEF.natkriveno + z.otvoreno * KOEF.otvoreno + z.nadstresnica * KOEF.nadstresnica;
  return { ...z, neto, kom, zid, bruto, vanjsko, gradjevina: bruto + vanjsko, obracunska: bruto + vanjsko + z.bazen * KOEF.bazen };
}

// Starije analize dopunjuju se zadanim vrijednostima novih polja
export const dopuni = (a) => ({ ...novaAnaliza(), ...a, par: { ...PAR, ...a.par } });
export const aktivniDodaci = (a) => Object.keys(DODACI).filter((k) => (k === 'rekonstrukcija' ? a.zahvat === k : a[k] === 'da'));
export const postotakCijene = (a) => n(a.par.korekcija) + aktivniDodaci(a).reduce((s, k) => s + n(a.par[k]), 0);
export const faktorCijene = (obracunska, postotak = 0) => Math.max(1, obracunska / PAUSAL_DO) * (1 + postotak / 100);
// Stavke ponude skalirane po površini; naknade za podnošenje zahtjeva ostaju iste
export const skalirajStavku = (opis, iznos, f) => (/^podnošenje/.test(opis) ? iznos : Math.round((iznos * f) / 10) * 10);

export const odabrano = (a) => OBLIKOVANJE.map((g) => {
  const st = (g.stavke || []).map((s) => ({ ...s, ...(a.oblik?.[g.naziv + '|' + s.naziv] || {}) }));
  const tekst = (s) => s.naziv + (s.izv ? ' (' + s.izv + ')' : '');
  return { grupa: g.naziv, da: st.filter((s) => s.o === 'da').map(tekst), ne: st.filter((s) => s.o === 'ne').map(tekst), nap: a.oblikNap?.[g.naziv] || '' };
}).filter((g) => g.da.length || g.ne.length || g.nap);

// Nepodudarnosti programa i oblikovanja koje treba razjasniti s investitorom
export function upozorenja(a) {
  const da = (g, s) => a.oblik?.[g + '|' + s]?.o === 'da';
  const m2 = (id) => n(a.sobe?.[id]?.kom) * n(a.sobe?.[id]?.m2);
  const o = obracun(sobeAnalize(a), a.par);
  const l = [];
  if (m2('wc') && m2('kpp')) l.push('Upisani su i WC za goste i kupaonica u prizemlju. Obično se bira jedno.');
  if (da('Parking', 'garaža') && !m2('ga')) l.push('Investitor želi garažu, a u programu nema njezine površine.');
  if ((da('Bazen', 'vanjski bazen (skimmer)') || da('Bazen', 'vanjski bazen (infinity)')) && !m2('bz')) l.push('Odabran je vanjski bazen, ali mu nije upisana površina.');
  if (da('Katnost', 'podrum') && !m2('pod')) l.push('Odabran je podrum, ali mu nije upisana površina.');
  if (da('Sadržaji', 'natkrivena terasa') && !m2('nt')) l.push('Odabrana je natkrivena terasa, ali joj nije upisana površina.');
  if (['maslina', 'borovi', 'navodnjavanje'].some((s) => da('Hortikultura', s))) l.push('Projekt hortikulture nije uključen u standardnu ponudu.');
  if (da('Grijanje, hlađenje i energija', 'solarni paneli')) l.push('Projekt solarnih panela nije uključen u standardnu ponudu.');
  aktivniDodaci(a).filter((k) => !n(a.par[k])).forEach((k) => l.push(DODACI[k] + ': povećanje cijene još nije određeno (0 %).'));
  if (a.zasticeno === 'nepoznato') l.push('Provjeriti je li čestica u zaštićenom području.');
  const inv = o.bruto * n(a.par?.cijenaM2);
  if (n(a.budzet) && inv > n(a.budzet)) l.push('Procjena gradnje prelazi budžet investitora za oko ' + (Math.round((inv - n(a.budzet)) / 1000) * 1000).toLocaleString('hr-HR') + ' €.');
  return l;
}

// Zapis koji se sprema u ponudu, a prihvaćanjem prelazi u projekt
export function projektniZadatak(a, id) {
  const sobe = sobeAnalize(a).filter((s) => n(s.kom) && n(s.m2)).map((s) => ({ id: s.id, naziv: s.naziv, grupa: s.grupa, v: s.v, kom: n(s.kom), m2: n(s.m2), nap: s.nap || '' }));
  const osnovno = [NAMJENE[a.namjena]?.[0], a.zahvat === 'rekonstrukcija' ? 'rekonstrukcija' : 'nova gradnja', a.zasticeno === 'da' && 'zaštićeno područje', a.parcela && 'parcela ' + a.parcela + ' m²', a.rok && 'dokumentacija: ' + a.rok].filter(Boolean).join(', ');
  return { osnovno, analizaId: id, datum: new Date().toISOString().slice(0, 10), par: { ...a.par }, sobe, oblikovanje: odabrano(a), zelje: a.zelje || '', ukucana: a.ukucana || '', budzet: a.budzet || '' };
}
