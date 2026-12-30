export const eur = (n) => {
  const r = Math.round((n || 0) * 100) / 100;
  return r.toLocaleString('hr-HR', Number.isInteger(r) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
};
export const STATUS_IZRADE = ['Nije započeto', 'U izradi', 'Predano investitoru', 'Završeno'];
export const STATUS_RATE = { nije: 'Nije fakturirano', izdano: 'Račun izdan', placeno: 'Plaćeno' };

export function zbroj(p) {
  let u = 0, f = 0, n = 0, su = 0, sn = 0;
  (p.faze || []).forEach((fa) => {
    const sur = (fa.suradnici || []).reduce((a, x) => a + (+x.iznos || 0), 0);
    const k = fa.iznos ? sur / fa.iznos : 0;
    (fa.obroci || []).forEach((o) => {
      u += o.iznos; su += o.iznos * k;
      if (o.status !== 'nije') f += o.iznos;
      if (o.status === 'placeno') { n += o.iznos; sn += o.iznos * k; }
    });
  });
  return { ugovoreno: u, fakturirano: f, naplaceno: n, suradnici: su, naplSur: sn, preostalo: u - n };
}
export const surFaze = (fa) => (fa.suradnici || []).reduce((a, x) => a + (+x.iznos || 0), 0);
export const fakturiranoFaze = (fa) => (fa.obroci || []).filter((o) => o.status !== 'nije').reduce((a, o) => a + o.iznos, 0);
export const uid = () => Math.random().toString(36).slice(2, 10);

// Zadana dinamika plaćanja iz ponuda ureda
export const DINAMIKA = {
  A: [['Predujam', 75], ['Po završetku', 25]],
  B: [['Po začetku izrade', 50], ['Po predaji investitoru', 30], ['Po ishođenju GD', 20]],
  C: [['Po začetku izrade', 60], ['Po predaji investitoru', 40]],
  D: [['Predujam', 60], ['Po završetku', 40]],
  E: [['Predujam', 60], ['Po završetku', 40]]
};
export const FAZE = {
  A: ['Idejno rješenje + elaborat', '2.1–2.2'], B: ['Idejni projekt za GD', '2.4'], C: ['Glavni projekt', '2.6'], D: ['Izvedbeni projekt', '2.8'], E: ['Troškovnici', '2.9']
};
export function obrociIzDinamike(oznaka, iznos) {
  const d = DINAMIKA[oznaka] || [['Predujam', 50], ['Po završetku', 50]];
  const out = d.map(([l, ps], j) => ({ id: uid(), opis: (j + 1) + '. obrok · ' + l + ' (' + ps + ' %)', iznos: Math.round(iznos * ps) / 100, status: 'nije', racun: '' }));
  const tot = out.reduce((a, o) => a + o.iznos, 0);
  out[out.length - 1].iznos = Math.round((out[out.length - 1].iznos + iznos - tot) * 100) / 100;
  return out;
}

// Broj projekta (vlastita numeracija ureda); broj ponude ostaje u polju "broj"
export const brojP = (p) => p.brojProjekta || '';
export const oznakaP = (p) => (p.brojProjekta ? p.brojProjekta : 'bez broja');
// Oblik: prefiks ureda, redni broj i godina, npr. a534-118/2026 ili bl-37/2026 (stariji zapisi mogu biti bez prefiksa ili s dvije znamenke godine)
const dijelovi = (b) => { const m = String(b || '').trim().match(/^(?:([a-z]+\d*)-)?(\d+)\s*\/\s*(\d{4}|\d{2})$/i); return m ? { prefiks: (m[1] || '').toLowerCase(), n: +m[2], god: m[3] } : null; };
const kljuc = (b) => { const d = dijelovi(b); return d ? (+d.god + (d.god.length === 2 ? 2000 : 0)) * 100000 + d.n : 0; };
export const sortProjekti = (l) => l.sort((x, y) => kljuc(y.brojProjekta) - kljuc(x.brojProjekta) || kljuc(y.broj) - kljuc(x.broj));
// Svaki ured ima svoj niz koji teče od osnutka tvrtke i ne kreće od 1 u novoj godini
export const PREFIKS = { Aksilap534: 'a534', 'Studio Bokalab': 'bl' };
// Bokalabov niz kreće nakon 2021.; TC Jarun (bl-47/2021) preuzet je od Aksilapa sa starim brojem i ne pomiče ga
const izvanNiza = (d) => d.prefiks === 'bl' && d.god.length === 4 && +d.god < 2022;
// Zadnji redni brojevi iz mapa na disku (30. 12. 2026.); dio tih projekata nije unesen u aplikaciju
const ZADNJA_MAPA = { a534: 119, bl: 39 };
export function sljedeciBrojProjekta(projekti, ured, godina = new Date().getFullYear()) {
  const pf = PREFIKS[ured], niz = projekti.map((p) => dijelovi(p.brojProjekta)).filter((d) => d && d.prefiks === pf && !izvanNiza(d)).sort((a, b) => b.n - a.n);
  return pf + '-' + (Math.max(niz[0]?.n || 0, ZADNJA_MAPA[pf] || 0) + 1) + '/' + godina;
}
const sazmi = (b) => { const d = dijelovi(b); return d ? d.prefiks + '-' + d.n + (izvanNiza(d) ? '/' + d.god : '') : String(b || '').trim().toLowerCase(); };
// Projekt koji već ima isti redni broj u istom uredu, bez obzira na godinu
export const zauzetBroj = (projekti, broj, osimId) => (broj ? projekti.find((p) => p.id !== osimId && p.brojProjekta && sazmi(p.brojProjekta) === sazmi(broj)) : undefined);

// Mjesečne stavke (stručni nadzor); mjesec je oblika GGGG-MM
const MJESECI = ['siječanj', 'veljača', 'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac'];
export const mjesecTekst = (m) => MJESECI[+m.slice(5) - 1] + ' ' + m.slice(0, 4) + '.';
export const pomakniMjesec = (m, n) => { const x = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n; return Math.floor(x / 12) + '-' + String((x % 12) + 1).padStart(2, '0'); };
export const ovajMjesec = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
// Dio projekta koji fakturira zadani ured: nadzor može voditi drugi ured od ostatka projekta
export const uredFaze = (p, f) => f.nositelj || p.nositelj;
export const dioUreda = (p, ured) => ({ ...p, faze: p.faze.filter((f) => uredFaze(p, f) === ured) });
export const uUredu = (p, ured) => p.nositelj === ured || p.faze.some((f) => uredFaze(p, f) === ured);
export const iznos = (n) => (+n || 0).toLocaleString('hr-HR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Id nove ponude; ako je broj ranije ručno mijenjan, isti id ne smije pregaziti postojeću ponudu
export const idPonude = (ponude, broj) => { const id = 'po-' + broj.replace('/', '-'); return (ponude || []).some((x) => x.id === id) ? id + '-' + uid() : id; };
