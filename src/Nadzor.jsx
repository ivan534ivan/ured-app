import { useState } from 'react';
import { eur, uid, STATUS_RATE, SLJEDECI, mjesecTekst, pomakniMjesec, ovajMjesec } from './calc.js';
import { UREDI } from './config.js';

// Stručni nadzor: zasebna stavka projekta (faza s oznakom SN) s jednim obrokom po mjesecu.
const broj = (v) => +String(v).replace(',', '.') || 0;
const mjesecni = (mj, iznos) => ({ id: uid(), mjesec: mj, opis: mjesecTekst(mj), iznos, status: 'nije', racun: '' });
const zbroji = (f) => { f.iznos = Math.round(f.obroci.reduce((a, o) => a + (+o.iznos || 0), 0) * 100) / 100; };
const poredaj = (f) => f.obroci.sort((a, b) => (a.mjesec || (a.kraj ? '9999' : '0000')).localeCompare(b.mjesec || (b.kraj ? '9999' : '0000')));

export function Nadzori({ p, set }) {
  const [otvoreno, setOtvoreno] = useState(false);
  return (
    <>
      <h3>Stručni nadzor</h3>
      {p.faze.map((f, fi) => f.mjesecno && <Nadzor key={f.id} p={p} f={f} izmijeni={(fn) => set((k) => { fn(k.faze[fi], k); if (k.faze[fi]?.id === f.id) { poredaj(k.faze[fi]); zbroji(k.faze[fi]); } })} />)}
      {otvoreno ? <NoviNadzor p={p} set={set} zatvori={() => setOtvoreno(false)} /> : <button onClick={() => setOtvoreno(true)}>+ Dodaj stručni nadzor</button>}
    </>
  );
}

function NoviNadzor({ p, set, zatvori }) {
  const [d, setD] = useState({ naziv: 'Stručni nadzor građenja', nositelj: p.nositelj, cijena: '', od: ovajMjesec(), mjeseci: 8, prijava: '', izvjesce: '' });
  const polje = (k, l, x = {}) => <label><span>{l}</span><input value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} {...x} /></label>;
  const cijena = broj(d.cijena), n = Math.round(broj(d.mjeseci));
  const ukupno = cijena * n + broj(d.prijava) + broj(d.izvjesce);
  const dodaj = () => {
    if (!(cijena > 0) || !(n > 0 && n <= 60) || !/^\d{4}-\d{2}$/.test(d.od)) return alert('Upišite mjesečni iznos, početni mjesec i trajanje (1 do 60 mjeseci).');
    const obroci = Array.from({ length: n }, (_, i) => mjesecni(pomakniMjesec(d.od, i), cijena));
    if (broj(d.prijava)) obroci.unshift({ id: uid(), opis: 'Prijava gradilišta', iznos: broj(d.prijava), status: 'nije', racun: '' });
    if (broj(d.izvjesce)) obroci.push({ id: uid(), kraj: true, opis: 'Završno izvješće', iznos: broj(d.izvjesce), status: 'nije', racun: '' });
    const f = { id: p.id + 'f' + uid(), oznaka: 'SN', naziv: d.naziv.trim() || 'Stručni nadzor', pravilnik: '', nositelj: d.nositelj, mjesecno: { cijena }, iznos: 0, status: 1, rok: '', suradnici: [], obroci };
    zbroji(f); set((k) => { k.faze.push(f); }); zatvori();
  };
  return (
    <div className="card form">
      <b>Novi stručni nadzor</b>
      {polje('naziv', 'Naziv')}
      <label><span>Ured koji fakturira</span><select value={d.nositelj} onChange={(e) => setD({ ...d, nositelj: e.target.value })}>{UREDI.map((u) => <option key={u}>{u}</option>)}</select></label>
      {polje('cijena', 'Mjesečni iznos (€, bez PDV-a)', { type: 'number', step: '0.01', min: 0 })}
      {polje('od', 'Prvi mjesec', { type: 'month', placeholder: '2027-01' })}
      {polje('mjeseci', 'Predviđeno trajanje (mjeseci)', { type: 'number', min: 1, max: 60 })}
      {polje('prijava', 'Prijava gradilišta (€, ako se naplaćuje)', { type: 'number', step: '0.01', min: 0 })}
      {polje('izvjesce', 'Završno izvješće (€, ako se naplaćuje)', { type: 'number', step: '0.01', min: 0 })}
      <p className="muted small">Trajanje je procjena. Mjesece poslije možete dodavati ili nadzor završiti ranije.{ukupno > 0 && ' Predviđeno ukupno: ' + eur(ukupno) + '.'}</p>
      <div className="row"><button className="primary" onClick={dodaj}>Dodaj nadzor</button><button onClick={zatvori}>Odustani</button></div>
    </div>
  );
}

