import { useEffect, useState } from 'react';
import { spremi, obrisi } from './firebase.js';
import { eur, uid } from './calc.js';
const tvrtke = {}; // jednokratni uvoz obavljen 2026-12-21

const POLJA_T = ['tvrtka', 'oib', 'adresa', 'projektanti'];

const STRUKE = ['Statika', 'Elektro', 'Strojarstvo', 'ViK', 'Bazen', 'Geodezija', 'Ostalo'];
const danas = () => new Date().toISOString().slice(0, 10);
const sortCijene = (c) => [...(c || [])].sort((a, b) => (b.od || '').localeCompare(a.od || ''));
// Važeća cijena: zadnja s datumom do danas; ako nijedna nema datum, prva upisana
export const vazeca = (x) => { const c = sortCijene(x.cijene); return c.find((k) => k.od && k.od <= danas()) || c.find((k) => !k.od) || c[c.length - 1]; };
const iz = (v, suf = '') => (v === null || v === undefined || v === '' ? '—' : eur(+v).replace(' €', '') + ' €' + suf);
const datum = (d) => (d ? d.split('-').reverse().join('.') + '.' : 'nije upisano');
const bez = ({ id, ...r }) => r;

export function Suradnici({ suradnici, seed, otvori }) {
  const [struka, setStruka] = useState('');
  const [stanje, setStanje] = useState('');
  if (suradnici === null) return <p>Učitavanje…</p>;
  if (suradnici.length === 0) return (
    <div className="card">
      <h2>Suradnici</h2>
      <p>Još nema suradnika. Uvezite {seed.length} suradnika s cijenama iz Excela „Suradnici – cijene”.</p>
      <button className="primary" disabled={stanje === 'radi'} onClick={() => { setStanje('radi'); Promise.all(seed.map((x) => spremi('suradnici', x.id, bez(x)))).then(() => setStanje('')).catch((e) => setStanje(e.message)); }}>Uvezi suradnike</button>
      {stanje && stanje !== 'radi' && <p className="err">{stanje}</p>}
    </div>
  );
  const dodaj = () => { const naziv = prompt('Naziv suradnika:'); if (!naziv) return; const id = 's-' + uid(); spremi('suradnici', id, { naziv, struka: struka || 'Ostalo', pdv: true, kontakt: '', napomena: '', cijene: [{ id: uid(), od: danas(), pausal: null, m2: null, troskovnik: null, napomena: '' }] }).then(() => otvori(id)); };
  const struke = [...new Set(suradnici.map((x) => x.struka))];
  const lst = suradnici.filter((x) => !struka || x.struka === struka);
  let prev = '';
  return (
    <>
      <div className="row"><h1>Suradnici</h1><span className="sp" />
        <select value={struka} onChange={(e) => setStruka(e.target.value)}><option value="">Sve struke</option>{struke.map((s) => <option key={s}>{s}</option>)}</select>
        <button onClick={dodaj}>+ Novi suradnik</button></div>
      {(() => { const stari = Object.fromEntries(seed.map((y) => [y.id, y.naziv]));
        const noviNaziv = (x) => tvrtke[x.id]?.naziv && x.naziv === stari[x.id] && x.naziv !== tvrtke[x.id].naziv;
        const dop = suradnici.filter((x) => tvrtke[x.id] && (noviNaziv(x) || POLJA_T.some((k) => !x[k] && tvrtke[x.id][k]))); return dop.length > 0 && (
        <p className="small">Pronađeni su podaci tvrtki (OIB, adresa, projektanti) i usklađeni nazivi „Firma – projektant” za {dop.length} suradnika. <button onClick={() => Promise.all(dop.map((x) => { const t = tvrtke[x.id]; const n = noviNaziv(x) ? { naziv: t.naziv } : {}; POLJA_T.forEach((k) => { if (!x[k] && t[k]) n[k] = t[k]; }); return spremi('suradnici', x.id, bez({ ...x, ...n })); }))}>Dopuni podatke tvrtki</button> Ručno upisani podaci i nazivi koje ste mijenjali ostaju kakvi jesu.</p>); })()}
      <p className="muted small">Važeće jedinične cijene za glavni projekt. Starije cijene i datumi važenja su na stranici suradnika.</p>
      <table><thead><tr><th>Struka</th><th>Suradnik</th><th>PDV</th><th className="r">GP paušal</th><th className="r">GP €/m²</th><th className="r">Troškovnik</th><th>Vrijedi od</th><th>Napomena</th></tr></thead>
        <tbody>{lst.map((x) => { const c = vazeca(x) || {}; const prvi = x.struka !== prev; prev = x.struka; return (
          <tr key={x.id} className={'link' + (prvi ? ' grp' : '')} onClick={() => otvori(x.id)}><td>{prvi ? <b>{x.struka}</b> : ''}</td><td>{x.naziv}</td><td>{x.pdv ? 'Da' : 'Ne'}</td>
            <td className="r">{iz(c.pausal)}</td><td className="r">{iz(c.m2, '/m²')}</td><td className="r">{iz(c.troskovnik)}</td><td className={c.od ? '' : 'muted'}>{datum(c.od)}</td><td className="small">{[c.napomena, x.napomena].filter(Boolean).join(' · ')}</td></tr>); })}</tbody></table>
    </>
  );
}

