import { useState } from 'react';
import { eur, uid, obrociIzDinamike, fakturiranoFaze } from './calc.js';
import { UREDI } from './config.js';

// Interijer se dogovara zasebno: dok nije prihvaćen, ne ulazi u faze ni u naplatu.
export const STATUS_INTERIJERA = { ponudeno: 'Čeka odgovor', prihvaceno: 'Prihvaćen', odbijeno: 'Odbijen' };
const PILL = { ponudeno: 'izdano', prihvaceno: 'placeno', odbijeno: 'p-odbijena' };
const STAVKE = ['Idejno rješenje interijera', 'Izvedbeni projekt interijera', 'Troškovnik opreme i radova'];
const danas = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const ukupnoInterijer = (i) => (i?.stavke || []).reduce((a, s) => a + (+s.iznos || 0), 0);

export function Interijer({ p, set, otvoriNaplatu }) {
  const i = p.interijer;
  const [poruka, setPoruka] = useState('');
  if (!i) return (
    <div className="card">
      <b>Interijer još nije ponuđen</b>
      <p className="muted">Kad investitoru ponudite interijer, upišite ga ovdje. U naplatu ulazi tek ako ga prihvati.</p>
      <button className="primary" onClick={() => set((k) => (k.interijer = { status: 'ponudeno', datum: danas(), broj: '', nositelj: k.nositelj, napomena: '', stavke: STAVKE.map((naziv) => ({ id: uid(), naziv, iznos: '' })) }))}>Dodaj ponudu za interijer</button>
    </div>
  );
  const uk = ukupnoInterijer(i);
  const faze = p.faze.filter((f) => f.dodatno === 'interijer');
  const zakljucano = i.status === 'prihvaceno';
  const u = (fn) => { setPoruka(''); set((k) => fn(k.interijer, k)); };
  const prihvati = () => {
    const st = i.stavke.filter((s) => +s.iznos > 0);
    if (!st.length) return setPoruka('Upišite iznos barem jedne stavke.');
    if (!confirm('Investitor je prihvatio interijer (' + eur(uk) + ')? Stavke se dodaju u faze i naplatu projekta.')) return;
    u((x, k) => {
      x.status = 'prihvaceno'; x.odgovor = danas();
      st.forEach((s, n) => k.faze.push({ id: k.id + 'f' + uid(), oznaka: 'INT ' + (n + 1), naziv: s.naziv || 'Interijer', pravilnik: '', dodatno: 'interijer', nositelj: x.nositelj, iznos: +s.iznos, status: 0, rok: '', suradnici: [], obroci: obrociIzDinamike('INT', +s.iznos) }));
    });
  };
  const ponisti = () => {
    if (faze.some((f) => fakturiranoFaze(f) > 0)) return setPoruka('Dio interijera je već fakturiran, pa se prihvaćanje ne može poništiti.');
    if (!confirm('Poništiti prihvaćanje? Faze interijera i njihovi zadaci uklanjaju se iz projekta.')) return;
    u((x, k) => { x.status = 'ponudeno'; delete x.odgovor; const ids = faze.map((f) => f.id); k.faze = k.faze.filter((f) => !ids.includes(f.id)); k.zadaci = (k.zadaci || []).filter((t) => !ids.includes(t.faza)); });
  };
  const hr = (d) => (d ? d.split('-').reverse().join('.') + '.' : '');
  return (
    <div className="card">
      <div className="row"><b>Ponuda za interijer</b><span className={'pill ' + PILL[i.status]}>{STATUS_INTERIJERA[i.status]}{i.odgovor ? ' ' + hr(i.odgovor) : ''}</span><span className="sp" /><b>{eur(uk)}</b></div>
      <div className="form">
        <label><span>Broj ponude</span><input disabled={zakljucano} defaultValue={i.broj} placeholder="ako je izdana zasebna ponuda" onBlur={(e) => e.target.value !== i.broj && u((x) => (x.broj = e.target.value.trim()))} /></label>
        <label><span>Datum ponude</span><input disabled={zakljucano} type="date" value={i.datum} onChange={(e) => u((x) => (x.datum = e.target.value))} /></label>
        <label><span>Ured koji fakturira</span><select disabled={zakljucano} value={i.nositelj} onChange={(e) => u((x) => (x.nositelj = e.target.value))}>{UREDI.map((y) => <option key={y}>{y}</option>)}</select></label>
      </div>
      <table><thead><tr><th>Stavka</th><th className="r">Iznos bez PDV-a</th><th /></tr></thead>
        <tbody>{i.stavke.map((s, n) => <tr key={s.id}>
          <td><input style={{ width: '100%' }} disabled={zakljucano} aria-label={'Naziv stavke ' + (n + 1)} defaultValue={s.naziv} onBlur={(e) => e.target.value !== s.naziv && u((x) => (x.stavke[n].naziv = e.target.value))} /></td>
          <td className="r"><input className="num" disabled={zakljucano} type="number" step="0.01" min="0" aria-label={'Iznos: ' + s.naziv} defaultValue={s.iznos} onBlur={(e) => e.target.value !== String(s.iznos) && u((x) => (x.stavke[n].iznos = e.target.value === '' ? '' : +e.target.value))} /> €</td>
          <td>{!zakljucano && <button className="x" aria-label={'Ukloni: ' + s.naziv} onClick={() => u((x) => x.stavke.splice(n, 1))}>×</button>}</td></tr>)}</tbody></table>
      {!zakljucano && <button className="link-btn small" onClick={() => u((x) => x.stavke.push({ id: uid(), naziv: '', iznos: '' }))}>+ stavka</button>}
      <label className="small muted" style={{ display: 'block', marginTop: 10 }}>Napomena<textarea rows={2} defaultValue={i.napomena} placeholder={i.status === 'odbijeno' ? 'npr. razlog odbijanja' : 'npr. koje prostorije obuhvaća'} onBlur={(e) => e.target.value !== i.napomena && u((x) => (x.napomena = e.target.value))} /></label>
      <div className="row">
        {i.status === 'ponudeno' && <><button className="primary" onClick={prihvati}>Investitor je prihvatio</button><button onClick={() => u((x) => { x.status = 'odbijeno'; x.odgovor = danas(); })}>Investitor je odbio</button></>}
        {i.status === 'odbijeno' && <button onClick={() => u((x) => { x.status = 'ponudeno'; x.datum = danas(); delete x.odgovor; })}>Ponudi ponovno</button>}
        {zakljucano && <><button className="primary" onClick={otvoriNaplatu}>Otvori naplatu</button><button onClick={ponisti}>Poništi prihvaćanje</button></>}
        <span className="sp" />{!zakljucano && <button className="x" onClick={() => confirm('Ukloniti ponudu za interijer iz projekta?') && set((k) => { delete k.interijer; })}>Ukloni ponudu</button>}
      </div>
      {poruka && <p className="err" role="alert">{poruka}</p>}
    </div>
  );
}