function Nadzor({ p, f, izmijeni }) {
  const sad = ovajMjesec();
  const mj = f.obroci.filter((o) => o.mjesec);
  const zadnji = mj.map((o) => o.mjesec).sort().pop();
  const fakt = f.obroci.filter((o) => o.status !== 'nije');
  const buduci = mj.filter((o) => o.mjesec > sad && o.status === 'nije');
  const zbr = (l) => l.reduce((a, o) => a + (+o.iznos || 0), 0);
  const novaCijena = (v) => { const c = broj(v); if (!(c > 0) || c === f.mjesecno.cijena) return; izmijeni((x) => { x.mjesecno.cijena = c; x.obroci.forEach((o) => { if (o.mjesec && o.status === 'nije') o.iznos = c; }); }); };
  const zavrsi = () => confirm('Završiti nadzor? Uklanja se ' + buduci.length + ' budućih mjeseci koji nisu fakturirani. Dosadašnji mjeseci i završno izvješće ostaju.') && izmijeni((x) => { x.obroci = x.obroci.filter((o) => !buduci.some((b) => b.id === o.id)); x.status = 3; });
  const ukloni = () => confirm('Ukloniti „' + f.naziv + '” iz projekta?' + (fakt.length ? '\n\nPažnja: ' + fakt.length + ' stavki je već fakturirano (' + eur(zbr(fakt)) + ') i nestat će iz zbroja naplate.' : '')) && izmijeni((x, k) => { k.faze = k.faze.filter((y) => y.id !== f.id); k.zadaci = (k.zadaci || []).filter((t) => t.faza !== f.id); });
  return (
    <div className="card">
      <div className="row"><b>{f.naziv}</b><span className={'pill ' + (f.status === 3 ? 'placeno' : 'izdano')}>{f.status === 3 ? 'Završen' : 'U tijeku'}</span><span className="sp" />
        <label className="small">Fakturira <select value={f.nositelj || p.nositelj} onChange={(e) => izmijeni((x) => (x.nositelj = e.target.value))}>{UREDI.map((u) => <option key={u}>{u}</option>)}</select></label>
        <label className="small">Mjesečno <input className="num" type="number" step="0.01" key={f.mjesecno.cijena} defaultValue={f.mjesecno.cijena} onBlur={(e) => novaCijena(e.target.value)} /> €</label></div>
      <p className="muted small">Fakturirano {eur(zbr(fakt))} od predviđenih {eur(f.iznos)}. Promjena mjesečnog iznosa vrijedi za sve mjesece koji još nisu fakturirani.</p>
      <table><thead><tr><th>Mjesec</th><th className="r">Iznos</th><th>Broj računa</th><th>Status</th></tr></thead>
        <tbody>{f.obroci.map((o) => { const u = (fn) => izmijeni((x) => fn(x.obroci.find((y) => y.id === o.id))); const ceka = o.mjesec && o.mjesec <= sad && o.status === 'nije'; return (
          <tr key={o.id} className={ceka ? 'ceka' : ''}><td>{o.opis}{ceka && <span className="small za-fakt"> za fakturiranje</span>}</td>
            <td className="r"><input className="num" type="number" step="0.01" aria-label={'Iznos: ' + o.opis} key={o.iznos} defaultValue={o.iznos} onBlur={(e) => +e.target.value !== o.iznos && u((y) => (y.iznos = +e.target.value))} /></td>
            <td><input defaultValue={o.racun} placeholder="—" aria-label={'Broj računa: ' + o.opis} onBlur={(e) => e.target.value !== o.racun && u((y) => (y.racun = e.target.value))} /></td>
            <td><button className={'pill ' + o.status} onClick={() => u((y) => (y.status = SLJEDECI[y.status]))}>{STATUS_RATE[o.status]}</button>
              <button className="x" title="Obriši stavku" aria-label={'Obriši: ' + o.opis} onClick={() => confirm('Obrisati „' + o.opis + '” (' + eur(o.iznos) + ')?') && izmijeni((x) => (x.obroci = x.obroci.filter((y) => y.id !== o.id)))}>×</button></td></tr>); })}</tbody></table>
      <div className="row"><button onClick={() => izmijeni((x) => { x.obroci.push(mjesecni(zadnji ? pomakniMjesec(zadnji, 1) : sad, x.mjesecno.cijena)); x.status = 1; })}>+ {mjesecTekst(zadnji ? pomakniMjesec(zadnji, 1) : sad)}</button>
        {f.status !== 3 && <button onClick={zavrsi}>Završi nadzor</button>}<span className="sp" /><button className="x" onClick={ukloni}>Ukloni nadzor</button></div>
    </div>
  );
}
