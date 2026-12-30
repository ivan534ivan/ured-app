import { useEffect, useState } from 'react';
import { pratiPovijest, pratiDokument, spremi } from './firebase.js';
import { eur, STATUS_RATE, zbroj, dioUreda } from './calc.js';
import { stanjeObroka, usporediStanja } from './povijest.js';
import { UREDI } from './config.js';

// ---------- izmjene fakturiranih stavki traže potvrdu ----------
const racun = (o) => (o.racun ? 'račun ' + o.racun : 'broj računa nije upisan');
export const potvrdiUred = (fakturirano, stari, novi) => stari === novi || !(fakturirano > 0) || confirm('Već je fakturirano ' + eur(fakturirano) + '. Ako umjesto ureda ' + stari + ' odaberete ' + novi + ', taj iznos prelazi u zbroj drugog ureda. Nastaviti?');

export function IznosObroka({ o, promijeni }) {
  const kraj = (e) => {
    const v = Math.round(+e.target.value * 100) / 100, vrati = () => (e.target.value = o.iznos);
    if (v === o.iznos) return;
    if (e.target.value.trim() === '' || !Number.isFinite(v)) return vrati();
    if (o.status !== 'nije' && !confirm('„' + o.opis + '” već je fakturirano (' + racun(o) + '). Promijeniti iznos ' + eur(o.iznos) + ' u ' + eur(v) + '?')) return vrati();
    promijeni(v);
  };
  return <input className="num" type="number" step="0.01" aria-label={'Iznos: ' + o.opis} key={o.iznos} defaultValue={o.iznos} onBlur={kraj} />;
}
export function BrojRacuna({ o, promijeni }) {
  const kraj = (e) => {
    const v = e.target.value.trim(), staro = o.racun || '';
    if (v === staro) return;
    if (staro && o.status !== 'nije' && !confirm('Promijeniti broj računa „' + staro + '” u „' + (v || 'prazno') + '”?')) return void (e.target.value = staro);
    promijeni(v);
  };
  return <input key={o.racun || ''} defaultValue={o.racun} placeholder="—" aria-label={'Broj računa: ' + o.opis} onBlur={kraj} />;
}
const RED = ['nije', 'izdano', 'placeno'];
export function StatusObroka({ o, promijeni }) {
  const odaberi = (v) => {
    if (v === o.status) return;
    const natrag = RED.indexOf(v) < RED.indexOf(o.status);
    if (confirm((natrag ? 'Pažnja, status se vraća unatrag.\n\n' : '') + '„' + o.opis + '”, ' + eur(o.iznos) + ', ' + racun(o) + '\n\nPromijeniti „' + STATUS_RATE[o.status] + '” u „' + STATUS_RATE[v] + '”?')) promijeni(v);
  };
  return <select className={'pill ' + o.status} value={o.status} aria-label={'Status: ' + o.opis} onChange={(e) => odaberi(e.target.value)}>{RED.map((k) => <option key={k} value={k}>{STATUS_RATE[k]}</option>)}</select>;
}

