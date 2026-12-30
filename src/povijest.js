// Što se promijenilo u novcu: uspoređuje stari i novi zapis i vraća popis { opis, staro, novo }.
import { eur, STATUS_RATE } from './calc.js';

const tekst = (x) => (x === undefined || x === null || x === '' ? '—' : String(x));
const poId = (l) => new Map((l || []).map((x) => [x.id, x]));
const obrok = (o) => eur(o.iznos) + ' · ' + (STATUS_RATE[o.status] || o.status) + (o.racun ? ' · račun ' + o.racun : '');
const STATUS_PONUDE = { nacrt: 'Nacrt', poslana: 'Poslana', prihvacena: 'Prihvaćena', odbijena: 'Odbijena' };

function dodaj(out, opis, a, b, prikaz = tekst) {
  if (tekst(a) !== tekst(b)) out.push({ opis, staro: tekst(prikaz(a)), novo: tekst(prikaz(b)) });
}
const novac = (x) => (x === undefined || x === null || x === '' ? '—' : eur(+x));

const stanjeP = (p) => (p.pripojenU ? 'pripojen drugom projektu' : p.obrisano ? 'obrisan' : 'aktivan');
function projekt(a, b, out) {
  const svi = (p) => new Map((p?.faze || []).flatMap((f) => (f.obroci || []).map((o) => [f.id + '/' + o.id, { f, o }])));
  if (a && b) {
    dodaj(out, 'Projekt', stanjeP(a), stanjeP(b));
    dodaj(out, 'Ured nositelj', a.nositelj, b.nositelj);
    dodaj(out, 'Broj projekta', a.brojProjekta, b.brojProjekta);
  } else out.push({ opis: 'Projekt', staro: a ? 'postojao' : '—', novo: a ? 'trajno obrisan' : 'napravljen' });
  const sa = svi(a), sb = svi(b);
  for (const [k, { f, o }] of sa) {
    const ime = f.oznaka + ' · ' + o.opis, n = sb.get(k)?.o;
    if (!n) { out.push({ opis: ime, staro: obrok(o), novo: 'uklonjeno' }); continue; }
    dodaj(out, ime + ': iznos', o.iznos, n.iznos, novac);
    dodaj(out, ime + ': status', o.status, n.status, (s) => STATUS_RATE[s] || s);
    dodaj(out, ime + ': broj računa', o.racun, n.racun);
  }
  for (const [k, { f, o }] of sb) if (!sa.has(k)) out.push({ opis: f.oznaka + ' · ' + o.opis, staro: '—', novo: obrok(o) });
  const fa = poId(a?.faze), fb = poId(b?.faze);
  for (const [id, f] of fb) {
    const s = fa.get(id);
    if (!s) continue;
    if (f.nositelj !== s.nositelj) dodaj(out, f.oznaka + ': fakturira', s.nositelj || a.nositelj, f.nositelj || b.nositelj);
    if (f.mjesecno && s.mjesecno) dodaj(out, f.oznaka + ': mjesečni iznos', s.mjesecno.cijena, f.mjesecno.cijena, novac);
    const sur = (x) => (x.suradnici || []).map((y) => y.struka + ' ' + eur(+y.iznos || 0)).join(', ');
    dodaj(out, f.oznaka + ': suradnici', sur(s), sur(f));
  }
}

