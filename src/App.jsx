import { useEffect, useMemo, useRef, useState } from 'react';
import { prijava, odjava, naPromjenuKorisnika, prati, pratiDokument, spremi, spremiZajedno, obrisi, dohvati, postaviPolje } from './firebase.js';
import { oznakaVerzije, pratiGreske } from './spremanje.js';
import { IznosObroka, BrojRacuna, StatusObroka, potvrdiUred, Povijest, PodsjetnikKopije } from './Zastita.jsx';
import { Postavke } from './Postavke.jsx';
import { DOZVOLJENI, UREDI } from './config.js';
import { brojP, oznakaP, sortProjekti, sljedeciBrojProjekta, zauzetBroj, eur, zbroj, surFaze, fakturiranoFaze, uid, STATUS_IZRADE, STATUS_RATE, FAZE, obrociIzDinamike, ovajMjesec, dioUreda, uUredu, uredFaze, idPonude } from './calc.js';
import { pripoji } from './pripoji.js';
import { Podjela } from './Podjela.jsx';
import { Nadzori } from './Nadzor.jsx';
import { DODATNO, DodatnaUProjektu, LokacijaProjekta, ukupnoDodatno } from './Dodatno.jsx';
const seedSuradnici = []; // jednokratni uvoz obavljen 2026-12-21
import { Suradnici, Suradnik, vazeca } from './Suradnici.jsx';
import { Ponude, Ponuda, novaDodatna, STATUS_PONUDE } from './Ponude.jsx';
import { Analize, Analiza, ZadatakProjekta } from './Analiza.jsx';

const bez = ({ id, ...x }) => x;
// Izmjene projekta vide se odmah, a spremaju redom; brzo uzastopne izmjene nadovezuju se jedna na drugu
function useProjekt(izBaze) {
  const lok = useRef(null); // { p, poznate: verzije koje su starije od moje zadnje izmjene }
  const [, osvjezi] = useState(0);
  const l = lok.current;
  if (l && (l.p.verzija === izBaze.verzija || !l.poznate.has(izBaze.verzija))) lok.current = null;
  const p = lok.current ? lok.current.p : izBaze;
  const set = (fn) => {
    const sad = lok.current ? lok.current.p : izBaze, polazna = sad.verzija, k = structuredClone(sad);
    fn(k); k.verzija = oznakaVerzije();
    lok.current = { p: k, poznate: new Set([...(lok.current?.poznate || []), izBaze.verzija, polazna]) };
    osvjezi((n) => n + 1);
    return spremi('projekti', k.id, { ...bez(k), verzija: polazna }, k.verzija).catch((e) => { lok.current = null; osvjezi((n) => n + 1); throw e; });
  };
  return [p, (fn) => { set(fn).catch(() => {}); }, set];
}
const spremiInvestitora = (i) => spremi('investitori', i.id, bez(i));

export default function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => naPromjenuKorisnika(setUser), []);
  if (user === undefined) return <div className="center">Učitavanje…</div>;
  if (!user) return <Prijava />;
  if (DOZVOLJENI.length && !DOZVOLJENI.includes((user.email || '').toLowerCase()))
    return <div className="center"><p>Adresa {user.email} nema pristup.</p><button onClick={odjava}>Odjava</button></div>;
  return <Ured user={user} />;
}

