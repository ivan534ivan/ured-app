export const eur = (n) => {
  const r = Math.round((n || 0) * 100) / 100;
  return r.toLocaleString('hr-HR', Number.isInteger(r) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
};
export const STATUS_IZRADE = ['Nije započeto', 'U izradi', 'Predano investitoru', 'Završeno'];
export const STATUS_RATE = { nije: 'Nije fakturirano', izdano: 'Račun izdan', placeno: 'Plaćeno' };
export const SLJEDECI = { nije: 'izdano', izdano: 'placeno', placeno: 'nije' };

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
const kljuc = (b) => { const [n, g] = String(b || '').split('/'); return (+g || 0) * 100000 + (parseInt(n) || 0); };
export const sortProjekti = (l) => l.sort((x, y) => kljuc(y.brojProjekta) - kljuc(x.brojProjekta) || kljuc(y.broj) - kljuc(x.broj));
export function sljedeciBrojProjekta(projekti, godina = new Date().getFullYear()) {
  const n = projekti.map((p) => String(p.brojProjekta || '').split('/')).filter(([, g]) => +g === godina).map(([n]) => parseInt(n) || 0);
  return (Math.max(0, ...n) + 1) + '/' + godina;
}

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
