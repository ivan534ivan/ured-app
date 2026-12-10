import { useState } from 'react';
import { spremi } from './firebase.js';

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

export function Postavke({ potpisi, izvoz }) {
  const [poruka, setPoruka] = useState('');
  const postavi = async (k, file) => {
    if (!file) return;
    try { const data = await ucitaj(file); await spremi('postavke', 'potpisi', { ...(potpisi || {}), [k]: data }); setPoruka('Spremljeno.'); }
    catch (e) { setPoruka('Greška: ' + e.message); }
  };
  const ukloni = (k) => { const x = { ...(potpisi || {}) }; delete x[k]; spremi('postavke', 'potpisi', x); };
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
      <h2>Sigurnosna kopija</h2>
      <p className="muted">Preuzima sve podatke (projekti, investitori, suradnici, ponude) u jednu datoteku. Preporuka: jednom mjesečno.</p>
      <button onClick={izvoz}>Preuzmi sigurnosnu kopiju</button>
    </>
  );
}