export function Suradnik({ x, natrag, projekti = [], otvoriProjekt }) {
  const [d, setD] = useState(x);
  const [ok, setOk] = useState('');
  useEffect(() => setD(x), [x]);
  const setC = (id, k, v) => { setD({ ...d, cijene: d.cijene.map((c) => (c.id === id ? { ...c, [k]: v } : c)) }); setOk(''); };
  const broj = (v) => (v === '' ? null : +String(v).replace(',', '.'));
  const spremiSve = () => spremi('suradnici', d.id, bez({ ...d, cijene: d.cijene.map((c) => ({ ...c, pausal: broj(c.pausal ?? ''), m2: broj(c.m2 ?? ''), troskovnik: broj(c.troskovnik ?? '') })) })).then(() => setOk('Spremljeno.'));
  const novaCijena = () => { const z = vazeca(d) || {}; setD({ ...d, cijene: [{ id: uid(), od: danas(), pausal: z.pausal ?? null, m2: z.m2 ?? null, troskovnik: z.troskovnik ?? null, napomena: '' }, ...d.cijene] }); setOk('Upišite nove cijene i datum, pa kliknite Spremi.'); };
  const vaz = vazeca(d);
  return (
    <>
      <button className="link-btn" onClick={natrag}>← Suradnici</button>
      <h1>{x.naziv}</h1>
      <div className="card form">
        <label><span>Naziv</span><input value={d.naziv} onChange={(e) => setD({ ...d, naziv: e.target.value })} /></label>
        <label><span>Struka</span><select value={d.struka} onChange={(e) => setD({ ...d, struka: e.target.value })}>{[...new Set([...STRUKE, d.struka])].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label><span>U sustavu PDV-a</span><select value={d.pdv ? 'da' : 'ne'} onChange={(e) => setD({ ...d, pdv: e.target.value === 'da' })}><option value="da">Da</option><option value="ne">Ne</option></select></label>
        <label><span>Kontakt</span><input value={d.kontakt || ''} onChange={(e) => setD({ ...d, kontakt: e.target.value })} /></label>
        <label><span>Napomena</span><input value={d.napomena || ''} onChange={(e) => setD({ ...d, napomena: e.target.value })} /></label>
      </div>
      <details className="card form" open={!!(d.tvrtka || d.oib)}>
        <summary><b>Podaci tvrtke i projektanti</b> {d.tvrtka ? <span className="muted small">· {d.tvrtka}{d.oib ? ', OIB ' + d.oib : ''}</span> : <span className="muted small">· nije upisano</span>}</summary>
        <label><span>Tvrtka / ured</span><input value={d.tvrtka || ''} onChange={(e) => setD({ ...d, tvrtka: e.target.value })} /></label>
        <label><span>OIB</span><input value={d.oib || ''} onChange={(e) => setD({ ...d, oib: e.target.value })} /></label>
        <label><span>Adresa</span><input value={d.adresa || ''} onChange={(e) => setD({ ...d, adresa: e.target.value })} /></label>
        <label><span>Projektanti (jedan po retku, s brojem ovlaštenja)</span><textarea rows={4} value={d.projektanti || ''} onChange={(e) => setD({ ...d, projektanti: e.target.value })} /></label>
        <p className="muted small">Izmjene spremite gumbom Spremi ispod cijena.</p>
      </details>
      <div className="row"><h3>Jedinične cijene</h3><span className="sp" /><button onClick={novaCijena}>+ Nova cijena od datuma</button></div>
      <table><thead><tr><th>Vrijedi od</th><th className="r">GP paušal (€)</th><th className="r">GP €/m²</th><th className="r">Troškovnik (€)</th><th>Napomena</th><th /></tr></thead>
        <tbody>{sortCijene(d.cijene).map((c) => (
          <tr key={c.id} className={vaz && c.id === vaz.id ? 'cur' : ''}>
            <td><input type="date" value={c.od || ''} onChange={(e) => setC(c.id, 'od', e.target.value)} />{vaz && c.id === vaz.id && <span className="pill placeno">važeća</span>}</td>
            {['pausal', 'm2', 'troskovnik'].map((k) => <td key={k} className="r"><input className="num" type="number" step="0.01" value={c[k] ?? ''} onChange={(e) => setC(c.id, k, e.target.value)} /></td>)}
            <td><input value={c.napomena || ''} onChange={(e) => setC(c.id, 'napomena', e.target.value)} /></td>
            <td>{d.cijene.length > 1 && <button className="x" title="Obriši ovu cijenu" onClick={() => setD({ ...d, cijene: d.cijene.filter((y) => y.id !== c.id) })}>×</button>}</td></tr>))}</tbody></table>
      <div className="row" style={{ marginTop: 12 }}><button className="primary" onClick={spremiSve}>Spremi</button><span className="muted">{ok}</span><span className="sp" />
        <button onClick={() => confirm('Obrisati suradnika ' + x.naziv + '?') && obrisi('suradnici', x.id).then(natrag)}>Obriši suradnika</button></div>
      <h3>Projekti</h3>
      {(() => { const r = projekti.flatMap((p) => p.faze.flatMap((f) => (f.suradnici || []).filter((y) => y.suradnikId === x.id).map((y, i) => ({ p, f, y, k: p.id + f.id + i })))); return r.length === 0 ? <p className="muted">Suradnik još nije dodan ni na jedan projekt.</p> :
        <table><tbody>{r.map(({ p, f, y, k }) => <tr key={k} className="link" onClick={() => otvoriProjekt && otvoriProjekt(p.id)}><td>{p.brojProjekta || 'ponuda ' + p.broj} · {p.naziv}</td><td>{f.oznaka} · {f.naziv}</td><td className="r">{eur(+y.iznos || 0)}</td></tr>)}
          <tr className="tot"><td>Ukupno</td><td /><td className="r">{eur(r.reduce((a, { y }) => a + (+y.iznos || 0), 0))}</td></tr></tbody></table>; })()}
    </>
  );
}
