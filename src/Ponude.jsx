import { useEffect, useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { spremi, spremiZajedno } from './firebase.js';
import { Povijest } from './Zastita.jsx';
import { uid, FAZE, sljedeciBrojProjekta, iznos, idPonude } from './calc.js';
import { DODATNO, ukupnoDodatno, uProjektu, izProjekta, fazeDodatne, prihvatiDodatnu, ponistiDodatnu, CijeneDodatne, TekstDodatne, lokacijaIzPonude, dopuniProjekt, opcijaProjekta } from './Dodatno.jsx';
import { preuzmiPdf } from './pdf.js';

// ---------- podaci ureda (zaglavlje i podnožje ponude) ----------
const TEL = ['marko@aksilap534.hr', '+385 95 822 7150', 'ivan@aksilap534.hr', '+385 95 814 7475'];
export const URED_PODACI = {
  'Studio Bokalab': {
    naziv: 'Studio Bokalab j.d.o.o.', adresa: ['Dobri dol 54', '10 123 Zagreb, Hrvatska'], pdv: false,
    ovlastenje: 'Studio Bokalab j.d.o.o. je ovlaštena pravna osoba za obavljanje stručnih poslova projektiranja, izrade projektne dokumentacije, građenja i nadzora nad građenjem. Direktori tvrtke Marko Paliska, mag.ing.arh. i Ivan Petričec, dipl.ing.arh. ujedno su i ovlašteni inženjeri arhitekture.',
    izdaje: 'Ponudu izrađuje i izdaje ured studio bokalab j.d.o.o. (nije u sustavu PDV-a)',
    footer: ['OIB 40471640193 studio bokalab j.d.o.o. registriran je za projektiranje, savjetovanje, nadzor i usluge upisan u', 'MB 05666503 registar trgovačkog suda u Zagrebu, Privredna banka IBAN HR78 23400091111204829']
  },
  Aksilap534: {
    naziv: 'aksilap534', adresa: ['Moslavačka ulica 1', '10310 Ivanić-Grad, Hrvatska'], pdv: true,
    ovlastenje: 'aksilap 534 d.o.o. je ovlaštena pravna osoba za obavljanje stručnih poslova projektiranja, izrade projektne dokumentacije, građenja i nadzora nad građenjem. Direktori tvrtke Marko Paliska, mag.ing.arh. i Ivan Petričec, dipl.ing.arh. ujedno su i ovlašteni inženjeri arhitekture.',
    izdaje: 'Ponudu izrađuje i izdaje ured aksilap534 d.o.o. (u sustavu PDV-a)',
    footer: ['OIB 49605791899 aksilap 534.d.o.o. registriran je za projektiranje, savjetovanje, nadzor i usluge upisan u registar', 'MB 4420721 trgovačkog suda u Zagrebu, članovi uprave Marko Paliska i Ivan Petričec, MBS: 080981478, Privredna banka IBAN HR54 23400091110738012']
  }
};

// ---------- standardni tekst po fazama (prema ponudi 266/2026) ----------
const KRATKO = { A: 'idejno rješenje, opis i grafički prikaz građevine - elaborat za ishođenje uvjeta', B: 'idejni projekt za ishođenje građevinske dozvole', C: 'glavni projekt za prijavu gradilišta', D: 'izvedbeni projekt', E: 'dodatna dokumentacija' };
const OPIS = {
  A: ['idejno rješenje za oblikovanje građevine u maksimalno dvije varijante u mjerilu 1:100 koje uključuju analizu lokacije (optimalni uvjeti prostorne dispozicije prostorija unutar građevine, zelenilo, osunčanje, vjetar...) iščitavanje prostorno-planske dokumentacije, i 3D radne vizualizacije. Uvjet za izradu jest geodetska podloga čestice s visinskim kotama u dwg i txt formatu.',
    'Opis i grafički prikaz građevine u svojstvu elaborata na temelju odabranog idejnog rješenja koji prikazuje smještaj građevine/a na terenu, tlocrte, presjeke i pročelja građevine u svrhu ishođenja posebnih uvjeta i uvjeta priključenja (HEP, HAKOM, Vodovod, Odvodnja, Hrvatske vode...)'],
  B: ['idejni projekt za ishođenje građevinske dozvole u mjerilu 1:100', '- nova zakonska obveza koja prikazuje arhitektonski projekt uz osnovne parametre svih projekata suradnika (projekt statike, strojarski projekt, elektro projekt) u jednoj mapi na osnovu kojih se ishođuje građevinska dozvola, a projekti se razrađuju dalje kroz glavni projekt'],
  C: ['glavni projekt u mjerilu 1:100 sa slijedećim knjigama', '• arhitektonski projekt', '• građevinski projekt - projekt mehaničke otpornosti i stabilnosti', '• projekt elektroinstalacija', '• projekt vodoopskrbe i odvodnje', '• strojarski projekt - projekt grijanja, hlađenja i ventilacije, projekt plinske instalacije', '• arhitektonski projekt - program racionalne uporabe energije i fizike zgrade'],
  D: ['izvedbeni projekt (nije obvezan prema ZOG-u, ali se preporuča)', '• arhitektonski projekt - nacrti za izvedbu u mjerilu 1:50, detalji, plan oplate, sheme stolarije i bravarije, plan podova, plan stropova', '• projekt konstrukcije i armature'],
  E: ['troškovnik', '• troškovnici svih projekata']
};
const ISPORUKA = {
  A: ['Idejno rješenje za oblikovanje građevine', 'Opis i grafički prikaz građevine – (glavni projektant) u svojstvu podnositelja zahtjeva obavlja proceduru ishođenja posebnih uvjeta putem sustava e-dozvole.'],
  B: ['Idejni projekt za ishođenje građevinske dozvole - predaje se investitoru na hrvatskom jeziku u papirnatom obliku u 1 primjerku te u digitalnom obliku u pdf formatu.'],
  C: ['Glavni projekt za prijavu gradilišta - predaje se investitoru na hrvatskom jeziku u papirnatom obliku u 2 primjerka te u digitalnom obliku u pdf formatu.'],
  D: ['Izvedbeni projekt - predaje se investitoru na hrvatskom jeziku u papirnatom obliku u 2 primjerka'],
  E: ['Troškovnik svih struka – predaje se investitoru u digitalnom obliku']
};
const ROK = {
  A: ['Rok izrade idejnih rješenja iznosi 20 radnih dana od dana prihvaćanja ponude odnosno od međusobno dogovorenog dana između investitora i izrađivača. Početku izrade idejnog rješenja prethodi izrada geodetske snimke terena.', 'Po prihvaćanju idejnog rješenja, izrađuje se Idejni elaborat u roku od 10 dana za prikupljanje posebnih uvjeta od strane javnopravnih tijela (uvjeti prema Zakonu pristižu u roku od 30 dana), koje glavni projektant putem e-dozvole podnosi lokalnom tijelu.'],
  B: ['Rok za izradu idejnog projekta građevine iznosi 30 radnih dana od dana ishođenja posebnih uvjeta'],
  C: ['Rok za izradu glavnog projekta iznosi 30 radnih dana od ishođenja građevinske dozvole'],
  D: ['Rok za izradu izvedbenog projekta iznosi 30 radnih dana od završetka glavnog projekta'],
  E: []
};
const NASLOV = { A: 'idejno rješenje', B: 'idejni projekt', C: 'glavni projekt', D: 'izvedbeni projekt', E: 'troškovnik' };
const NAZIV_SAZETAK = { A: 'idejno rješenje + elaborat (za PUUP)', B: 'idejni projekt za građevinsku doz.', C: 'glavni projekt za prijavu grad.', D: 'izvedbeni projekt', E: 'troškovnici' };
const DINAMIKA_OPIS = {
  A: [['predujam', 75], ['po završetku', 25]],
  B: [['po začetku izrade idejnog projekta', 30], ['po predaji idejnog projekta investitoru', 55], ['po ishođenju građevinske dozvole', 15]],
  C: [['po začetku izrade glavnog projekta', 60], ['po predaji glavnog projekta investitoru', 40]],
  D: [['predujam', 60], ['po završetku', 40]],
  E: [['predujam', 60], ['po završetku', 40]]
};
// Raščlanjene stavke (iznosi iz ponude 266/2026 za 200 m²; mijenjaju se u obrascu)
export const STAVKE = {
  A: [['idejno rješenje', 1850, ''], ['OGP (za uvjete)', 300, ''], ['podnošenje zahtjeva', 0, '']],
  B: [['ID.PR. / arhitektonski projekt', 2300, ''], ['ID.PR. / građevinski projekt / statika', 150, 'Statika'], ['ID.PR. / projekt elektroinstalacija', 100, 'Elektro'], ['ID.PR. / projekt ViO', 100, 'ViK'], ['ID.PR. / projekt stroj. instalacija / GiH+V+PG', 100, 'Strojarstvo'], ['podnošenje zahtjeva za GD', 100, '']],
  C: [['GL.PR. / arhitektonski projekt', 800, ''], ['GL.PR. / projekt rac. up. energije i fizike zgrade', 400, ''], ['GL.PR. / građevinski projekt / statika', 850, 'Statika'], ['GL.PR. / projekt elektroinstalacija', 500, 'Elektro'], ['GL.PR. / projekt ViO', 500, 'ViK'], ['GL.PR. / projekt stroj. instalacija / GiH+V+PG', 600, 'Strojarstvo'], ['podnošenje zahtjeva za prijavu gradilišta', 100, '']],
  D: [['IZV.PR. / arhitektonski projekt', 1400, ''], ['IZV.PR. / projekt konstrukcije i armature', 1400, 'Statika']],
  E: [['troškovnici arhitektura', 700, ''], ['troškovnici stroj + elektro + vio', 300, '']]
};
export const NIJE_OBUHVACENO = ['geomehanički elaborat', 'geodetski postupci (geod. podaci za projekt, iskolčenje, upis zgrade...)', 'projekt interijera', 'projekt hortikulture', 'stručni nadzor građenja / projektni nadzor', 'elaborat zaštite od požara', 'kontrolno izvješće (revizija) glavnog i izvedbenog projekta', 'elaborat etažiranja', 'energetski certifikat', 'profesionalne realistične 3D vizualizacije', 'projekt zaštite građevinske jame', 'projektiranje smart home (KNX) instalacije', 'projekt sustava alternativnih izvora energije (solarni paneli...), ovisno o kW'];

const MJESECI = ['siječnja', 'veljače', 'ožujka', 'travnja', 'svibnja', 'lipnja', 'srpnja', 'kolovoza', 'rujna', 'listopada', 'studenog', 'prosinca'];
const datumTekst = (d) => { if (!d) return ''; const [y, m, dd] = d.split('-'); return +dd + '. ' + MJESECI[+m - 1] + ' ' + y + '. godine'; };
const iznos0 = (n) => (+n || 0).toLocaleString('hr-HR');
const nabroji = (l) => (l.length <= 1 ? l.join('') : l.slice(0, -1).join(', ') + ' i ' + l[l.length - 1]);
const danas = () => new Date().toISOString().slice(0, 10);
const bez = ({ id, ...r }) => r;
export const STATUS_PONUDE = { nacrt: 'Nacrt', poslana: 'Poslana', prihvacena: 'Prihvaćena', odbijena: 'Odbijena' };

export const zbrojFaze = (po, o) => (po.stavke || []).filter((s) => s.faza === o).reduce((a, s) => a + (+s.iznos || 0), 0);
export const ukupnoPonude = (po) => (po.vrsta ? ukupnoDodatno(po) : (po.faze || []).reduce((a, o) => a + zbrojFaze(po, o), 0));

// Ponude do ovog broja izdane su prije aplikacije (mapa ponuda), pa se njihovi brojevi ne dodjeljuju ponovno
// (jedan niz za oba ureda, koji se nastavlja i u novoj godini; prva prava ponuda iz aplikacije je 272/2026)
const ZADNJI_IZVAN = 271;
export function novaPonuda(ponude, ured) {
  const god = new Date().getFullYear();
  const brojevi = ponude.map((p) => parseInt(p.broj)).filter((n) => n > 0);
  const n = Math.max(ZADNJI_IZVAN, ...brojevi) + 1;
  const faze = ['A', 'B', 'C', 'D', 'E'];
  return {
    broj: n + '/' + god, datum: danas(), ured, status: 'nacrt', investitorId: '',
    narucitelj: '', adresa: '', mob: '', mail: '',
    gradjevina: 'obiteljske kuće (stambene namjene)', cestice: '', ko: '', lokacija: '', povrsina: 200, bazeni: [], prikaziM2: true, opcijaD: false,
    faze, stavke: faze.flatMap((o) => STAVKE[o].map(([opis, iz, struka]) => ({ id: uid(), faza: o, opis, iznos: iz, struka }))),
    dinamika: Object.fromEntries(faze.map((o) => [o, DINAMIKA_OPIS[o].map(([t, p]) => ({ t, p }))])),
    rokValjanosti: 30, napomena: '', projektId: ''
  };
}

// Ponuda za nadzor ili interijer, po želji odmah vezana uz projekt
export function novaDodatna(ponude, vrsta, ured, projekt, investitori = []) {
  return { ...novaPonuda(ponude, ured), vrsta, faze: [], stavke: [], dinamika: {}, prikaziM2: false, povrsina: '', ...(projekt ? izProjekta(projekt, investitori, ponude) : {}), ...(vrsta === 'interijer' ? { povrsina: '' } : {}), ...DODATNO[vrsta].novo() };
}

// Faze i obroci projekta koji nastaje iz prihvaćene ponude
export function fazeIzPonude(d, pid) {
  return d.vrsta ? fazeDodatne(d, pid) : d.faze.map((o) => {
    const iz = zbrojFaze(d, o);
    const din = d.dinamika[o] || [];
    const obroci = din.map((r, j) => ({ id: uid(), opis: (j + 1) + '. obrok · ' + r.t + ' (' + r.p + ' %)', iznos: Math.round(iz * r.p) / 100, status: 'nije', racun: '' }));
    const tot = obroci.reduce((a, x) => a + x.iznos, 0);
    if (obroci.length) obroci[obroci.length - 1].iznos = Math.round((obroci[obroci.length - 1].iznos + iz - tot) * 100) / 100;
    const sur = {};
    d.stavke.filter((s) => s.faza === o && s.struka).forEach((s) => { sur[s.struka] = (sur[s.struka] || 0) + (+s.iznos || 0); });
    return { id: pid + 'f' + o, oznaka: o, naziv: FAZE[o][0], pravilnik: FAZE[o][1], iznos: iz, status: 0, rok: '', suradnici: Object.entries(sur).map(([struka, iznos]) => ({ struka, iznos, suradnikId: '' })), obroci };
  });
}

// Brisanjem nacrta kasniji nacrti popunjavaju prazninu u brojevima. Poslane, prihvaćene i odbijene ponude zadržavaju
// broj jer je investitor već dobio dokument s njim. Vraća popis { po, broj } nacrta kojima se broj mijenja.
const rbr = (po) => parseInt(po.broj) || 0;
export function pomakniBrojeve(ponude, obrisana, projekti = []) {
  const n = rbr(obrisana);
  if (obrisana.status !== 'nacrt' || n <= ZADNJI_IZVAN || ponude.some((x) => x.id !== obrisana.id && rbr(x) === n)) return [];
  const nacrti = ponude.filter((x) => x.id !== obrisana.id && x.status === 'nacrt' && rbr(x) > n && (x.vrsta ? !uProjektu(x, projekti.find((p) => p.id === x.projektId)) : !x.projektId)).sort((a, b) => rbr(a) - rbr(b));
  const slobodni = [n, ...nacrti.map(rbr)];
  return nacrti.map((po, i) => ({ po, broj: po.broj.replace(/\d+/, slobodni[i]) })).filter((x) => x.broj !== x.po.broj);
}
// Obrisana ponuda i novi brojevi spremaju se zajedno ili nikako
async function obrisiPonudu(po, ponude, projekti) {
  const pomaci = pomakniBrojeve(ponude, po, projekti);
  const popis = pomaci.length ? '\n\nBroj se mijenja i ovim nacrtima:\n' + pomaci.map((x) => x.po.broj + ' → ' + x.broj + (x.po.narucitelj ? ' · ' + x.po.narucitelj : '')).join('\n') + '\n\nAko ste neki od njih već poslali investitoru, odustanite i prvo mu promijenite status u „Poslana”.' : '';
  if (!confirm('Obrisati ' + (po.status === 'nacrt' ? 'nacrt ponude ' : 'ponudu ') + po.broj + (po.narucitelj ? ' (' + po.narucitelj + ')' : '') + '? Ponuda se ne može vratiti.' + popis)) return false;
  await spremiZajedno([{ kolekcija: 'ponude', id: po.id, brisi: true, verzija: po.verzija }, ...pomaci.map(({ po: x, broj }) => ({ kolekcija: 'ponude', id: x.id, podaci: { ...bez(x), broj,
    // broj može stajati i u ručno uređenom tekstu ponude
    ...(x.tekstovi ? { tekstovi: Object.fromEntries(Object.entries(x.tekstovi).map(([k, t]) => [k, typeof t === 'string' ? t.replace(/\d+\/\d{4}/g, (b) => (b === x.broj ? broj : b)) : t])) } : {}) } }))]);
  return true;
}

// ---------- popis ponuda ----------
export function Ponude({ ponude, projekti = [], otvori }) {
  const [vrsta, setVrsta] = useState('');
  if (ponude === null) return <p>Učitavanje…</p>;
  const nova = (ured) => { const p = vrsta ? novaDodatna(ponude, vrsta, ured) : novaPonuda(ponude, ured); const id = idPonude(ponude, p.broj); spremi('ponude', id, p).then(() => otvori(id)); };
  return (
    <>
      <div className="row"><h1>Ponude</h1><span className="sp" /><label className="muted">Nova ponuda: <select value={vrsta} onChange={(e) => setVrsta(e.target.value)}><option value="">Projektna dokumentacija</option>{Object.entries(DODATNO).map(([k, x]) => <option key={k} value={k}>{x.naziv}</option>)}</select></label><button className="primary" onClick={() => nova('Studio Bokalab')}>+ Studio Bokalab</button><button className="primary" onClick={() => nova('Aksilap534')}>+ Aksilap534</button></div>
      {ponude.length === 0 ? <p className="muted">Još nema ponuda izrađenih u aplikaciji. Kliknite „Nova ponuda”.</p> :
        <table><thead><tr><th>Broj</th><th className="hm">Datum</th><th>Naručitelj</th><th className="hm">Lokacija</th><th className="hm">Ured</th><th className="r">Iznos</th><th>Status</th><th /></tr></thead>
          <tbody>{ponude.map((p) => <tr key={p.id} className="link" onClick={() => otvori(p.id)}><td><b>{p.broj}</b>{p.vrsta && <div className="small muted">{DODATNO[p.vrsta].naziv}{projekti.some((x) => x.id === p.projektId) ? ' · projekt ' + (projekti.find((x) => x.id === p.projektId).brojProjekta || 'bez broja') : ''}</div>}</td><td className="hm">{p.datum?.split('-').reverse().join('.')}.</td><td>{p.narucitelj || '—'}</td><td className="hm">{[p.cestice && 'k.č. ' + p.cestice, p.ko && 'k.o. ' + p.ko].filter(Boolean).join(', ')}</td><td className="hm">{p.ured}</td><td className="r">{iznos(ukupnoPonude(p))} €</td><td><span className={'pill p-' + p.status}>{STATUS_PONUDE[p.status]}</span></td><td className="r">{p.status === 'nacrt' && (p.vrsta ? !uProjektu(p, projekti.find((x) => x.id === p.projektId)) : !p.projektId) && <button className="x" title="Obriši nacrt" aria-label={'Obriši nacrt ' + p.broj} onClick={(e) => { e.stopPropagation(); obrisiPonudu(p, ponude, projekti).catch(() => {}); }}>×</button>}</td></tr>)}</tbody></table>}
    </>
  );
}

// ---------- uređivanje jedne ponude ----------
export function Ponuda({ po, ponude = [], projekti = [], investitori, suradnici, potpisi, natrag, otvoriProjekt, otvoriAnalizu }) {
  const [d, setD] = useState(po);
  const [ok, setOk] = useState('');
  const [prikaz, setPrikaz] = useState('obrazac');
  const [pdfRadi, setPdfRadi] = useState(false);
  useEffect(() => setD(po), [po.id]);
  const ch = (k, v) => { setD((x) => ({ ...x, [k]: v })); setOk(''); };
  const spremiP = async (x = d) => {
    const zapisi = [{ kolekcija: 'ponude', id: x.id, podaci: bez(x) }];
    // čestica i lokacija upisane u ponudi za nadzor ili interijer dopunjuju projekt, da ih ne treba ponovno upisivati
    const p = x.vrsta && projekti.find((y) => y.id === x.projektId), dop = p && dopuniProjekt(p, x);
    if (dop) zapisi.push({ kolekcija: 'projekti', id: p.id, podaci: bez(dop) });
    await spremiZajedno(zapisi);
    setOk('Spremljeno.');
  };

  const odaberiInv = (id) => { const i = investitori.find((y) => y.id === id); setD((x) => ({ ...x, investitorId: id, ...(i ? { narucitelj: i.ime, adresa: i.adresa || x.adresa, mob: i.tel || x.mob, mail: i.email || x.mail } : {}) })); };
  const toggleFaza = (o) => setD((x) => {
    const ima = x.faze.includes(o);
    const faze = ima ? x.faze.filter((f) => f !== o) : [...x.faze, o].sort();
    const stavke = ima ? x.stavke.filter((s) => s.faza !== o) : [...x.stavke, ...STAVKE[o].map(([opis, iz, struka]) => ({ id: uid(), faza: o, opis, iznos: iz, struka }))];
    const dinamika = { ...x.dinamika, [o]: x.dinamika?.[o] || DINAMIKA_OPIS[o].map(([t, p]) => ({ t, p })) };
    return { ...x, faze, stavke, dinamika };
  });
  const setStavka = (id, k, v) => setD((x) => ({ ...x, stavke: x.stavke.map((s) => (s.id === id ? { ...s, [k]: v } : s)) }));
  const setDin = (o, i, k, v) => setD((x) => ({ ...x, dinamika: { ...x.dinamika, [o]: x.dinamika[o].map((r, j) => (j === i ? { ...r, [k]: v } : r)) } }));

  const vezan = d.vrsta && projekti.find((x) => x.id === d.projektId);
  const prihvacena = d.vrsta && uProjektu(d, vezan);
  const odaberiProjekt = (id) => { const p = projekti.find((x) => x.id === id); setOk(''); setD((x) => { const n = p ? izProjekta(p, investitori, ponude) : { projektId: '' }; if (x.vrsta === 'interijer') delete n.povrsina; return { ...x, ...n }; }); };
  const dodatna = (pr) => pr.then((r) => { if (r.greska) alert(r.greska); if (r.ponuda) { setD(r.ponuda); setOk('Spremljeno.'); } return r; }).catch((e) => alert('Nije spremljeno: ' + e.message));

  const uProjekt = async () => {
    if (d.vrsta && DODATNO[d.vrsta].greska(d)) return alert(DODATNO[d.vrsta].greska(d));
    if (!confirm('Označiti ponudu kao prihvaćenu i napraviti projekt ' + d.broj + '?')) return;
    let invId = d.investitorId;
    const zapisi = []; // investitor, projekt i ponuda spremaju se zajedno ili nikako
    if (!invId && d.narucitelj) { invId = 'i-' + uid(); zapisi.push({ kolekcija: 'investitori', id: invId, podaci: { ime: d.narucitelj, vrsta: 'Fizička osoba', oib: '', adresa: d.adresa || '', kontakt: '', email: d.mail || '', tel: d.mob || '', iban: '', napomena: '' } }); }
    const pid = 'p' + d.broj.replace(/\W+/g, '_') + '_' + uid();
    const faze = fazeIzPonude(d, pid);
    const naziv = d.narucitelj + (d.lokacija ? ' (' + d.lokacija.replace(/^(u|na)\s+/i, '') + ')' : '');
    zapisi.push({ kolekcija: 'projekti', id: pid, podaci: { brojProjekta: sljedeciBrojProjekta(projekti, d.ured), broj: d.broj, naziv, vrsta: d.vrsta || 'projektiranje', nositelj: d.ured, investitorId: invId || '', napomena: 'Iz ponude ' + d.broj + ' (aplikacija).', faze, zadaci: [], ...lokacijaIzPonude(d), ...(d.projektniZadatak ? { projektniZadatak: d.projektniZadatak } : {}) } });
    const x = { ...d, status: 'prihvacena', projektId: pid, investitorId: invId || '' };
    zapisi.push({ kolekcija: 'ponude', id: d.id, podaci: bez(x) });
    try { await spremiZajedno(zapisi); } catch (e) { return alert('Projekt nije napravljen: ' + e.message); }
    setD(x); otvoriProjekt(pid);
  };

  const uk = ukupnoPonude(d);
  // informativno, po površini građevine iz obrasca (bez bazena), kao i u tekstu ponude
  const poM2 = (iz) => (+d.povrsina > 0 ? iznos((+iz || 0) / +d.povrsina) + ' €/m²' : '— €/m²');
  return (
    <>
      <div className="row noprint"><button className="link-btn" onClick={natrag}>← Ponude</button><span className="sp" />
        <div className="tabs" style={{ margin: 0, border: 0 }}>
          <button className={prikaz === 'obrazac' ? 'tab on' : 'tab'} onClick={() => setPrikaz('obrazac')}>Obrazac</button>
          <button className={prikaz === 'tekst' ? 'tab on' : 'tab'} onClick={() => setPrikaz('tekst')}>Tekst ponude</button>
        </div>
        <span className="seg" title="Ured koji izdaje ponudu">{Object.keys(URED_PODACI).map((u) => <button key={u} className={d.ured === u ? 'on' : ''} onClick={() => ch('ured', u)}>{u}</button>)}</span>
        <button className="primary" onClick={() => { document.activeElement?.blur(); setTimeout(() => setD((x) => { spremiP(x).catch(() => {}); return x; }), 50); }}>Spremi</button>
        <button disabled={pdfRadi} onClick={() => {
          document.activeElement?.blur();
          setPrikaz('tekst');
          setPdfRadi(true);
          setTimeout(() => {
            setD((x) => { spremiP(x).catch(() => {}); return x; });
            const el = document.querySelector('.dokument .ispis-sadrzaj');
            preuzmiPdf({ html: el ? el.innerHTML : '', ured: d.ured, uredPodaci: URED_PODACI[d.ured], kontakti: TEL, potpisi, krajZajedno: !!d.vrsta, naslov: 'Ponuda ' + d.broj }, 'Ponuda ' + d.broj.replace('/', '_') + (d.vrsta ? ' - ' + DODATNO[d.vrsta].naziv.toLowerCase() : '') + ' - ' + (d.narucitelj || 'naručitelj') + '.pdf')
              .catch((e) => alert('PDF nije napravljen: ' + e.message)).finally(() => setPdfRadi(false));
          }, 300);
        }}>{pdfRadi ? 'Izrađujem PDF…' : 'Preuzmi PDF'}</button>
        <span className="muted">{ok}</span>
      </div>
      {prikaz === 'tekst' ? <UredivTekst d={d} potpisi={potpisi} setD={(f) => { setD(f); setOk(''); }} /> : (
        <div className="noprint">
          <h1>Ponuda {d.broj}{d.vrsta ? ' · ' + DODATNO[d.vrsta].naziv : ''} <span className={'pill p-' + d.status}>{STATUS_PONUDE[d.status]}</span></h1>
          <div className="card form">
            <label><span>Broj ponude</span><input value={d.broj} onChange={(e) => ch('broj', e.target.value)} /></label>
            {ponude.some((x) => x.id !== d.id && rbr(x) && rbr(x) === rbr(d)) && <p className="err small" role="alert">Redni broj {rbr(d)} već ima druga ponuda u aplikaciji.</p>}
            <label><span>Datum</span><input type="date" value={d.datum} onChange={(e) => ch('datum', e.target.value)} /></label>
            <label><span>Ured koji izdaje</span><select value={d.ured} onChange={(e) => ch('ured', e.target.value)}>{Object.keys(URED_PODACI).map((u) => <option key={u}>{u}</option>)}</select></label>
            <label><span>Status</span><select value={d.status} disabled={!!prihvacena} onChange={(e) => ch('status', e.target.value)}>{Object.entries(STATUS_PONUDE).filter(([k]) => !d.vrsta || k !== 'prihvacena' || d.status === k).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            {d.vrsta && <label><span>Vezano uz projekt</span><select value={vezan ? d.projektId : ''} disabled={!!prihvacena} onChange={(e) => odaberiProjekt(e.target.value)}><option value="">— nije vezano uz projekt —</option>{projekti.map((p) => <option key={p.id} value={p.id}>{opcijaProjekta(p)}</option>)}</select></label>}
          </div>
          {prihvacena && <div className="card small">Ponuda je prihvaćena i njezine su faze u projektu. Promjena iznosa ovdje više ne mijenja projekt; naplatu vodite u projektu.</div>}
          {d.projektniZadatak && <div className="card row"><span>Izrađeno iz analize potreba. Projektni zadatak ({d.projektniZadatak.sobe.length} vrsta prostorija) prelazi u projekt kad ponuda bude prihvaćena.</span><span className="sp" /><button onClick={() => spremiP().then(() => otvoriAnalizu(d.analizaId))}>Otvori analizu</button></div>}
          {d.racun && <div className="card small"><b>Kako su izračunate početne cijene</b> <span className="muted">(samo za ured, ne ide u PDF)</span>
            <div>Obračunska površina {iznos0(d.racun.obracunska)} m²: {d.racun.povrsinski > 1 ? 'cijene iz predloška za 200 m² × ' + iznos(d.racun.povrsinski) : 'do 200 m² vrijedi paušal'}{d.racun.postotak ? ', povećanje ' + d.racun.postotak + ' %' : ''}{d.racun.dodaci.length > 0 && ' (' + d.racun.dodaci.join(', ') + ')'}.</div>
            {d.racun.cijenaM2 > 0 && <div>Procjena gradnje: oko {iznos0(Math.round(d.racun.bruto * d.racun.cijenaM2 / 1000) * 1000)} € bez PDV-a ({d.racun.bruto} m² × {iznos0(d.racun.cijenaM2)} €/m²{d.racun.kvaliteta && ', ' + d.racun.kvaliteta.toLowerCase() + ' kvaliteta'}).</div>}</div>}
          <h3>Naručitelj</h3>
          <div className="card form">
            <label><span>Postojeći investitor</span><select value={d.investitorId} onChange={(e) => odaberiInv(e.target.value)}><option value="">— novi naručitelj —</option>{investitori.map((i) => <option key={i.id} value={i.id}>{i.ime}</option>)}</select></label>
            <label><span>Ime i prezime / naziv</span><input value={d.narucitelj} onChange={(e) => ch('narucitelj', e.target.value)} /></label>
            <label><span>Adresa</span><input value={d.adresa} onChange={(e) => ch('adresa', e.target.value)} /></label>
            <label><span>Mobitel</span><input value={d.mob} onChange={(e) => ch('mob', e.target.value)} /></label>
            <label><span>E-mail</span><input value={d.mail} onChange={(e) => ch('mail', e.target.value)} /></label>
          </div>
          <h3>Građevina i lokacija</h3>
          <div className="card form">
            <label><span>Građevina</span><input value={d.gradjevina} onChange={(e) => ch('gradjevina', e.target.value)} placeholder="obiteljske kuće (stambene namjene)" /></label>
            <label><span>Čestica / čestice (k.č.)</span><input value={d.cestice} onChange={(e) => ch('cestice', e.target.value)} placeholder="npr. 2036/2 i 2036/1" /></label>
            <label><span>Katastarska općina (k.o.)</span><input value={d.ko} onChange={(e) => ch('ko', e.target.value)} placeholder="npr. Gornji Stenjevec" /></label>
            <label><span>Lokacija</span><input value={d.lokacija} onChange={(e) => ch('lokacija', e.target.value)} placeholder="npr. u Ulici Dubje (Perjavica, Zagreb)" /></label>
            <label><span>{d.vrsta === 'interijer' ? 'Netto površina interijera (m²)' : 'Pretpostavljena površina građevine (m²)'}</span><input type="number" value={d.povrsina} onChange={(e) => ch('povrsina', e.target.value)} /></label>
            {(d.bazeni || []).map((b, i) => (
              <label key={i}><span>Pretpostavljena površina bazena{(d.bazeni.length > 1) ? ' ' + (i + 1) : ''} (m²)</span>
                <span className="row" style={{ margin: 0 }}><input type="number" value={b.povrsina} onChange={(e) => ch('bazeni', d.bazeni.map((x, j) => (j === i ? { ...x, povrsina: e.target.value } : x)))} />
                  <button className="x" title="Ukloni bazen" onClick={() => ch('bazeni', d.bazeni.filter((_, j) => j !== i))}>×</button></span></label>))}
            {!d.vrsta && <div><button className="link-btn small" onClick={() => ch('bazeni', [...(d.bazeni || []), { povrsina: '' }])}>+ dodaj bazen</button></div>}
          </div>
          {d.vrsta ? <CijeneDodatne struke={[...new Set(['Statika', 'Elektro', 'ViK', 'Strojarstvo', ...suradnici.map((x) => x.struka)])]} d={d} setD={(f) => { setD(f); setOk(''); }} poM2={poM2} /> : <><h3>Faze i cijene</h3>
          <div className="row">{Object.keys(STAVKE).map((o) => <label key={o} className="chk"><input type="checkbox" checked={d.faze.includes(o)} onChange={() => toggleFaza(o)} /> {o} · {NAZIV_SAZETAK[o]}</label>)}</div>
          <div className="row">
            <label className="chk"><input type="checkbox" checked={d.prikaziM2 !== false} onChange={(e) => ch('prikaziM2', e.target.checked)} /> prikaži cijenu po m² u sažetom izračunu</label>
            {d.faze.includes('D') && <label className="chk"><input type="checkbox" checked={!!d.opcijaD} onChange={(e) => ch('opcijaD', e.target.checked)} /> izvedbeni projekt kao neobavezna opcija (sivo u tekstu)</label>}
          </div>
          <p className="muted small">Početni iznosi preuzeti su iz ponude 266/2026 (200 m²). Prepravite ih prema projektu. Iznosi po m² su informativni i računaju se prema pretpostavljenoj površini građevine{+d.povrsina > 0 ? ' (' + d.povrsina + ' m²)' : ', koja još nije upisana'}, bez bazena. Stavke označene strukom ulaze u projekt kao iznosi za suradnike.</p>
          {d.faze.map((o) => (
            <div className="card" key={o}>
              <div className="row"><b>{o} · {NAZIV_SAZETAK[o]}</b><span className="sp" /><span className="muted">{poM2(zbrojFaze(d, o))}</span><b>{iznos(zbrojFaze(d, o))} €</b></div>
              <table><tbody>{d.stavke.filter((s) => s.faza === o).map((s) => (
                <tr key={s.id}><td><input style={{ width: '100%' }} value={s.opis} onChange={(e) => setStavka(s.id, 'opis', e.target.value)} /></td>
                  <td><select value={s.struka || ''} onChange={(e) => setStavka(s.id, 'struka', e.target.value)}><option value="">naš rad</option>{[...new Set(['Statika', 'Elektro', 'ViK', 'Strojarstvo', 'Bazen', ...suradnici.map((x) => x.struka)])].map((x) => <option key={x}>{x}</option>)}</select></td>
                  <td className="r"><input className="num" type="number" step="0.01" value={s.iznos} onChange={(e) => setStavka(s.id, 'iznos', e.target.value)} /> €</td>
                  <td className="r muted po-m2">{poM2(s.iznos)}</td>
                  <td><button className="x" onClick={() => setD((x) => ({ ...x, stavke: x.stavke.filter((y) => y.id !== s.id) }))}>×</button></td></tr>))}</tbody></table>
              <button className="link-btn small" onClick={() => setD((x) => ({ ...x, stavke: [...x.stavke, { id: uid(), faza: o, opis: '', iznos: 0, struka: '' }] }))}>+ stavka</button>
              <div className="small" style={{ marginTop: 8 }}><span className="muted">Dinamika plaćanja: </span>
                {(d.dinamika[o] || []).map((r, i) => <span key={i} className="din"><input className="pct" type="number" value={r.p} onChange={(e) => setDin(o, i, 'p', +e.target.value)} />% <input value={r.t} onChange={(e) => setDin(o, i, 't', e.target.value)} /></span>)}
                {(d.dinamika[o] || []).reduce((a, r) => a + (+r.p || 0), 0) !== 100 && <span className="err"> zbroj nije 100 %</span>}
              </div>
            </div>))}</>}
          <div className="card row"><b>{d.vrsta === 'nadzor' ? 'Predviđeno ukupno bez PDV-a' : 'Sveukupno bez PDV-a'}</b><span className="sp" /><span className="muted">{poM2(uk)}</span><b>{iznos(uk)} €</b>{URED_PODACI[d.ured].pdv && <span className="muted">· s PDV-om {iznos(uk * 1.25)} €</span>}</div>
          <h3>Dodatna napomena u ponudi (neobavezno)</h3>
          <textarea rows={3} value={d.napomena} onChange={(e) => ch('napomena', e.target.value)} />
          <div className="row" style={{ marginTop: 16 }}>
            <button className="primary" onClick={() => spremiP().catch(() => {})}>Spremi</button>
            {vezan ? <><button onClick={() => spremiP().then(() => otvoriProjekt(vezan.id))}>Otvori projekt</button>{prihvacena ? <button className="x" onClick={() => dodatna(ponistiDodatnu(d, vezan))}>Poništi prihvaćanje</button> : <button onClick={() => dodatna(prihvatiDodatnu(d, vezan)).then((r) => r?.ponuda && otvoriProjekt(vezan.id))}>Prihvaćena → dodaj u projekt</button>}</> : d.projektId && !projekti.some((x) => x.id === d.projektId) ? <span className="muted">Projekt iz ove ponude je obrisan. Možete ga vratiti u Postavkama.</span> : d.projektId ? <button onClick={() => otvoriProjekt(d.projektId)}>Otvori projekt {d.broj}</button> : <button onClick={uProjekt}>Prihvaćena → napravi projekt</button>}
            <span className="sp" />
            {(d.vrsta ? !prihvacena : !d.projektId) && <button onClick={() => obrisiPonudu({ ...d, status: po.status, broj: po.broj }, ponude, projekti).then((ok) => ok && natrag()).catch(() => {})}>Obriši ponudu</button>}
          </div>
          <Povijest dokument={d.id} />
        </div>
      )}
    </>
  );
}

// ---------- dokument ponude: tekstualni blokovi se mogu ručno urediti, računica ostaje iz obrasca ----------
const html = (el) => renderToStaticMarkup(el);

function Blok({ id, d, setD, def }) {
  const ref = useRef(null);
  const auto = html(def);
  const rucno = d.tekstovi?.[id];
  const sadrzaj = rucno ?? auto;
  const spremiB = () => { const h = ref.current.innerHTML; if (h !== sadrzaj) setD((x) => ({ ...x, tekstovi: { ...(x.tekstovi || {}), [id]: h } })); };
  return (
    <div className={'blok' + (rucno != null ? ' rucno' : '')}>
      {rucno != null && <button className="vrati noprint" title="Vrati automatski tekst ovog dijela" onClick={() => setD((x) => { const t = { ...(x.tekstovi || {}) }; delete t[id]; return { ...x, tekstovi: t }; })}>↺ automatski</button>}
      <div key={rucno != null ? 'r' : auto} ref={ref} className="uredivo" contentEditable suppressContentEditableWarning onBlur={spremiB} dangerouslySetInnerHTML={{ __html: sadrzaj }} />
    </div>
  );
}

function Logo({ ured }) {
  return ured === 'Aksilap534'
    ? <div className="logo"><span className="l1">aksilap</span><span className="l2">534</span> <span className="l1">d.o.o.</span></div>
    : <div className="logo"><span className="l1">studio</span><span className="l2">bokalab</span> <span className="l1">j.d.o.o.</span></div>;
}

export function UredivTekst({ d, setD, potpisi }) {
  const u = URED_PODACI[d.ured];
  const faze = d.faze;
  const uk = ukupnoPonude(d);
  const pov = +d.povrsina || 0;
  const bazeni = (d.bazeni || []).map((b) => +b.povrsina).filter((x) => x > 0);
  const bazeniTekst = bazeni.length === 0 ? '' : bazeni.length === 1 ? ' Pretpostavljena površina bazena iznosi ' + bazeni[0] + ' m2.' : ' Pretpostavljene površine bazena iznose ' + nabroji(bazeni.map((x) => x + ' m2')) + '.';
  const opc = (o) => (d.opcijaD && o === 'D' ? 'opcija' : undefined);
  const m2 = d.prikaziM2 !== false;
  const imaOpc = d.opcijaD && faze.includes('D');
  const ukBez = uk - (imaOpc ? zbrojFaze(d, 'D') : 0);
  const fazeBez = faze.filter((o) => !(imaOpc && o === 'D'));
  const B = (id, el) => <Blok id={id} d={d} setD={setD} def={el} />;
  const PB = (id) => { const on = !!d.prijelomi?.[id]; const t = () => setD((x) => ({ ...x, prijelomi: { ...(x.prijelomi || {}), [id]: !on } }));
    return on ? <div className="prijelom"><button className="noprint pb-on" onClick={t} title="Ukloni prijelom">— nova stranica — ×</button></div>
      : <button className="noprint pb-off" onClick={t} title="Ovdje započni novu stranicu">⤓ prijelom stranice</button>; };
  const zaglavlje = (
    <div className="doc-head">
      <div><Logo ured={d.ured} /><div className="small">{u.adresa.join(', ')}</div></div>
      <div className="r small"><div>{TEL[0]} · {TEL[1]}</div><div>{TEL[2]} · {TEL[3]}</div></div>
    </div>
  );
  const podnozje = <div className="doc-footer">{u.footer.map((l, i) => <div key={i}>{l}</div>)}</div>;
  const pecat = potpisi?.[d.ured === 'Aksilap534' ? 'pecatAksilap' : 'pecatBokalab'];
  return (
    <>
      <div className="card noprint small">Kliknite u bilo koji dio teksta i dopišite ili promijenite što želite. Ručno uređeni dijelovi označeni su crtom lijevo i imaju gumb <b>↺ automatski</b>. Tablice s cijenama uvijek se računaju iz obrasca. Gumb <b>Preuzmi PDF</b> izravno sprema gotov PDF (A4, zaglavlje i podnožje na svakoj stranici).</div>
      <div className="dokument">
        <div className="screen-only">{zaglavlje}</div>
        <div className="ispis-sadrzaj">
          <h2 className="doc-title">Ponuda br. {d.broj} od {datumTekst(d.datum)}</h2>
          {d.vrsta ? <TekstDodatne d={d} u={u} B={B} PB={PB} /> : <>
          {B('uvod', <>
            <p>naručitelj: {d.narucitelj}<br />adresa: {d.adresa}{d.mob && <><br />mob: {d.mob}</>}{d.mail && <><br />mail: {d.mail}</>}</p>
            <p>za izradu projektne dokumentacije za manje zahtjevnu građevinu ({nabroji(faze.map((o) => KRATKO[o]))}) {d.gradjevina} {/,| i /.test(d.cestice) ? 'na obuhvatu kojeg čine čestice (ili dijelovi čestica) oznaka' : 'na čestici oznake'} k.č. {d.cestice}, k.o. {d.ko}{d.lokacija ? ', ' + d.lokacija : ''}, u svrhu ishođenja akta za gradnju i stvaranja uvjeta za gradnju. Pretpostavljena površina građevina iznosi {d.povrsina} m2.{bazeniTekst}</p>
          </>)}
          {PB('I')}
          {B('I', <><h3>I. Projektni ured, ovlaštenja i potvrde o stručnim ispitima</h3><p>{u.ovlastenje}</p></>)}
          {PB('II')}
          {B('II', <>
            <h3>II. Predmet ponude</h3><p>Ponuda uključuje:</p>
            {faze.map((o) => { const prvi = OPIS[o][0]; const n = NASLOV[o] && prvi.startsWith(NASLOV[o]) ? NASLOV[o] : ''; return (
              <div key={o} className={'doc-faza' + (opc(o) ? ' opcija' : '')}><p className={opc(o)}><b>{o}. {n}</b>{prvi.slice(n.length)}{opc(o) && ' – neobavezna opcija'}</p>{OPIS[o].slice(1).map((l, i) => <p key={i} className={'ind' + (opc(o) ? ' opcija' : '')}>{l}</p>)}</div>); })}
            <p>Ovom ponudom nisu obuhvaćene slijedeće usluge:</p>
            <ul>{NIJE_OBUHVACENO.map((l) => <li key={l}>{l}</li>)}</ul>
            <p>Napomena: usluge koje nisu obuhvaćene Ponudom mogu se ugovoriti naknadno ako se za njih ukaže potreba.</p>
          </>)}
          {PB('III')}
          <h3 className="pb">III. Cijena ponude</h3>
          {B('III-uvod', <><p>Cijena izrade svih gore navedenih usluga iznosi:</p><p><b>Sažeti izračun po fazama izrade projektne dokumentacije:</b></p></>)}
          <table className="doc-tab"><thead><tr><th>faza</th><th />{m2 && <th className="r">€/m2</th>}<th className="r">ukupno</th></tr></thead>
            <tbody>{faze.map((o) => <tr key={o}><td className={opc(o)}>{o}</td><td className={opc(o)}>{NAZIV_SAZETAK[o]}{opc(o) && ' (opcija)'}</td>{m2 && <td className={'r' + (opc(o) ? ' opcija' : '')}>{pov ? iznos(zbrojFaze(d, o) / pov) : ''}</td>}<td className={'r' + (opc(o) ? ' opcija' : '')}>{iznos(zbrojFaze(d, o))}</td></tr>)}
              {[[fazeBez, ukBez], ...(imaOpc ? [[faze, uk]] : [])].map(([ff, iz], k) => (
                <tr key={'t' + k} className="tot"><td className="tot" colSpan={m2 ? 3 : 2}>sveukupno ({ff.join('+')}) bez PDV-a{imaOpc ? (k ? ' – s izvedbenim projektom' : ' – bez izvedbenog projekta') : ''}</td><td className="r tot">{iznos(iz)}</td></tr>))}
              {u.pdv ? <><tr><td colSpan={m2 ? 3 : 2}>PDV 25 %{imaOpc ? ' (bez izvedbenog projekta)' : ''}</td><td className="r">{iznos(ukBez * 0.25)}</td></tr><tr className="tot"><td className="tot" colSpan={m2 ? 3 : 2}>sveukupno s PDV-om{imaOpc ? ' (bez izvedbenog projekta)' : ''}</td><td className="r tot">{iznos(ukBez * 1.25)}</td></tr></> : <tr><td colSpan={m2 ? 4 : 3} className="small">nije u sustavu PDV-a</td></tr>}
            </tbody></table>
          {B('III-izv', faze.includes('D') ? <p className="small">*Napomena: Izvedbeni projekt nije obvezan, ali je poželjan za investitora jer olakšava budući razvoj gradilišta i komunikaciju između sudionika. Također, količina mapa projekata izvedbenog projekta može se naknadno ugovoriti, njen se broj, kao i sadržaj unutar zasebnih mapa, može smanjiti ili povećati.</p> : <p />)}
          {PB('III-rasc')}
          <p><b>Raščlanjeni izračun po fazama izrade projektne dokumentacije:</b><br />Brutto cca površina građevine (m2), cca. {d.povrsina} m2{bazeni.map((x, i) => <span key={i}><br />Površina bazena{bazeni.length > 1 ? ' ' + (i + 1) : ''} (m2), cca. {x} m2</span>)}</p>
          <table className="doc-tab"><thead><tr><th /><th>vrsta projekta</th><th className="r">ukupno</th></tr></thead>
            <tbody>{faze.map((o) => d.stavke.filter((s) => s.faza === o).map((s, i) => <tr key={s.id}><td className={opc(o)}>{i === 0 ? o : ''}</td><td className={opc(o)}>{s.opis}</td><td className={'r' + (opc(o) ? ' opcija' : '')}>{iznos(s.iznos)}</td></tr>))}
              {[[fazeBez, ukBez], ...(imaOpc ? [[faze, uk]] : [])].map(([ff, iz], k) => <tr key={'u' + k} className="tot"><td className="tot" colSpan={2}>ukupno ({ff.join('+')}) bez PDV-a</td><td className="r tot">{iznos(iz)}</td></tr>)}</tbody></table>
          {PB('III-nap')}
          {B('III-nap', <>
            <p>{u.izdaje}</p>
            <p>Pri izradi računa za idejni i glavni projekt, referentni parametar izračuna jest površina po m2 svih projektiranih građevina na čestici iz idejnog rješenja (zatvoreni i otvoreni dijelovi glavne građevine i ostalih pomoćnih građevina poput garaže i sl.) na način da se dijelovi građevine obračunavaju sljedećim koeficijentima:</p>
            <ul className="dash"><li>Zatvoreni prostori: koef. 1,00</li><li>Natkriveni prostori (loggia, terasa): koef. 0,50</li><li>Nenatkriveni prostori (balkoni, terase): koef. 0,25</li><li>Nadstrešnica, prolaz: koef. 0,25</li><li>Vanjski bazen: koef. 1,00</li><li>Otvorene površine u terenu se ne obračunavaju (staze i sl.)</li></ul>
            <p>NAPOMENA:<br />Cijena izrade projekta do 200 m2 brutto površine oblikuje se po paušalnom iznosu, dok se cijena izrade projekta iznad 200 m2 oblikuje izračunom €/m2 površine svih građevina na čestici (u slučaju površinskog povećanja građevine većeg od 15% iznad spomenutih 200 m2, korigirat će se cijena glavnog projekta prema izračunu €/m2).</p>
            {d.napomena && <p>{d.napomena}</p>}
          </>)}
          {PB('IV')}
          {B('IV', <>
            <h3>IV. Predmet isporuke</h3>
            <ul>{faze.flatMap((o) => ISPORUKA[o].map((l) => [o, l])).map(([o, l]) => <li key={l} className={opc(o)}>{l}</li>)}</ul>
            <p>Obveza projektanta je ispuniti potrebne obrasce te zatražiti od investitora sve potrebne dokumente koje postaju sastavni dio projektne dokumentacije, dok je obveza investitora prikupljanje dokumentacije i plaćanje svih pristojbi (biljezi, naknade) te troškova vezanih uz dobivanje dozvole.</p>
            <p>Prema Zakonu, projektant podnosi zahtjev za ishođenje posebnih uvjeta i uvjeta priključenja putem sustava e-dozvole, a investitor na isti način podnosi zahtjev za ishođenje građevinske dozvole te naknadnu prijavu građenja. Podnošenje zahtjeva u sustav e-dozvole za lokacijsku i građevinsku dozvolu može u ime investitora podnijeti i projektant (uz ovjerenu punomoć), uz naknadu prema tabličnom prikazu ove ponude.</p>
          </>)}
          {PB('V')}
          {B('V', <><h3>V. Rok izrade</h3><ul>{faze.flatMap((o) => ROK[o].map((l) => [o, l])).map(([o, l]) => <li key={l} className={opc(o)}>{l}</li>)}</ul></>)}
          {PB('VI')}
          <h3>VI. Način/dinamika plaćanja</h3>
          <ul>{faze.map((o) => <li key={o} className={opc(o)}>Faza {o} – {(d.dinamika[o] || []).map((r) => r.p + '% ' + r.t).join(', ')}</li>)}<li>Računi će se izrađivati za svaku pojedinačnu fazu projekta</li></ul>
          {PB('VII')}
          {B('VII', <><h3>VII. Rok valjanosti ponude</h3><p>Sve eventualne promjene i dopune opsega izvršenja radova na zahtjev Naručitelja i Isporučitelja, rješavat će se pisanom dopunom ponudi.<br />Rok valjanosti ponude iznosi {d.rokValjanosti || 30} dana.<br />Prihvaćanje ponude nalaže izradu i potpis Ugovora između dviju strana, sukladno prihvaćenoj i obostrano usuglašenoj ponudi.</p><p>S poštovanjem,</p></>)}
          </>}
          {PB('potpis')}
          <div className="doc-potpis">
            <div className="potpis">{potpisi?.ivan && <img src={potpisi.ivan} alt="" />}<div>Ivan Petričec, dipl.ing.arh.</div></div>
            <div className="pecat">{pecat && <img src={pecat} alt="" />}</div>
            <div className="potpis">{potpisi?.marko && <img src={potpisi.marko} alt="" />}<div>Marko Paliska, mag.ing.arh.</div></div>
          </div>
          {!potpisi && <p className="noprint muted small">Potpisi i pečati još nisu dodani. Dodajte ih u kartici Postavke.</p>}
        </div>
        <div className="screen-only">{podnozje}</div>
        <div hidden className="ispis-zaglavlje">{zaglavlje}</div>
        <div hidden className="ispis-podnozje">{podnozje}</div>
      </div>
    </>
  );
}
