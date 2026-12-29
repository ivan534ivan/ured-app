import { useState } from 'react';
import { eur, uid, obrociIzDinamike, fakturiranoFaze, ovajMjesec, mjesecTekst } from './calc.js';
import { UREDI } from './config.js';
import { fazaNadzora, ukupnoNadzor, provjeriNadzor } from './Nadzor.jsx';

// Dodatne usluge (nadzor, interijer) dodaju se kao faze projekta, ali investitor ih prihvaća ili odbija zasebno.
// Dok nisu prihvaćene, čuvaju se u p.nadzor / p.interijer i ne ulaze u naplatu.
export const STATUS_DODATNO = { ponudeno: 'Čeka odgovor', prihvaceno: 'Prihvaćeno', odbijeno: 'Odbijeno' };
const PILL = { ponudeno: 'izdano', prihvaceno: 'placeno', odbijeno: 'p-odbijena' };
const STAVKE = ['Idejno rješenje interijera', 'Izvedbeni projekt interijera', 'Troškovnik opreme i radova'];
const danas = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const hr = (d) => (d ? d.split('-').reverse().join('.') + '.' : '');
const br = (v) => (v === '' ? '' : +v);

export const DODATNO = {
  nadzor: {
    oznaka: 'SN', naziv: 'Stručni nadzor', jeFaza: (f) => !!f.mjesecno, ukupno: ukupnoNadzor,
    novo: () => ({ naziv: 'Stručni nadzor građenja', cijena: '', od: ovajMjesec(), mjeseci: 8, prijava: '', izvjesce: '' }),
    greska: provjeriNadzor,
    faze: (x, k) => [fazaNadzora(x, k.id)]
  },
  interijer: {
    oznaka: 'INT', naziv: 'Interijer', jeFaza: (f) => f.dodatno === 'interijer',
    ukupno: (i) => (i?.stavke || []).reduce((a, s) => a + (+s.iznos || 0), 0),
    novo: () => ({ stavke: STAVKE.map((naziv) => ({ id: uid(), naziv, iznos: '' })) }),
    greska: (x) => (x.stavke.some((s) => +s.iznos > 0) ? '' : 'Upišite iznos barem jedne stavke.'),
    faze: (x, k) => x.stavke.filter((s) => +s.iznos > 0).map((s, n) => ({ id: k.id + 'f' + uid(), oznaka: 'INT ' + (n + 1), naziv: s.naziv || 'Interijer', pravilnik: '', dodatno: 'interijer', nositelj: x.nositelj, iznos: +s.iznos, status: 0, rok: '', suradnici: [], obroci: obrociIzDinamike('INT', +s.iznos) }))
  }
};
export const vecDodano = (p, vrsta) => !!p[vrsta] || p.faze.some(DODATNO[vrsta].jeFaza);
export const dodajPonudu = (k, vrsta) => { k[vrsta] = { status: 'ponudeno', datum: danas(), broj: '', nositelj: k.nositelj, napomena: '', ...DODATNO[vrsta].novo() }; };
// Ako su faze prihvaćene usluge uklonjene, ponuda se vraća na čekanje
export const uskladiDodatno = (k) => Object.entries(DODATNO).forEach(([v, d]) => { if (k[v]?.status === 'prihvaceno' && !k.faze.some(d.jeFaza)) { k[v].status = 'ponudeno'; delete k[v].odgovor; } });