function ponuda(a, b, out) {
  if (!a || !b) out.push({ opis: 'Ponuda', staro: a ? 'postojala' : '—', novo: a ? 'obrisana' : 'napravljena' });
  if (!b) return;
  if (!a) { dodaj(out, 'Broj ponude', '', b.broj); return; }
  dodaj(out, 'Broj ponude', a.broj, b.broj);
  dodaj(out, 'Status', a.status, b.status, (s) => STATUS_PONUDE[s] || s);
  dodaj(out, 'Ured koji izdaje', a.ured, b.ured);
  const sa = poId(a.stavke), sb = poId(b.stavke), ime = (s) => (s.faza ? s.faza + ' · ' : '') + (s.opis || 'stavka');
  for (const [id, s] of sa) if (!sb.has(id)) { if (+s.iznos) out.push({ opis: ime(s), staro: novac(s.iznos), novo: 'uklonjeno' }); } else if ((+s.iznos || 0) !== (+sb.get(id).iznos || 0)) dodaj(out, ime(s), s.iznos, sb.get(id).iznos, novac);
  for (const [id, s] of sb) if (!sa.has(id) && +s.iznos) out.push({ opis: ime(s), staro: '—', novo: novac(s.iznos) });
  if (a.nadzor || b.nadzor) for (const [k, l] of [['cijena', 'Mjesečni iznos'], ['mjeseci', 'Broj mjeseci'], ['prijava', 'Prijava gradilišta'], ['izvjesce', 'Završno izvješće nadzornog'], ['izvjesceGl', 'Završno izvješće glavnog nadzornog']]) dodaj(out, l, a.nadzor?.[k], b.nadzor?.[k], k === 'mjeseci' ? tekst : novac);
  const din = (p) => Object.entries(p.dinamika || {}).filter(([o]) => o === 'INT' || (p.faze || []).includes(o)).sort(([x], [y]) => x.localeCompare(y)).map(([o, l]) => o + ' ' + l.map((r) => r.p).join('/')).join(', ');
  dodaj(out, 'Dinamika plaćanja (%)', din(a), din(b));
}

function suradnik(a, b, out) {
  if (!a || !b) return void out.push({ opis: 'Suradnik', staro: a ? 'postojao' : '—', novo: a ? 'obrisan' : 'dodan' });
  const c = (x) => [x.od, x.pausal != null && x.pausal !== '' && 'paušal ' + eur(+x.pausal), x.m2 != null && x.m2 !== '' && eur(+x.m2) + '/m²', x.troskovnik != null && x.troskovnik !== '' && 'troškovnik ' + eur(+x.troskovnik)].filter(Boolean).join(' · ');
  const sa = poId(a.cijene), sb = poId(b.cijene);
  for (const [id, x] of sa) dodaj(out, 'Cijena', c(x), sb.has(id) ? c(sb.get(id)) : 'uklonjeno');
  for (const [id, x] of sb) if (!sa.has(id)) out.push({ opis: 'Cijena', staro: '—', novo: c(x) });
}

const PRAVILA = { projekti: projekt, ponude: ponuda, suradnici: suradnik };
export function usporedi(kolekcija, staro, novo) {
  const out = [];
  PRAVILA[kolekcija]?.(staro, novo, out);
  return out;
}

// Pripojena faza zadržava ključ izvornog projekta, pa pripajanje i podjela nisu razlika.
// Kontrolno stanje: svi obroci sa svojim iznosima, statusima i brojevima računa u jednom trenutku
export const stanjeObroka = (projekti) => Object.fromEntries(projekti.filter((p) => !p.pripojenU).flatMap((p) => (p.faze || []).flatMap((f) => (f.obroci || []).map((o) => [(f.izvorniId || f.izProjekta || p.id) + '/' + f.id + '/' + o.id, {
  p: p.naziv + (p.obrisano ? ' (obrisan)' : ''), o: f.oznaka + ' · ' + o.opis, u: f.nositelj || p.nositelj, i: +o.iznos || 0, s: o.status, r: o.racun || ''
}]))));
export function usporediStanja(staro, novo) {
  const out = [], opis = (x) => eur(x.i) + ' · ' + STATUS_RATE[x.s] + (x.r ? ' · račun ' + x.r : '') + ' · ' + x.u;
  for (const [k, x] of Object.entries(staro)) {
    const y = novo[k];
    if (!y) out.push({ p: x.p, opis: x.o, staro: opis(x), novo: 'nema u aplikaciji', fakturirano: x.s !== 'nije' });
    else if (opis(x) !== opis(y)) out.push({ p: y.p, opis: y.o, staro: opis(x), novo: opis(y), fakturirano: x.s !== 'nije' });
    else if (!x.p.endsWith('(obrisan)') && y.p.endsWith('(obrisan)')) out.push({ p: y.p, opis: y.o, staro: opis(x), novo: 'projekt obrisan', fakturirano: x.s !== 'nije' });
  }
  for (const [k, y] of Object.entries(novo)) if (!staro[k]) out.push({ p: y.p, opis: y.o, staro: '—', novo: opis(y), fakturirano: false });
  return out;
}