// ---------- povijest promjena ----------
const kada = (v) => (v ? new Date(v).toLocaleString('hr-HR', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
const osoba = (m) => { const x = String(m || '').split('@')[0]; return x ? x[0].toUpperCase() + x.slice(1) : '—'; };

export function Povijest({ dokument, otvoreno = false }) {
  const [vidi, setVidi] = useState(otvoreno);
  const [l, setL] = useState(null);
  const [greska, setGreska] = useState('');
  useEffect(() => (vidi ? pratiPovijest(dokument, setL, (e) => setGreska(e.message)) : undefined), [vidi, dokument]);
  const sadrzaj = greska ? <p className="err">Povijest nije dostupna: {greska}</p> : !l ? <p className="muted">Učitavanje…</p> : l.length === 0 ? <p className="muted">Još nema zabilježenih promjena.</p> : (
    <table className="povijest"><thead><tr><th>Kada</th><th>Tko</th>{!dokument && <th>Gdje</th>}<th>Promjena</th></tr></thead>
      <tbody>{l.map((z) => <tr key={z.id}><td>{kada(z.vrijeme)}</td><td>{osoba(z.tko)}</td>{!dokument && <td>{z.naziv}</td>}<td>{z.promjene.map((x, i) => <div key={i}>{x.opis}: <span className="muted">{x.staro}</span> → <b>{x.novo}</b></div>)}</td></tr>)}</tbody></table>);
  if (otvoreno) return sadrzaj;
  return <details className="card" onToggle={(e) => setVidi(e.currentTarget.open)}><summary><b>Povijest promjena</b> <span className="muted">tko je i kada mijenjao iznose i statuse</span></summary>{vidi && sadrzaj}</details>;
}

// ---------- kontrolni zbrojevi ----------
export function Kontrola({ projekti, user }) {
  const [z, setZ] = useState(undefined);
  const [poruka, setPoruka] = useState('');
  useEffect(() => pratiDokument('kontrola', 'zadnja', setZ, (e) => setPoruka('Greška: ' + e.message)), []);
  const aktivni = projekti.filter((p) => !p.obrisano);
  const redci = UREDI.map((u) => { const l = aktivni.map((p) => dioUreda(p, u)), s = l.map(zbroj); const sum = (k) => s.reduce((a, x) => a + x[k], 0); return { u, ugovoreno: sum('ugovoreno'), fakturirano: sum('fakturirano'), naplaceno: sum('naplaceno'), racuna: l.flatMap((p) => p.faze.flatMap((f) => f.obroci)).filter((o) => o.status !== 'nije').length }; });
  const razlike = z ? usporediStanja(z.stavke, stanjeObroka(projekti)) : [];
  const fakt = razlike.filter((r) => r.fakturirano);
  const zapamti = () => { if (z && razlike.length && !confirm('Razlike od zadnjeg zapamćenog stanja (' + razlike.length + ') više se neće prikazivati. Zapamtiti sadašnje stanje kao ispravno?')) return;
    spremi('kontrola', 'zadnja', { ...(z?.verzija ? { verzija: z.verzija } : {}), vrijeme: new Date().toISOString(), tko: user?.email || '', stavke: stanjeObroka(projekti) }).then(() => setPoruka('Stanje je zapamćeno.')).catch((e) => setPoruka('Nije zapamćeno: ' + e.message)); };
  return (
    <>
      <h2>Kontrola iznosa</h2>
      <p className="muted">Prije nove verzije aplikacije zapamtite provjereno stanje. Nakon nje ovdje vidite je li se promijenio ijedan iznos, status ili broj računa.</p>
      <table><thead><tr><th>Ured</th><th className="r">Ugovoreno</th><th className="r">Fakturirano</th><th className="r">Naplaćeno</th><th className="r">Fakturiranih obroka</th></tr></thead>
        <tbody>{redci.map((r) => <tr key={r.u}><td>{r.u}</td><td className="r">{eur(r.ugovoreno)}</td><td className="r">{eur(r.fakturirano)}</td><td className="r">{eur(r.naplaceno)}</td><td className="r">{r.racuna}</td></tr>)}</tbody></table>
      <div className="card" role="status">
        {z === undefined ? <span className="muted">Učitavanje…</span> : z === null ? <span>Stanje još nije zapamćeno.</span> : <>
          <b>{razlike.length === 0 ? 'Sve je jednako kao u zapamćenom stanju.' : fakt.length === 0 ? 'Fakturirani iznosi su nepromijenjeni.' : 'Promijenjeno fakturiranih stavki: ' + fakt.length + '.'}</b> <span className="muted">Zapamćeno: {osoba(z.tko)}, {kada(z.vrijeme)}{razlike.length > 0 ? ' · ukupno razlika: ' + razlike.length : ''}</span>
          {razlike.length > 0 && <table className="povijest"><tbody>{[...fakt, ...razlike.filter((r) => !r.fakturirano)].map((r, i) => <tr key={i}><td>{r.p}</td><td>{r.opis}</td><td><span className="muted">{r.staro}</span> → <b>{r.novo}</b></td></tr>)}</tbody></table>}</>}
        <div className="row"><button disabled={z === undefined} onClick={zapamti}>Zapamti sadašnje stanje</button><span className="muted">{poruka}</span></div>
      </div>
    </>
  );
}

// ---------- tjedni podsjetnik za sigurnosnu kopiju ----------
export const kopijaKasni = (kopija, sada = Date.now()) => kopija !== undefined && !(kopija && sada - new Date(kopija.vrijeme).getTime() < 7 * 864e5);
export const zadnjaKopija = (kopija) => (kopija ? 'Zadnja kopija: ' + osoba(kopija.tko) + ', ' + kada(kopija.vrijeme) + '.' : kopija === null ? 'Još nije zabilježena nijedna kopija.' : '');
export function PodsjetnikKopije({ kopija, izvoz }) {
  if (!kopijaKasni(kopija)) return null;
  return <div className="card row podsjetnik" role="status"><span><b>Vrijeme je za tjednu sigurnosnu kopiju.</b> <span className="muted">{zadnjaKopija(kopija)} Datoteku spremite na disk ureda.</span></span><span className="sp" /><button className="primary" onClick={izvoz}>Preuzmi kopiju</button></div>;
}
