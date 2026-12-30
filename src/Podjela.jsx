import { useState } from 'react';
import { spremiZajedno } from './firebase.js';
import { eur, uid, zauzetBroj, zbroj } from './calc.js';
import { podijeli } from './pripoji.js';

// Dijeli projekt na više njih. Dosadašnji zapis ostaje prvi, ostali nastaju novi.
export function Podjela({ p, sviProjekti, gotovo, odustani }) {
  const [dijelovi, setDijelovi] = useState([0, 1].map((i) => ({ id: uid(), broj: i ? '' : p.brojProjekta || '', naziv: i ? '' : p.naziv })));
  const [kamo, setKamo] = useState({}); // faza → redni broj dijela ili 'svi'
  const [radi, setRadi] = useState(false);
  const izbor = (f) => kamo[f.id] ?? (f.mjesecno ? 0 : 'svi');
  const ch = (i, k, v) => setDijelovi(dijelovi.map((d, j) => (j === i ? { ...d, [k]: v } : d)));
  const ime = (d, i) => d.naziv.trim() || (i + 1) + '. projekt';
  const spremi = () => {
    const l = dijelovi.map((d) => ({ broj: d.broj.trim(), naziv: d.naziv.trim() }));
    if (l.some((d) => !d.naziv)) return alert('Upišite naziv svakog projekta.');
    for (const [i, d] of l.entries()) {
      const z = zauzetBroj(sviProjekti, d.broj, p.id) || zauzetBroj(l.slice(0, i).map((x, j) => ({ id: 'd' + j, brojProjekta: x.broj, naziv: x.naziv })), d.broj);
      if (z) return alert('Broj ' + d.broj + ' već ima projekt „' + z.naziv + '”.');
    }
    if (!confirm('Podijeliti „' + p.naziv + '” na ' + l.length + ' projekta?\n\nZbroj ostaje isti: ugovoreno ' + eur(zbroj(p).ugovoreno) + ', fakturirano ' + eur(zbroj(p).fakturirano) + '.')) return;
    setRadi(true);
    Promise.resolve().then(() => spremiZajedno(podijeli(p, l, Object.fromEntries(p.faze.map((f) => [f.id, izbor(f)]))))).then(gotovo).catch((e) => { setRadi(false); alert('Projekt nije podijeljen: ' + e.message); });
  };
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Podijeli na više projekata</h3>
      <table><thead><tr><th /><th>Broj projekta</th><th>Naziv</th><th /></tr></thead>
        <tbody>{dijelovi.map((d, i) => <tr key={d.id}><td>{i + 1}.</td>
          <td><input style={{ width: 130 }} aria-label={'Broj ' + (i + 1) + '. projekta'} value={d.broj} onChange={(e) => ch(i, 'broj', e.target.value)} /></td>
          <td><input style={{ width: '100%' }} aria-label={'Naziv ' + (i + 1) + '. projekta'} value={d.naziv} onChange={(e) => ch(i, 'naziv', e.target.value)} /></td>
          <td>{i > 1 && <button className="x" aria-label={'Ukloni ' + (i + 1) + '. projekt'} onClick={() => { setDijelovi(dijelovi.filter((_, j) => j !== i)); setKamo({}); }}>×</button>}</td></tr>)}</tbody></table>
      <button className="link-btn small" onClick={() => setDijelovi([...dijelovi, { id: uid(), broj: '', naziv: '' }])}>+ još jedan projekt</button>
      {p.faze.length > 0 && <>
        <h3>Faze</h3>
        <table><tbody>{p.faze.map((f) => <tr key={f.id}><td>{f.oznaka} · {f.naziv}</td><td className="r">{eur(f.iznos)}</td>
          <td><select aria-label={'Faza ' + f.oznaka} value={izbor(f)} onChange={(e) => setKamo({ ...kamo, [f.id]: e.target.value === 'svi' ? 'svi' : +e.target.value })}>
            {!f.mjesecno && <option value="svi">u svakom projektu</option>}{dijelovi.map((d, i) => <option key={d.id} value={i}>samo {ime(d, i)}</option>)}</select></td></tr>)}</tbody></table>
        <p className="muted small">Faza „samo” u jednom projektu prelazi onamo s iznosima, računima i statusima. Faza „u svakom projektu” ostaje sa svojim iznosima u prvom, a u ostalima nastaje s iznosom 0 €, pa iznose sami rasporedite u kartici Naplata. Tako se ništa ne zbraja dvaput.</p></>}
      <div className="row"><button className="primary" disabled={radi} onClick={spremi}>Podijeli projekt</button><button onClick={odustani}>Odustani</button></div>
    </div>
  );
}
