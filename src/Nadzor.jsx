import { eur, uid, STATUS_RATE, SLJEDECI, mjesecTekst, pomakniMjesec, ovajMjesec } from './calc.js';
import { UREDI } from './config.js';

// Stručni nadzor: zasebna stavka projekta (faza s oznakom SN) s jednim obrokom po mjesecu.
const broj = (v) => +String(v).replace(',', '.') || 0;
const mjesecni = (mj, iznos) => ({ id: uid(), mjesec: mj, opis: mjesecTekst(mj), iznos, status: 'nije', racun: '' });
const zbroji = (f) => { f.iznos = Math.round(f.obroci.reduce((a, o) => a + (+o.iznos || 0), 0) * 100) / 100; };
const poredaj = (f) => f.obroci.sort((a, b) => (a.mjesec || (a.kraj ? '9999' : '0000')).localeCompare(b.mjesec || (b.kraj ? '9999' : '0000')));

// Nakon predviđenog trajanja mjesec se obračunava u postotku ugovorenog iznosa (80 %, a bez aktivnosti na gradilištu 50 %)
export const postotak = (v, zadano) => (v === undefined || v === '' ? zadano : broj(v));
const udio = (cijena, posto) => Math.round(cijena * posto) / 100;

export const ukupnoNadzor = (d) => broj(d.cijena) * Math.round(broj(d.mjeseci)) + broj(d.prijava) + broj(d.izvjesce) + broj(d.izvjesceGl);
export const provjeriNadzor = (d) => { const n = Math.round(broj(d.mjeseci)); return broj(d.cijena) > 0 && n > 0 && n <= 60 && /^\d{4}-(0[1-9]|1[0-2])$/.test(d.od) ? '' : 'Upišite mjesečni iznos, prvi mjesec i trajanje (1 do 60 mjeseci).'; };
export function fazaNadzora(d, projektId) {
  const cijena = broj(d.cijena);
  const obroci = Array.from({ length: Math.round(broj(d.mjeseci)) }, (_, i) => mjesecni(pomakniMjesec(d.od, i), cijena));
  if (broj(d.prijava)) obroci.unshift({ id: uid(), opis: 'Prijava gradilišta', iznos: broj(d.prijava), status: 'nije', racun: '' });
  [['izvjesce', 'Završno izvješće nadzornog inženjera'], ['izvjesceGl', 'Završno izvješće glavnog nadzornog inženjera']].forEach(([k, opis]) => { if (broj(d[k])) obroci.push({ id: uid(), kraj: true, opis, iznos: broj(d[k]), status: 'nije', racun: '' }); });
  const f = { id: projektId + 'f' + uid(), oznaka: 'SN', naziv: d.naziv.trim() || 'Stručni nadzor', pravilnik: '', nositelj: d.nositelj, mjesecno: { cijena, predvideno: obroci.filter((o) => o.mjesec).length, produljenje: postotak(d.produljenje, 80), neaktivnost: postotak(d.neaktivnost, 50) }, iznos: 0, status: 1, rok: '', suradnici: [], obroci };
  zbroji(f);
  return f;
}

// Naplata prihvaćenog nadzora po mjesecima
export function Nadzori({ p, set }) {
  if (!p.faze.some((f) => f.mjesecno)) return null;
  return (
    <>
      <h3>Stručni nadzor</h3>
      {p.faze.map((f, fi) => f.mjesecno && <Nadzor key={f.id} p={p} f={f} izmijeni={(fn) => set((k) => { fn(k.faze[fi], k); if (k.faze[fi]?.id === f.id) { poredaj(k.faze[fi]); zbroji(k.faze[fi]); } })} />)}
    </>
  );
}

function Nadzor({ p, f, izmijeni }) {
  const sad = ovajMjesec();
  const mj = f.obroci.filter((o) => o.mjesec);
  const zadnji = mj.map((o) => o.mjesec).sort().pop();
  const fakt = f.obroci.filter((o) => o.status !== 'nije');
  const buduci = mj.filter((o) => o.mjesec > sad && o.status === 'nije');
  const zbr = (l) => l.reduce((a, o) => a + (+o.iznos || 0), 0);
  const novaCijena = (v) => { const c = broj(v); if (!(c > 0) || c === f.mjesecno.cijena) return; izmijeni((x) => { x.mjesecno.cijena = c; x.obroci.forEach((o) => { if (o.mjesec && o.status === 'nije') o.iznos = udio(c, o.posto ?? 100); }); }); };
  const uvjeti = f.mjesecno, sljedeci = zadnji ? pomakniMjesec(zadnji, 1) : sad;
  const postoNovog = uvjeti.predvideno && mj.length >= uvjeti.predvideno ? uvjeti.produljenje : 100;
  const dodajMjesec = () => izmijeni((x) => { x.obroci.push({ ...mjesecni(sljedeci, udio(x.mjesecno.cijena, postoNovog)), ...(postoNovog !== 100 ? { posto: postoNovog } : {}) }); x.status = 1; });
  const promijeniAktivnost = (y) => { y.neaktivan = !y.neaktivan; y.posto = y.neaktivan ? uvjeti.neaktivnost : uvjeti.produljenje; y.iznos = udio(uvjeti.cijena, y.posto); };
  const dodajTrosak = () => { const opis = prompt('Opis troška (npr. put i smještaj, ožujak):'); if (!opis) return; const iz = broj(prompt('Iznos (€):') || ''); if (iz > 0) izmijeni((x) => x.obroci.push({ id: uid(), kraj: true, opis, iznos: iz, status: 'nije', racun: '' })); };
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
          <tr key={o.id} className={ceka ? 'ceka' : ''}><td>{o.opis}{o.posto !== undefined && <span className="muted small"> · {o.posto} %{o.neaktivan ? ', bez aktivnosti' : ', produljenje'}</span>}{o.posto !== undefined && o.status === 'nije' && <button className="link-btn small" style={{ marginLeft: 8 }} onClick={() => u(promijeniAktivnost)}>{o.neaktivan ? 'ipak aktivno' : 'nema aktivnosti'}</button>}{ceka && <span className="small za-fakt"> za fakturiranje</span>}</td>
            <td className="r"><input className="num" type="number" step="0.01" aria-label={'Iznos: ' + o.opis} key={o.iznos} defaultValue={o.iznos} onBlur={(e) => +e.target.value !== o.iznos && u((y) => (y.iznos = +e.target.value))} /></td>
            <td><input defaultValue={o.racun} placeholder="—" aria-label={'Broj računa: ' + o.opis} onBlur={(e) => e.target.value !== o.racun && u((y) => (y.racun = e.target.value))} /></td>
            <td><button className={'pill ' + o.status} onClick={() => u((y) => (y.status = SLJEDECI[y.status]))}>{STATUS_RATE[o.status]}</button>
              <button className="x" title="Obriši stavku" aria-label={'Obriši: ' + o.opis} onClick={() => confirm('Obrisati „' + o.opis + '” (' + eur(o.iznos) + ')?') && izmijeni((x) => (x.obroci = x.obroci.filter((y) => y.id !== o.id)))}>×</button></td></tr>); })}</tbody></table>
      <div className="row"><button onClick={dodajMjesec}>+ {mjesecTekst(sljedeci)}{postoNovog !== 100 ? ' (' + postoNovog + ' %)' : ''}</button><button onClick={dodajTrosak}>+ trošak</button>
        {f.status !== 3 && <button onClick={zavrsi}>Završi nadzor</button>}<span className="sp" /><button className="x" onClick={ukloni}>Ukloni nadzor</button></div>
    </div>
  );
}