export function DodatnaPonuda({ p, set, vrsta, otvoriNaplatu }) {
  const i = p[vrsta], d = DODATNO[vrsta];
  const [poruka, setPoruka] = useState('');
  if (!i) return null;
  const uk = d.ukupno(i);
  const faze = p.faze.filter(d.jeFaza);
  const u = (fn) => { setPoruka(''); set((k) => fn(k[vrsta], k)); };
  const prihvati = () => {
    const g = d.greska(i);
    if (g) return setPoruka(g);
    if (!confirm('Investitor je prihvatio: ' + d.naziv.toLowerCase() + ' (' + eur(uk) + ')? Dodaje se u faze i naplatu projekta.')) return;
    u((x, k) => { x.status = 'prihvaceno'; x.odgovor = danas(); k.faze.push(...d.faze(x, k)); });
  };
  const ponisti = () => {
    if (faze.some((f) => fakturiranoFaze(f) > 0)) return setPoruka('Dio je već fakturiran, pa se prihvaćanje ne može poništiti.');
    if (!confirm('Poništiti prihvaćanje? Pripadajuće faze i njihovi zadaci uklanjaju se iz projekta.')) return;
    const ids = faze.map((f) => f.id);
    u((x, k) => { k.faze = k.faze.filter((f) => !ids.includes(f.id)); k.zadaci = (k.zadaci || []).filter((t) => !ids.includes(t.faza)); uskladiDodatno(k); });
  };
  const tekst = (k, l, x = {}) => <label><span>{l}</span><input key={i[k]} defaultValue={i[k]} {...x} onBlur={(e) => e.target.value !== String(i[k]) && u((y) => (y[k] = x.type === 'number' ? br(e.target.value) : e.target.value.trim()))} /></label>;
  const glava = (
    <div className="row"><b>{d.oznaka} · {d.naziv}</b><span className={'pill ' + PILL[i.status]}>{STATUS_DODATNO[i.status]}{i.odgovor ? ' ' + hr(i.odgovor) : ''}</span>
      {i.status !== 'ponudeno' && i.broj && <span className="muted small">ponuda br. {i.broj}</span>}<span className="sp" />
      {i.status === 'prihvaceno' ? <><button onClick={otvoriNaplatu}>Otvori naplatu</button><button className="x" onClick={ponisti}>Poništi prihvaćanje</button></> : <b>{eur(uk)}</b>}</div>
  );
  const napomena = <label className="small muted" style={{ display: 'block', marginTop: 10 }}>Napomena<textarea rows={2} defaultValue={i.napomena} placeholder={i.status === 'odbijeno' ? 'npr. razlog odbijanja' : 'npr. što je dogovoreno'} onBlur={(e) => e.target.value !== i.napomena && u((x) => (x.napomena = e.target.value))} /></label>;
  const greska = poruka && <p className="err" role="alert">{poruka}</p>;
  const ukloni = <button className="x" onClick={() => confirm('Ukloniti ovu ponudu iz projekta?') && set((k) => { delete k[vrsta]; })}>Ukloni ponudu</button>;
  if (i.status === 'prihvaceno') return <div className="card">{glava}{greska}</div>;
  if (i.status === 'odbijeno') return (
    <div className="card">{glava}{napomena}
      <div className="row"><button onClick={() => u((x) => { x.status = 'ponudeno'; x.datum = danas(); delete x.odgovor; })}>Ponudi ponovno</button><span className="sp" />{ukloni}</div></div>
  );
  return (
    <div className="card">
      {glava}
      <p className="muted small">Ne ulazi u naplatu dok investitor ne prihvati.</p>
      <div className="form">
        {tekst('broj', 'Broj ponude', { placeholder: 'ako je izdana zasebna ponuda' })}
        <label><span>Datum ponude</span><input type="date" value={i.datum} onChange={(e) => u((x) => (x.datum = e.target.value))} /></label>
        <label><span>Ured koji fakturira</span><select value={i.nositelj} onChange={(e) => u((x) => (x.nositelj = e.target.value))}>{UREDI.map((y) => <option key={y}>{y}</option>)}</select></label>
        {vrsta === 'nadzor' && <>
          {tekst('naziv', 'Naziv')}
          {tekst('cijena', 'Mjesečni iznos (€, bez PDV-a)', { type: 'number', step: '0.01', min: 0 })}
          {tekst('od', 'Prvi mjesec', { type: 'month', placeholder: '2027-01' })}
          {tekst('mjeseci', 'Predviđeno trajanje (mjeseci)', { type: 'number', min: 1, max: 60 })}
          {tekst('prijava', 'Prijava gradilišta (€, ako se naplaćuje)', { type: 'number', step: '0.01', min: 0 })}
          {tekst('izvjesce', 'Završno izvješće (€, ako se naplaćuje)', { type: 'number', step: '0.01', min: 0 })}
        </>}
      </div>
      {vrsta === 'interijer' && <>
        <table><thead><tr><th>Stavka</th><th className="r">Iznos bez PDV-a</th><th /></tr></thead>
          <tbody>{i.stavke.map((s, n) => <tr key={s.id}>
            <td><input style={{ width: '100%' }} aria-label={'Naziv stavke ' + (n + 1)} defaultValue={s.naziv} onBlur={(e) => e.target.value !== s.naziv && u((x) => (x.stavke[n].naziv = e.target.value))} /></td>
            <td className="r"><input className="num" type="number" step="0.01" min="0" aria-label={'Iznos: ' + s.naziv} defaultValue={s.iznos} onBlur={(e) => e.target.value !== String(s.iznos) && u((x) => (x.stavke[n].iznos = br(e.target.value)))} /> €</td>
            <td><button className="x" aria-label={'Ukloni: ' + s.naziv} onClick={() => u((x) => x.stavke.splice(n, 1))}>×</button></td></tr>)}</tbody></table>
        <button className="link-btn small" onClick={() => u((x) => x.stavke.push({ id: uid(), naziv: '', iznos: '' }))}>+ stavka</button></>}
      {napomena}
      <div className="row"><button className="primary" onClick={prihvati}>Investitor je prihvatio</button><button onClick={() => u((x) => { x.status = 'odbijeno'; x.odgovor = danas(); })}>Investitor je odbio</button><span className="sp" />{ukloni}</div>
      {greska}
    </div>
  );
}

export const opisDodatno = (vrsta, i) => (vrsta === 'nadzor' && +i.cijena > 0 ? eur(+i.cijena) + ' mjesečno, od ' + mjesecTekst(i.od) : 'ponuđeno ' + hr(i.datum));
