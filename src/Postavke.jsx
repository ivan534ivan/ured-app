import { useState } from 'react';
import { spremi, spremiZajedno, postaviPolje } from './firebase.js';
import { Povijest, Kontrola, zadnjaKopija } from './Zastita.jsx';
import { oznakaP, eur, zbroj } from './calc.js';
import { odvoji } from './pripoji.js';

const SLOTOVI = [['ivan', 'Potpis – Ivan Petričec'], ['marko', 'Potpis – Marko Paliska'], ['pecatAksilap', 'Pečat – Aksilap534'], ['pecatBokalab', 'Pečat – Studio Bokalab']];

// Slika se smanji i sprema u bazu (zaštićeno prijavom), ne u javne datoteke aplikacije.
const ucitaj = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => {
    const max = 600, k = Math.min(1, max / img.width), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/png'));
  }; img.onerror = rej; img.src = r.result; };
  r.onerror = rej; r.readAsDataURL(file);
});

export function Postavke({ user, sviProjekti = [], potpisi, izvoz, kopija, obrisani = [], ponude = [], zauzeti = [] }) {
  const [poruka, setPoruka] = useState('');
  const postavi = async (k, file) => {
    if (!file) return;
    try { const data = await ucitaj(file); await postaviPolje('postavke', 'potpisi', k, data); setPoruka('Spremljeno.'); }
    catch (e) { setPoruka('Greška: ' + e.message); }
  };
  // broj obrisanog projekta mogao je u međuvremenu dobiti drugi projekt
  const vrati = ({ id, obrisano, ...x }) => { const zauzet = x.brojProjekta && zauzeti.includes(x.brojProjekta);
    return spremi('projekti', id, zauzet ? { ...x, brojProjekta: '' } : x).then(() => setPoruka('Projekt je vraćen.' + (zauzet ? ' Broj ' + x.brojProjekta + ' je zauzet, pa mu dodijelite novi.' : ''))).catch((e) => setPoruka('Greška: ' + e.message)); };
  const naOdvajanje = (p) => Promise.resolve().then(() => spremiZajedno(odvoji(p, sviProjekti.find((x) => x.id === p.pripojenU), ponude))).then(() => setPoruka('Projekt je ponovno zaseban.')).catch((e) => setPoruka('Greška: ' + e.message));
  const zauvijek = async (p) => {
    if (!confirm('Trajno obrisati „' + p.naziv + '”? Podaci o naplati i zadacima ne mogu se vratiti.')) return;
    try {
      await spremiZajedno([...ponude.filter((x) => x.projektId === p.id).map(({ id, ...po }) => ({ kolekcija: 'ponude', id, podaci: { ...po, projektId: '' } })),
        { kolekcija: 'projekti', id: p.id, brisi: true, verzija: p.verzija }]); setPoruka('Projekt je trajno obrisan.');
    } catch (e) { setPoruka('Greška: ' + e.message); }
  };
  const ukloni = (k) => postaviPolje('postavke', 'potpisi', k, undefined).catch((e) => setPoruka('Greška: ' + e.message));
  return (
    <>
      <h1>Postavke</h1>
      <h2>Potpisi i pečati za ponude</h2>
      <p className="muted">Slike se spremaju u bazu i vide ih samo prijavljeni korisnici. Najbolje su PNG ili JPG skenovi na bijeloj ili prozirnoj podlozi.</p>
      <div className="slotovi">{SLOTOVI.map(([k, l]) => (
        <div className="card" key={k}>
          <b>{l}</b>
          <div className="slot">{potpisi?.[k] ? <img src={potpisi[k]} alt={l} /> : <span className="muted small">nije dodano</span>}</div>
          <div className="row"><label className="upload">Odaberi sliku<input type="file" accept="image/*" onChange={(e) => postavi(k, e.target.files[0])} /></label>{potpisi?.[k] && <button onClick={() => ukloni(k)}>Ukloni</button>}</div>
        </div>))}
      </div>
      <p className="muted">{poruka}</p>
      <h2>Obrisani i pripojeni projekti</h2>
      {obrisani.length === 0 ? <p className="muted">Nema ih.</p> :
        <table><tbody>{obrisani.map((p) => <tr key={p.id}><td><b>{oznakaP(p)}</b> · {p.naziv}<div className="muted small">{p.pripojenU ? 'pripojeno projektu ' + (sviProjekti.find((x) => x.id === p.pripojenU)?.naziv || '—') : 'obrisano'} {new Date(p.obrisano).toLocaleDateString('hr-HR')}</div></td><td className="r">{p.pripojenU ? '' : eur(zbroj(p).ugovoreno)}</td><td className="r">{p.pripojenU ? <button onClick={() => naOdvajanje(p)}>Odvoji</button> : <><button onClick={() => vrati(p)}>Vrati</button> <button className="opasno" onClick={() => zauvijek(p)}>Trajno obriši</button></>}</td></tr>)}</tbody></table>}
      <Kontrola projekti={sviProjekti} user={user} />
      <h2>Povijest promjena</h2>
      <p className="muted">Zadnjih 100 promjena iznosa, statusa i cijena. Povijest jednog projekta ili ponude vidite na dnu njihove stranice.</p>
      <Povijest otvoreno />
      <h2>Sigurnosna kopija</h2>
      <p className="muted">Preuzima sve podatke (projekti, investitori, suradnici, ponude, analize i povijest promjena) u jednu datoteku. Spremite je jednom tjedno; kad kasni, podsjetnik se pojavi na Pregledu. {zadnjaKopija(kopija)}</p>
      <button onClick={izvoz}>Preuzmi sigurnosnu kopiju</button>
    </>
  );
}