function Prijava() {
  const [err, setErr] = useState('');
  return (
    <div className="center">
      <h1>Ured · projekti</h1>
      <p className="muted">Aksilap534 · Studio Bokalab</p>
      <button className="primary" onClick={() => prijava().catch((e) => setErr(e.message))}>Prijava Google računom</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function Ured({ user }) {
  const [sviProjekti, setProjekti] = useState(null); // i obrisani, koji se mogu vratiti u Postavkama
  const projekti = useMemo(() => sviProjekti && sviProjekti.filter((p) => !p.obrisano), [sviProjekti]);
  const [investitori, setInvestitori] = useState([]);
  const [suradnici, setSuradnici] = useState(null);
  const [ponude, setPonude] = useState(null);
  const [analize, setAnalize] = useState(null);
  const [potpisi, setPotpisi] = useState(null);
  const [greska, setGreska] = useState('');
  const [ekran, setEkran] = useState({ s: 'pregled' });
  const [nijeSpremljeno, setNijeSpremljeno] = useState(null);
  const [krug, setKrug] = useState(0);
  const [kopija, setKopija] = useState(undefined); // zadnja sigurnosna kopija
  useEffect(() => pratiGreske(setNijeSpremljeno), []);

  useEffect(() => {
    const e = (x) => setGreska(x.message);
    const a = prati('projekti', (l) => setProjekti(sortProjekti(l)), e);
    const b = prati('investitori', (l) => setInvestitori(l.sort((x, y) => x.ime.localeCompare(y.ime, 'hr'))), e);
    const c = prati('suradnici', (l) => setSuradnici(l.sort((x, y) => x.struka.localeCompare(y.struka, 'hr') || x.naziv.localeCompare(y.naziv, 'hr'))), e);
    const d = prati('ponude', (l) => setPonude(l.sort((x, y) => (y.broj.split('/')[1] - x.broj.split('/')[1]) || parseInt(y.broj) - parseInt(x.broj))), e);
    const f = pratiDokument('postavke', 'potpisi', setPotpisi, () => {});
    const g = prati('analize', (l) => setAnalize(l.sort((x, y) => (y.datum || '').localeCompare(x.datum || ''))), e);
    const h = pratiDokument('postavke', 'kopija', (x) => setKopija(x?.zadnja || null), () => {});
    return () => { a(); b(); c(); d(); f(); g(); h(); };
  }, []);

  const invMap = useMemo(() => Object.fromEntries(investitori.map((i) => [i.id, i])), [investitori]);
  const nav = [['pregled', 'Pregled'], ['projekti', 'Projekti'], ['investitori', 'Investitori'], ['suradnici', 'Suradnici'], ['analiza', 'Analiza potreba'], ['ponude', 'Ponude'], ['postavke', 'Postavke']];
  const izvoz = async () => {
    if ([sviProjekti, suradnici, ponude, analize].includes(null)) return alert('Podaci se još učitavaju. Pokušajte ponovno za nekoliko sekundi.');
    let povijest = null;
    try { povijest = await dohvati('povijest'); } catch { alert('Povijest promjena nije dostupna, pa kopija sadrži samo podatke.'); }
    const blob = new Blob([JSON.stringify({ datum: new Date().toISOString(), projekti: sviProjekti, investitori, suradnici, ponude, analize, povijest }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ured-kopija-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
    postaviPolje('postavke', 'kopija', 'zadnja', { vrijeme: new Date().toISOString(), tko: user.email || '' }).catch(() => {});
  };

  let sadrzaj;
  if (greska) sadrzaj = <div className="card err">Greška baze: {greska}<br />Provjerite jesu li pravila baze postavljena i je li vaša adresa na popisu.</div>;
  else if (projekti === null) sadrzaj = <p>Učitavanje…</p>;
  else if (sviProjekti.length === 0) sadrzaj = <PraznaBaza />;
  else if (ekran.s === 'pregled') sadrzaj = <><PodsjetnikKopije kopija={kopija} izvoz={izvoz} /><Pregled projekti={projekti} ponude={ponude || []} otvoriPonudu={(id) => setEkran({ s: 'ponuda', id })} otvori={(id) => setEkran({ s: 'projekt', id })} /></>;
  else if (ekran.s === 'projekti') sadrzaj = <Projekti projekti={projekti} invMap={invMap} otvori={(id) => setEkran({ s: 'projekt', id })} />;
  else if (ekran.s === 'projekt') {
    const p = projekti.find((x) => x.id === ekran.id);
    sadrzaj = p ? <Projekt key={p.id} p={p} otvoriProjekt={(id) => setEkran({ s: 'projekt', id })} ponude={ponude} otvoriPonudu={(id) => setEkran({ s: 'ponuda', id })} sviProjekti={projekti} suradnici={suradnici || []} investitori={investitori} invMap={invMap} otvoriAnalizu={(id) => setEkran({ s: 'analiza', id })} otvoriInv={(id) => setEkran({ s: 'investitor', id })} natrag={() => setEkran({ s: 'projekti' })} /> : <p>Projekt se učitava ili više ne postoji.</p>;
  } else if (ekran.s === 'investitori') sadrzaj = <Investitori investitori={investitori} projekti={projekti} otvori={(id) => setEkran({ s: 'investitor', id })} />;
  else if (ekran.s === 'investitor') {
    const i = invMap[ekran.id];
    sadrzaj = i ? <Investitor i={i} projekti={projekti.filter((p) => p.investitorId === i.id)} otvoriProjekt={(id) => setEkran({ s: 'projekt', id })} natrag={() => setEkran({ s: 'investitori' })} /> : <p>Investitor ne postoji.</p>;
  } else if (ekran.s === 'suradnici') sadrzaj = <Suradnici suradnici={suradnici} seed={seedSuradnici} otvori={(id) => setEkran({ s: 'suradnik', id })} />;
  else if (ekran.s === 'suradnik') {
    const x = (suradnici || []).find((y) => y.id === ekran.id);
    sadrzaj = x ? <Suradnik x={x} projekti={projekti} otvoriProjekt={(id) => setEkran({ s: 'projekt', id })} natrag={() => setEkran({ s: 'suradnici' })} /> : <p>Suradnik ne postoji.</p>;
  } else if (ekran.s === 'ponude') sadrzaj = <Ponude ponude={ponude} projekti={projekti} otvori={(id) => setEkran({ s: 'ponuda', id })} />;
  else if (ekran.s === 'ponuda') {
    const po = (ponude || []).find((y) => y.id === ekran.id);
    sadrzaj = po ? <Ponuda key={po.id} po={po} ponude={ponude} projekti={projekti || []} investitori={investitori} suradnici={suradnici || []} potpisi={potpisi} natrag={() => setEkran({ s: 'ponude' })} otvoriAnalizu={(id) => setEkran({ s: 'analiza', id })} otvoriProjekt={(id) => setEkran({ s: 'projekt', id })} /> : <p>Učitavanje…</p>;
  } else if (ekran.s === 'analiza') {
    const an = ekran.id && (analize || []).find((y) => y.id === ekran.id);
    sadrzaj = an ? <Analiza key={an.id} a={an} investitori={investitori} ponude={ponude} natrag={() => setEkran({ s: 'analiza' })} otvoriPonudu={(id) => setEkran({ s: 'ponuda', id })} otvoriProjekt={(id) => setEkran({ s: 'projekt', id })} />
      : <Analize analize={analize} ponude={ponude} invMap={invMap} otvori={(id) => setEkran({ s: 'analiza', id })} />;
  } else if (ekran.s === 'postavke') sadrzaj = <Postavke user={user} sviProjekti={sviProjekti} potpisi={potpisi} izvoz={izvoz} kopija={kopija} obrisani={sviProjekti.filter((p) => p.obrisano)} ponude={ponude || []} zauzeti={projekti.map((p) => p.brojProjekta)} />;
  else if (ekran.s === 'novi') sadrzaj = <NoviProjekt investitori={investitori} projekti={projekti} gotovo={(id) => setEkran({ s: 'projekt', id })} />;

  return (
    <div className="app">
      <header className="noprint">
        <b className="brand">Ured</b>
        <nav>{nav.map(([k, l]) => <button key={k} className={ekran.s.startsWith(k.slice(0, -2)) ? 'tab on' : 'tab'} onClick={() => setEkran({ s: k })}>{l}</button>)}</nav>
        <span className="sp" />
        {sviProjekti?.length > 0 && <button onClick={() => setEkran({ s: 'novi' })}>+ <span className="hm">Novi </span>projekt</button>}
        {sviProjekti?.length > 0 && <button className="hm" onClick={izvoz} title="Preuzmi kopiju svih podataka">Sigurnosna kopija</button>}
        <span className="muted small hm">{user.email}</span>
        <button onClick={odjava}>Odjava</button>
      </header>
      {nijeSpremljeno && <div className="greska-traka noprint" role="alert"><b>Zadnja izmjena nije spremljena:</b> {nijeSpremljeno.name === 'Sukob' ? nijeSpremljeno.message : /offline|unavailable/i.test(nijeSpremljeno.code + nijeSpremljeno.message) ? 'nema veze s internetom.' : nijeSpremljeno.message} Učitajte najnovije stanje i ponovite izmjenu.
        <span className="sp" /><button onClick={() => { setNijeSpremljeno(null); setKrug(krug + 1); }}>Učitaj najnovije stanje</button></div>}
      <main key={krug}>{sadrzaj}</main>
    </div>
  );
}

function PraznaBaza() {
  return (
    <div className="card">
      <h2>Baza je prazna</h2>
      <p>Početni projekti su već uvezeni ranije. Ako vidite ovu poruku, a projekti bi trebali postojati, javite se: podaci se mogu vratiti iz sigurnosne kopije.</p>
    </div>
  );
}

function Kpi({ l, v, s }) { return <div className="kpi"><div className="muted small">{l}</div><div className="big">{eur(v)}</div>{s && <div className="muted small">{s}</div>}</div>; }

function Pregled({ projekti, ponude, otvori, otvoriPonudu }) {
  const z = (lst) => lst.map(zbroj).reduce((a, b) => { Object.keys(b).forEach((k) => (a[k] = (a[k] || 0) + b[k])); return a; }, {});
  const sve = z(projekti);
  const nadzor = projekti.flatMap((p) => p.faze.filter((f) => f.mjesecno).flatMap((f) => f.obroci.filter((o) => o.mjesec && o.mjesec <= ovajMjesec() && o.status === 'nije').map((o) => ({ p, f, o }))));
  const ponudeno = ponude.filter((x) => x.vrsta && x.status === 'poslana');
  const zaNaplatu = projekti.flatMap((p) => p.faze.flatMap((f) => f.obroci.filter((o) => o.status === 'izdano').map((o) => ({ p, f, o }))));
  return (
    <>
      <h1>Pregled</h1>
      <div className="kpis">
        <Kpi l="Ugovoreno" v={sve.ugovoreno} s={projekti.length + ' projekata'} />
        <Kpi l="Fakturirano" v={sve.fakturirano} />
        <Kpi l="Naplaćeno" v={sve.naplaceno} />
        <Kpi l="Preostalo za naplatu" v={sve.preostalo} />
        <Kpi l="Od toga suradnicima" v={sve.suradnici} s={'nama ' + eur(sve.ugovoreno - sve.suradnici)} />
      </div>
      <h2>Po uredu</h2>
      <table><thead><tr><th>Ured</th><th>Projekata</th><th className="r">Ugovoreno</th><th className="r">Naplaćeno</th><th className="r">Preostalo</th><th className="r">Suradnici</th><th className="r">Nama</th></tr></thead>
        <tbody>{UREDI.map((u) => { const l = projekti.filter((p) => uUredu(p, u)); const s = z(l.map((p) => dioUreda(p, u))); return <tr key={u}><td>{u}</td><td>{l.length}</td><td className="r">{eur(s.ugovoreno)}</td><td className="r">{eur(s.naplaceno)}</td><td className="r">{eur(s.preostalo)}</td><td className="r">{eur(s.suradnici)}</td><td className="r">{eur((s.ugovoreno || 0) - (s.suradnici || 0))}</td></tr>; })}</tbody></table>
      {nadzor.length > 0 && <>
        <h2>Stručni nadzor za fakturiranje ({nadzor.length})</h2>
        <table><tbody>{nadzor.map(({ p, f, o }) => <tr key={o.id} className="link" onClick={() => otvori(p.id)}><td>{oznakaP(p)} · {p.naziv}</td><td>{o.opis}</td><td className="hm">{uredFaze(p, f)}</td><td className="r">{eur(o.iznos)}</td></tr>)}</tbody></table></>}
      {ponudeno.length > 0 && <>
        <h2>Ponude za nadzor i interijer koje čekaju odgovor ({ponudeno.length})</h2>
        <table><tbody>{ponudeno.map((po) => <tr key={po.id} className="link" onClick={() => otvoriPonudu(po.id)}><td><b>{po.broj}</b> · {DODATNO[po.vrsta].naziv}</td><td>{projekti.find((p) => p.id === po.projektId)?.naziv || po.narucitelj || '—'}</td><td className="hm">{po.datum?.split('-').reverse().join('.')}.</td><td className="r">{eur(ukupnoDodatno(po))}</td></tr>)}</tbody></table></>}
      <h2>Izdani računi koji čekaju uplatu ({zaNaplatu.length})</h2>
      {zaNaplatu.length === 0 ? <p className="muted">Nema.</p> :
        <table><tbody>{zaNaplatu.map(({ p, f, o }) => <tr key={o.id} className="link" onClick={() => otvori(p.id)}><td>{oznakaP(p)} · {p.naziv}</td><td>{f.oznaka} · {o.opis}</td><td>{o.racun}</td><td className="r">{eur(o.iznos)}</td></tr>)}</tbody></table>}
    </>
  );
}

function Projekti({ projekti, invMap, otvori }) {
  const bezBroja = projekti.filter((p) => !p.brojProjekta);
  const [ured, setUred] = useState('');
  const [q, setQ] = useState('');
  const lst = projekti.filter((p) => (!ured || p.nositelj === ured) && (!q || (brojP(p) + ' ' + p.broj + ' ' + p.naziv + ' ' + (invMap[p.investitorId]?.ime || '')).toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <h1>Projekti</h1>
      {bezBroja.length > 0 && <div className="card row small"><span>{bezBroja.length} projekata još nema broj projekta. Otvorite projekt i upišite broj iz mape na disku, s prefiksom ureda (a534-… ili bl-…).</span></div>}
      <div className="row">
        <input placeholder="Traži…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={ured} onChange={(e) => setUred(e.target.value)}><option value="">Svi uredi</option>{UREDI.map((u) => <option key={u}>{u}</option>)}</select>
      </div>
      <table><thead><tr><th>Projekt</th><th className="hm">Investitor</th><th className="hm">Ured</th><th className="r hm">Ugovoreno</th><th className="r">Naplaćeno</th><th>Naplata</th></tr></thead>
        <tbody>{lst.map((p) => { const s = zbroj(p); const pct = s.ugovoreno ? Math.round((s.naplaceno / s.ugovoreno) * 100) : 0; return (
          <tr key={p.id} className="link" onClick={() => otvori(p.id)}><td><b>{oznakaP(p)}</b> · {p.naziv}<div className="small muted">ponuda {p.broj}</div></td><td className="hm">{invMap[p.investitorId]?.ime || '—'}</td><td className="hm">{p.nositelj}</td><td className="r hm">{eur(s.ugovoreno)}</td><td className="r">{eur(s.naplaceno)}</td><td><div className="bar"><i style={{ width: pct + '%' }} /></div><span className="small muted">{pct} %</span></td></tr>); })}</tbody></table>
    </>
  );
}

function Projekt({ p: izBaze, ponude, otvoriPonudu, otvoriProjekt, sviProjekti = [], suradnici, investitori, invMap, otvoriInv, otvoriAnalizu, natrag }) {
  const [tab, setTab] = useState('faze');
  const [podjela, setPodjela] = useState(false);
  const [p, set, setISacekaj] = useProjekt(izBaze);
  const sljedeci = sljedeciBrojProjekta(sviProjekti, p.nositelj);
  const s = zbroj(p);
  const inv = invMap[p.investitorId];
  const obrisiProjekt = () => {
    const novac = s.fakturirano > 0 ? '\n\nPažnja: na projektu je fakturirano ' + eur(s.fakturirano) + ', od toga naplaćeno ' + eur(s.naplaceno) + '. Ti iznosi nestaju iz pregleda.' : '';
    if (!confirm('Obrisati projekt „' + (brojP(p) ? brojP(p) + ' · ' : '') + p.naziv + '”?' + novac + '\n\nProjekt možete vratiti u kartici Postavke.')) return;
    setISacekaj((k) => (k.obrisano = new Date().toISOString())).then(natrag).catch((e) => alert('Projekt nije obrisan: ' + e.message));
  };
  const drugi = sviProjekti.filter((x) => x.id !== p.id), isti = (x) => !!p.investitorId && x.investitorId === p.investitorId;
  const pripojiProjektu = (id) => {
    const cilj = drugi.find((x) => x.id === id);
    if (!cilj || !ponude) return;
    if (!confirm('Pripojiti „' + p.naziv + '” projektu „' + (brojP(cilj) ? brojP(cilj) + ' · ' : '') + cilj.naziv + '”?\n\nFaze prelaze u taj projekt sa svim obrocima, računima i statusima: ugovoreno ' + eur(s.ugovoreno) + ', fakturirano ' + eur(s.fakturirano) + ', naplaćeno ' + eur(s.naplaceno) + '. Iznosi i ured koji fakturira ostaju isti.\n\nProjekt možete ponovno odvojiti u kartici Postavke.')) return;
    Promise.resolve().then(() => spremiZajedno(pripoji(p, cilj, ponude))).then(() => otvoriProjekt(cilj.id)).catch((e) => alert('Projekt nije pripojen: ' + e.message));
  };
  return (
    <>
      <button className="link-btn" onClick={natrag}>← Projekti</button>
      <h1>{brojP(p) ? brojP(p) + ' · ' : ''}{p.naziv}</h1>
      <div className="row muted small">
        <label>Broj projekta <input style={{ width: 110 }} defaultValue={p.brojProjekta || ''} key={p.brojProjekta || ''} placeholder={sljedeci} onBlur={(e) => {
          const v = e.target.value.trim(), z = zauzetBroj(sviProjekti, v, p.id);
          if (v === (p.brojProjekta || '')) return;
          if (z) { e.target.value = p.brojProjekta || ''; return alert('Broj ' + v + ' već ima projekt „' + z.naziv + '”.'); }
          set((k) => (k.brojProjekta = v));
        }} /></label>
        {!p.brojProjekta && <button className="link-btn small" onClick={() => set((k) => (k.brojProjekta = sljedeci))}>dodijeli sljedeći: {sljedeci}</button>}
        <span>· Ponuda br. {p.broj}</span>
      </div>
      <div className="row muted">
        <span>Investitor: {inv ? <a onClick={() => otvoriInv(inv.id)}>{inv.ime}</a> : '—'}</span>
        <select value={p.investitorId || ''} onChange={(e) => set((k) => (k.investitorId = e.target.value))}><option value="">(promijeni investitora)</option>{investitori.map((i) => <option key={i.id} value={i.id}>{i.ime}</option>)}</select>
        <span>Nositelj:</span>
        <select value={p.nositelj} onChange={(e) => potvrdiUred(s.fakturirano, p.nositelj, e.target.value) && set((k) => (k.nositelj = e.target.value))}>{UREDI.map((u) => <option key={u}>{u}</option>)}</select>
      </div>
      <LokacijaProjekta p={p} ponude={ponude} set={set} />
      <div className="tabs"><button className={tab === 'faze' ? 'tab on' : 'tab'} onClick={() => setTab('faze')}>Faze i zadaci</button><button className={tab === 'naplata' ? 'tab on' : 'tab'} onClick={() => setTab('naplata')}>Naplata</button><button className={tab === 'zadatak' ? 'tab on' : 'tab'} onClick={() => setTab('zadatak')}>Projektni zadatak</button></div>
      {tab === 'zadatak' ? <ZadatakProjekta p={p} set={set} otvoriAnalizu={otvoriAnalizu} /> : tab === 'faze' ? <Faze p={p} set={set} suradnici={suradnici} ponude={ponude} investitori={investitori} otvoriPonudu={otvoriPonudu} /> : <Naplata p={p} s={s} set={set} suradnici={suradnici} />}
      <h3>Napomena</h3>
      <textarea key={p.napomena} defaultValue={p.napomena} onBlur={(e) => e.target.value !== p.napomena && set((k) => (k.napomena = e.target.value))} rows={3} />
      <Povijest dokument={p.id} />
      {podjela && <Podjela p={p} sviProjekti={sviProjekti} gotovo={natrag} odustani={() => setPodjela(false)} />}
      <div className="row"><span className="sp" />
        {!podjela && <button onClick={() => setPodjela(true)}>Podijeli na više projekata…</button>}
        <select className="nova-faza" aria-label="Pripoji drugom projektu" value="" onChange={(e) => pripojiProjektu(e.target.value)}><option value="">Pripoji drugom projektu…</option>{[...drugi.filter(isti), ...drugi.filter((x) => !isti(x))].map((x) => <option key={x.id} value={x.id}>{oznakaP(x)} · {x.naziv}</option>)}</select>
        <button className="opasno" onClick={obrisiProjekt}>Obriši projekt</button></div>
    </>
  );
}

function Faze({ p, set, suradnici, ponude, investitori, otvoriPonudu }) {
  const [novi, setNovi] = useState({});
  const zadaci = p.zadaci || [];
  const ukloni = (f) => {
    const izdano = f.obroci.filter((o) => o.status !== 'nije').length;
    const upoz = izdano ? '\n\nPažnja: ova faza ima ' + izdano + ' fakturiranih obroka i oni će nestati iz zbroja naplate.' : '';
    if (!confirm('Ukloniti fazu ' + f.oznaka + ' · ' + f.naziv + ' (' + eur(f.iznos) + ') iz projekta?' + upoz)) return;
    set((k) => { k.faze = k.faze.filter((x) => x.id !== f.id); k.zadaci = (k.zadaci || []).filter((t) => t.faza !== f.id); });
  };
  return <>{p.faze.map((f, fi) => {
    const z = zadaci.filter((t) => t.faza === f.id);
    const pct = z.length ? Math.round((z.filter((t) => t.gotovo).length / z.length) * 100) : f.status === 3 ? 100 : 0;
    return (
      <div className="card" key={f.id}>
        <div className="row">
          <b>{f.oznaka} · {f.naziv}</b>{f.pravilnik && <span className="muted small">Pravilnik {f.pravilnik}</span>}<span className="sp" />
          <select value={f.status} onChange={(e) => set((k) => (k.faze[fi].status = +e.target.value))} className={'st' + f.status}>{STATUS_IZRADE.map((l, i) => <option key={i} value={i}>{l}</option>)}</select>
          <label className="small">Rok <input type="date" value={f.rok || ''} onChange={(e) => set((k) => (k.faze[fi].rok = e.target.value))} /></label>
          <button className="x" title="Ukloni fazu iz projekta" onClick={() => ukloni(f)}>Ukloni</button>
        </div>
        <div className="row small muted"><div className="bar"><i style={{ width: pct + '%' }} /></div>{pct} % dovršeno</div>
        <div className="small"><span className="muted">Suradnici:</span><SuradniciFaze f={f} fi={fi} set={set} suradnici={suradnici} /></div>
        <ul className="tasks">{z.map((t) => (
          <li key={t.id}><label><input type="checkbox" checked={!!t.gotovo} onChange={() => set((k) => { const x = k.zadaci.find((y) => y.id === t.id); x.gotovo = !x.gotovo; })} /> <span className={t.gotovo ? 'done' : ''}>{t.tekst}</span></label>
            <button className="x" onClick={() => set((k) => (k.zadaci = k.zadaci.filter((y) => y.id !== t.id)))}>×</button></li>))}</ul>
        <form className="row" onSubmit={(e) => { e.preventDefault(); const t = (novi[f.id] || '').trim(); if (!t) return; set((k) => { k.zadaci = [...(k.zadaci || []), { id: uid(), faza: f.id, tekst: t, gotovo: false }]; }); setNovi({ ...novi, [f.id]: '' }); }}>
          <input placeholder="Novi zadatak…" value={novi[f.id] || ''} onChange={(e) => setNovi({ ...novi, [f.id]: e.target.value })} /><button>Dodaj</button>
        </form>
      </div>
    );
  })}
  {(ponude || []).filter((x) => x.vrsta && x.projektId === p.id).map((x) => <DodatnaUProjektu key={x.id} po={x} p={p} statusi={STATUS_PONUDE} otvoriPonudu={otvoriPonudu} />)}
  <NovaFaza p={p} set={set} novaPonuda={(v) => { if (!ponude) return; const x = novaDodatna(ponude, v, p.nositelj, p, investitori); const id = idPonude(ponude, x.broj); spremi('ponude', id, x).then(() => otvoriPonudu(id)).catch((e) => alert('Ponuda nije napravljena: ' + e.message)); }} />
  </>;
}

function NovaFaza({ p, set, novaPonuda }) {
  const [d, setD] = useState(null);
  const odaberi = (o) => {
    if (DODATNO[o]) return novaPonuda(o);
    setD(FAZE[o] ? { oznaka: o, naziv: FAZE[o][0], iznos: '' } : { druga: true, oznaka: '', naziv: '', iznos: '' });
  };
  if (!d) return (
    <select className="nova-faza" aria-label="Dodaj fazu" value="" onChange={(e) => e.target.value && odaberi(e.target.value)}>
      <option value="">+ Dodaj fazu…</option>
      {Object.keys(FAZE).map((o) => <option key={o} value={o}>{o} · {FAZE[o][0]}</option>)}
      {Object.entries(DODATNO).map(([v, x]) => <option key={v} value={v}>{x.oznaka} · {x.naziv} (nova ponuda)</option>)}
      <option value="X">Druga faza…</option>
    </select>
  );
  const dodaj = () => {
    const iznos = +d.iznos, oznaka = d.oznaka.trim();
    if (!oznaka || !d.naziv || !(iznos > 0)) return alert('Upišite oznaku, naziv i iznos faze.');
    const f = { id: p.id + 'f' + uid(), oznaka, naziv: d.naziv, pravilnik: FAZE[oznaka] ? FAZE[oznaka][1] : '', iznos, status: 0, rok: '', suradnici: [], obroci: obrociIzDinamike(oznaka, iznos) };
    set((k) => { k.faze.push(f); k.faze.sort((a, b) => a.oznaka.localeCompare(b.oznaka, 'hr')); });
    setD(null);
  };
  return (
    <div className="card form">
      <b>Nova faza{d.druga ? '' : ' · ' + d.oznaka}</b>
      {d.druga && <label><span>Oznaka (npr. F)</span><input value={d.oznaka} onChange={(e) => setD({ ...d, oznaka: e.target.value })} /></label>}
      <label><span>Naziv</span><input value={d.naziv} onChange={(e) => setD({ ...d, naziv: e.target.value })} /></label>
      <label><span>Iznos (€)</span><input type="number" step="0.01" value={d.iznos} onChange={(e) => setD({ ...d, iznos: e.target.value })} /></label>
      <p className="muted small">Obroci se stvaraju prema uobičajenoj dinamici (A 75/25, B 50/30/20, C 60/40, D i E 60/40, ostalo 50/50). Mijenjate ih u kartici Naplata.</p>
      <div className="row"><button className="primary" onClick={dodaj}>Dodaj fazu</button><button onClick={() => setD(null)}>Odustani</button></div>
    </div>
  );
}

const normStruka = (t) => { t = (t || '').toLowerCase(); return t === 'vio' ? 'vik' : t; };

function SuradniciFaze({ f, fi, set, suradnici }) {
  const lista = f.suradnici || [];
  const odaberi = (xi, id) => set((k) => {
    const r = k.faze[fi].suradnici[xi]; const sur = suradnici.find((y) => y.id === id);
    r.suradnikId = id || '';
    if (sur) { r.struka = sur.struka; const c = vazeca(sur); if (!(+r.iznos > 0) && c && c.pausal) r.iznos = c.pausal; }
  });
  const dodaj = (val) => {
    if (!val) return;
    if (val === '__novo') { const st = prompt('Struka (npr. Geodezija):'); if (st) set((k) => (k.faze[fi].suradnici = [...(k.faze[fi].suradnici || []), { struka: st, iznos: 0, suradnikId: '' }])); return; }
    const sur = suradnici.find((y) => y.id === val); const c = vazeca(sur) || {};
    set((k) => (k.faze[fi].suradnici = [...(k.faze[fi].suradnici || []), { struka: sur.struka, suradnikId: sur.id, iznos: c.pausal || 0 }]));
  };
  return (
    <div>
      {lista.map((x, xi) => {
        const opcije = suradnici.filter((y) => normStruka(y.struka) === normStruka(x.struka));
        return (
          <div key={xi + '-' + (x.suradnikId || '') + '-' + x.iznos} className="row small" style={{ margin: '3px 0' }}>
            <span style={{ minWidth: 80 }}>{x.struka}</span>
            <select value={x.suradnikId || ''} onChange={(e) => odaberi(xi, e.target.value)} className={x.suradnikId ? '' : 'nije-odabran'}>
              <option value="">— odaberite suradnika —</option>
              {(opcije.length ? opcije : suradnici).map((y) => <option key={y.id} value={y.id}>{opcije.length ? y.naziv : y.struka + ' · ' + y.naziv}</option>)}
            </select>
            <input className="num" type="number" step="0.01" defaultValue={x.iznos} onBlur={(e) => +e.target.value !== x.iznos && set((k) => (k.faze[fi].suradnici[xi].iznos = +e.target.value))} /> €
            <button className="x" title="Ukloni suradnika iz faze" onClick={() => set((k) => k.faze[fi].suradnici.splice(xi, 1))}>×</button>
          </div>
        );
      })}
      <select value="" onChange={(e) => dodaj(e.target.value)} className="small dodaj">
        <option value="">+ dodaj suradnika…</option>
        {suradnici.map((y) => <option key={y.id} value={y.id}>{y.struka} · {y.naziv}</option>)}
        <option value="__novo">Druga struka (bez suradnika s popisa)</option>
      </select>
    </div>
  );
}

const zbrojiFazu = (f) => { f.iznos = Math.round(f.obroci.reduce((a, o) => a + (+o.iznos || 0), 0) * 100) / 100; };

function Naplata({ p, s, set, suradnici }) {
  // faze iz pripojenog projekta imaju svoju ponudu
  const izDruge = (f) => !f.mjesecno && !f.dodatno && !!f.izProjekta && f.ponudaBroj !== p.broj, izGlavne = (f) => !f.mjesecno && !f.dodatno && !izDruge(f);
  const racuni = p.faze.flatMap((f) => f.obroci.filter((o) => o.racun).map((o) => ({ f, o })));
  // kasnija ponuda u istom projektu može imati drugi ured koji fakturira
  const uredGrupe = (je) => {
    const l = p.faze.filter(je), ured = uredFaze(p, l[0]);
    return <label className="small">· fakturira <select aria-label="Ured koji fakturira" value={ured} onChange={(e) => potvrdiUred(zbroj({ faze: l }).fakturirano, ured, e.target.value) && set((k) => k.faze.filter(je).forEach((f) => (f.nositelj = e.target.value)))}>{UREDI.map((u) => <option key={u}>{u}</option>)}</select></label>;
  };
  return (
    <>
      <div className="kpis">
        <Kpi l={p.faze.some((f) => f.mjesecno || f.dodatno) ? 'Ugovoreno ukupno' : 'Prihvaćeno (ponuda)'} v={s.ugovoreno} />
        <Kpi l="Fakturirano" v={s.fakturirano} />
        <Kpi l="Naplaćeno" v={s.naplaceno} />
        <Kpi l="Preostalo" v={s.preostalo} />
      </div>
      <h3>Ponude i računi</h3>
      <table><tbody>
        {(p.faze.length === 0 || p.faze.some(izGlavne)) && <tr><td>Ponuda</td><td>br. {p.broj}</td><td>Prihvaćena</td><td className="r">{eur(zbroj({ faze: p.faze.filter(izGlavne) }).ugovoreno)}</td></tr>}
        {[...new Set(p.faze.filter(izDruge).map((f) => f.ponudaBroj))].map((b) => <tr key={'pon' + b}><td>Ponuda</td><td>{b ? 'br. ' + b : 'bez ponude'} {uredGrupe((f) => izDruge(f) && f.ponudaBroj === b)}</td><td>Prihvaćena</td><td className="r">{eur(zbroj({ faze: p.faze.filter((f) => izDruge(f) && f.ponudaBroj === b) }).ugovoreno)}</td></tr>)}
        {[...new Set(p.faze.filter((f) => f.dodatno).map((f) => f.ponudaBroj))].map((b) => <tr key={'int' + b}><td>Interijer</td><td>{b ? 'br. ' + b : 'bez ponude'} {uredGrupe((f) => f.dodatno && f.ponudaBroj === b)}</td><td>Prihvaćena</td><td className="r">{eur(zbroj({ faze: p.faze.filter((f) => f.dodatno && f.ponudaBroj === b) }).ugovoreno)}</td></tr>)}
        {p.faze.filter((f) => f.mjesecno).map((f) => <tr key={f.id}><td>Nadzor</td><td>{f.ponudaBroj ? 'br. ' + f.ponudaBroj + ' · ' : ''}{f.naziv} · {eur(f.mjesecno.cijena)} mjesečno</td><td>{f.status === 3 ? 'Završen' : 'Predviđeno'}</td><td className="r">{eur(f.iznos)}</td></tr>)}
        {racuni.map(({ f, o }) => <tr key={o.id}><td>Račun</td><td>{o.racun} · {f.oznaka} {o.opis}</td><td><span className={'pill ' + o.status}>{STATUS_RATE[o.status]}</span></td><td className="r">{eur(o.iznos)}</td></tr>)}
      </tbody></table>
      <h3>Plan obroka</h3>
      <p className="muted small">Promjene statusa i fakturiranih iznosa traže potvrdu i bilježe se u povijest na dnu projekta.</p>
      <table><thead><tr><th>Faza</th><th>Obrok</th><th className="r">Iznos</th><th>Broj računa</th><th>Status</th></tr></thead>
        <tbody>{p.faze.map((f, fi) => f.mjesecno ? null : f.obroci.map((o, oi) => (
          <tr key={o.id}><td>{oi === 0 ? <b>{f.oznaka}</b> : ''}</td><td>{o.opis}</td>
            <td className="r"><IznosObroka o={o} promijeni={(v) => set((k) => { k.faze[fi].obroci[oi].iznos = v; zbrojiFazu(k.faze[fi]); })} /></td>
            <td><BrojRacuna o={o} promijeni={(v) => set((k) => (k.faze[fi].obroci[oi].racun = v))} /></td>
            <td><StatusObroka o={o} promijeni={(v) => set((k) => (k.faze[fi].obroci[oi].status = v))} />
              <button className="x" title="Obriši obrok" onClick={() => confirm('Obrisati obrok „' + o.opis + '” (' + eur(o.iznos) + ')?' + (o.status !== 'nije' ? '\n\nPažnja: obrok je već fakturiran (' + STATUS_RATE[o.status] + (o.racun ? ', račun ' + o.racun : '') + ') i nestat će iz zbroja.' : '')) && set((k) => { k.faze[fi].obroci.splice(oi, 1); zbrojiFazu(k.faze[fi]); })}>×</button></td></tr>)).concat(
          <tr key={f.id + 'add'}><td /><td colSpan={4}><button className="link-btn small" onClick={() => { const opis = prompt('Opis obroka (npr. 3. obrok · Po ishođenju GD):'); if (!opis) return; const iz = +String(prompt('Iznos (€):') || '').replace(',', '.'); if (!(iz > 0)) return; set((k) => { k.faze[fi].obroci.push({ id: uid(), opis, iznos: iz, status: 'nije', racun: '' }); zbrojiFazu(k.faze[fi]); }); }}>+ obrok u fazi {f.oznaka}</button></td></tr>))}</tbody></table>
      <Nadzori p={p} set={set} />
      <h3>Raspodjela: nama / suradnicima</h3>
      <table><thead><tr><th>Faza</th><th className="r">Iznos faze</th><th>Suradnici</th><th className="r">Suradnicima</th><th className="r">Nama</th><th className="r">Fakturirano</th></tr></thead>
        <tbody>{p.faze.map((f, fi) => (
          <tr key={f.id}><td>{f.oznaka} · {f.naziv}</td><td className="r">{eur(f.iznos)}</td>
            <td><SuradniciFaze f={f} fi={fi} set={set} suradnici={suradnici} /></td>
            <td className="r">{eur(surFaze(f))}</td><td className="r">{eur(f.iznos - surFaze(f))}</td><td className="r">{eur(fakturiranoFaze(f))}</td></tr>))}
          <tr className="tot"><td>Ukupno</td><td className="r">{eur(s.ugovoreno)}</td><td /><td className="r">{eur(s.suradnici)}</td><td className="r">{eur(s.ugovoreno - s.suradnici)}</td><td className="r">{eur(s.fakturirano)}</td></tr></tbody></table>
    </>
  );
}

const POLJA = [['ime', 'Ime / naziv'], ['vrsta', 'Vrsta'], ['oib', 'OIB'], ['adresa', 'Adresa'], ['kontakt', 'Kontakt osoba'], ['email', 'E-mail'], ['tel', 'Telefon'], ['iban', 'IBAN'], ['napomena', 'Napomena']];

// Uvoz podataka investitora iz JSON datoteke {id: {ime, vrsta, oib, ...}}; prazna polja se dopunjuju, ime se zamjenjuje
async function uveziInvestitore(file, investitori) {
  const d = JSON.parse(await file.text());
  let n = 0;
  for (const i of investitori) {
    const x = d[i.id]; if (!x) continue;
    const novo = { ...i };
    for (const [k, v] of Object.entries(x)) { if (!v) continue; if (k === 'ime' || k === 'vrsta' || !i[k]) novo[k] = v; else if (k === 'napomena' && !String(i[k]).includes(v)) novo[k] = i[k] + ' ' + v; }
    const { id, ...r } = novo; await spremi('investitori', i.id, r); n++;
  }
  return n;
}

function Investitori({ investitori, projekti, otvori }) {
  const dodaj = () => { const ime = prompt('Ime investitora:'); if (!ime) return; const id = 'i-' + uid(); spremi('investitori', id, { ime, vrsta: 'Fizička osoba', oib: '', adresa: '', kontakt: '', email: '', tel: '', iban: '', napomena: '' }).then(() => otvori(id)); };
  return (
    <>
      <div className="row"><h1>Investitori</h1><span className="sp" />
        <label className="btn-file">Uvezi podatke iz datoteke<input type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) uveziInvestitore(f, investitori).then((n) => alert('Dopunjeno investitora: ' + n)).catch((er) => alert('Greška: ' + er.message)); }} /></label>
        <button onClick={dodaj}>+ Novi investitor</button></div>
      <table><thead><tr><th>Ime</th><th>Vrsta</th><th>Projekti</th><th className="r">Ugovoreno</th></tr></thead>
        <tbody>{investitori.map((i) => { const l = projekti.filter((p) => p.investitorId === i.id); return <tr key={i.id} className="link" onClick={() => otvori(i.id)}><td>{i.ime}</td><td>{i.vrsta}</td><td>{l.map((p) => p.brojProjekta || 'pon. ' + p.broj).join(', ')}</td><td className="r">{eur(l.reduce((a, p) => a + zbroj(p).ugovoreno, 0))}</td></tr>; })}</tbody></table>
    </>
  );
}

function Investitor({ i, projekti, otvoriProjekt, natrag }) {
  const [d, setD] = useState(i);
  const [ok, setOk] = useState(false);
  useEffect(() => setD(i), [i]);
  return (
    <>
      <button className="link-btn" onClick={natrag}>← Investitori</button>
      <h1>{i.ime}</h1>
      <div className="card form">
        {POLJA.map(([k, l]) => <label key={k}><span>{l}</span>{k === 'vrsta' ? <select value={d.vrsta} onChange={(e) => setD({ ...d, vrsta: e.target.value })}><option>Fizička osoba</option><option>Pravna osoba</option></select> : <input value={d[k] || ''} onChange={(e) => { setD({ ...d, [k]: e.target.value }); setOk(false); }} />}</label>)}
        <div className="row"><button className="primary" onClick={() => spremiInvestitora(d).then(() => setOk(true))}>Spremi</button>{ok && <span className="muted">Spremljeno.</span>}
          <span className="sp" />{projekti.length === 0 && <button onClick={() => confirm('Obrisati investitora?') && obrisi('investitori', i.id).then(natrag)}>Obriši</button>}</div>
      </div>
      <h3>Projekti</h3>
      <table><tbody>{projekti.map((p) => <tr key={p.id} className="link" onClick={() => otvoriProjekt(p.id)}><td>{oznakaP(p)} · {p.naziv}</td><td className="r">{eur(zbroj(p).ugovoreno)}</td><td className="r">naplaćeno {eur(zbroj(p).naplaceno)}</td></tr>)}</tbody></table>
    </>
  );
}

function NoviProjekt({ investitori, projekti, gotovo }) {
  const [d, setD] = useState({ brojProjekta: sljedeciBrojProjekta(projekti, UREDI[0]), broj: '', naziv: '', nositelj: UREDI[0], investitorId: '', iznosi: { A: '', B: '', C: '', D: '', E: '' } });
  const spremiNovi = () => {
    if (!d.naziv) return alert('Upišite naziv projekta.');
    const z = zauzetBroj(projekti, d.brojProjekta);
    if (z) return alert('Broj ' + d.brojProjekta + ' već ima projekt „' + z.naziv + '”.');
    const id = 'p' + (d.brojProjekta || d.broj || 'novi').replace(/\W+/g, '_') + '_' + uid();
    const faze = Object.entries(d.iznosi).filter(([, v]) => +v > 0).map(([o, v]) => ({ id: id + o, oznaka: o, naziv: FAZE[o][0], pravilnik: FAZE[o][1], iznos: +v, status: 0, rok: '', suradnici: [], obroci: obrociIzDinamike(o, +v) }));
    spremi('projekti', id, { brojProjekta: d.brojProjekta, broj: d.broj, naziv: d.naziv, vrsta: 'projektiranje', nositelj: d.nositelj, investitorId: d.investitorId, napomena: '', faze, zadaci: [] }).then(() => gotovo(id));
  };
  return (
    <>
      <h1>Novi projekt</h1>
      <div className="card form">
        <label><span>Broj projekta</span><input value={d.brojProjekta} onChange={(e) => setD({ ...d, brojProjekta: e.target.value })} /></label>
        <label><span>Broj ponude</span><input placeholder="npr. 270/2026" value={d.broj} onChange={(e) => setD({ ...d, broj: e.target.value })} /></label>
        <label><span>Naziv</span><input value={d.naziv} onChange={(e) => setD({ ...d, naziv: e.target.value })} /></label>
        <label><span>Nositelj</span><select value={d.nositelj} onChange={(e) => setD({ ...d, nositelj: e.target.value, brojProjekta: d.brojProjekta === sljedeciBrojProjekta(projekti, d.nositelj) ? sljedeciBrojProjekta(projekti, e.target.value) : d.brojProjekta })}>{UREDI.map((u) => <option key={u}>{u}</option>)}</select></label>
        <label><span>Investitor</span><select value={d.investitorId} onChange={(e) => setD({ ...d, investitorId: e.target.value })}><option value="">—</option>{investitori.map((i) => <option key={i.id} value={i.id}>{i.ime}</option>)}</select></label>
        {Object.keys(FAZE).map((o) => <label key={o}><span>{o} · {FAZE[o][0]} (€)</span><input type="number" value={d.iznosi[o]} onChange={(e) => setD({ ...d, iznosi: { ...d.iznosi, [o]: e.target.value } })} /></label>)}
        <p className="muted small">Obroci se stvaraju prema uobičajenoj dinamici iz ponuda (A 75/25, B 50/30/20, C 60/40, D i E 60/40). Iznose obroka možete poslije promijeniti u kartici Naplata.</p>
        <button className="primary" onClick={spremiNovi}>Spremi projekt</button>
      </div>
    </>
  );
}
