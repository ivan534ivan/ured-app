import { useState } from 'react';
import { spremi } from './firebase.js';
import { eur, uid, iznos, fakturiranoFaze, ovajMjesec, mjesecTekst, oznakaP } from './calc.js';
import { fazaNadzora, ukupnoNadzor, provjeriNadzor } from './Nadzor.jsx';

// Ponude za stručni nadzor i interijer: izdaju se u kartici Ponude (polje "vrsta") i mogu se vezati uz projekt.
// U faze i naplatu projekta ulaze tek kad ih investitor prihvati; te faze pamte broj i id ponude.
const POVEZNO = (x) => x || '…';
const stavkeInt = (po) => (po.stavke || []).filter((s) => +s.iznos > 0);
const obroci = (din, iz) => {
  const out = din.map((r, j) => ({ id: uid(), opis: (j + 1) + '. obrok · ' + r.t + ' (' + r.p + ' %)', iznos: Math.round(iz * r.p) / 100, status: 'nije', racun: '' }));
  if (out.length) out[out.length - 1].iznos = Math.round((out[out.length - 1].iznos + iz - out.reduce((a, o) => a + o.iznos, 0)) * 100) / 100;
  return out;
};
export const DODATNO = {
  nadzor: {
    oznaka: 'SN', naziv: 'Stručni nadzor',
    novo: () => ({ nadzor: { naziv: 'Stručni nadzor građenja', cijena: '', od: ovajMjesec(), mjeseci: 8, prijava: '', izvjesce: '' } }),
    ukupno: (po) => ukupnoNadzor(po.nadzor),
    greska: (po) => provjeriNadzor(po.nadzor),
    faze: (po, pid) => [fazaNadzora({ ...po.nadzor, nositelj: po.ured }, pid)]
  },
  interijer: {
    oznaka: 'INT', naziv: 'Interijer',
    novo: () => ({ obuhvat: '', stavke: ['Idejno rješenje interijera', 'Izvedbeni projekt interijera', 'Troškovnik opreme i radova'].map((opis) => ({ id: uid(), opis, iznos: '', struka: '' })), dinamika: { INT: [{ t: 'predujam', p: 50 }, { t: 'po završetku', p: 50 }] } }),
    ukupno: (po) => (po.stavke || []).reduce((a, s) => a + (+s.iznos || 0), 0),
    greska: (po) => (!stavkeInt(po).length ? 'Upišite iznos barem jedne stavke.' : po.dinamika.INT.reduce((a, r) => a + (+r.p || 0), 0) !== 100 ? 'Zbroj dinamike plaćanja mora biti 100 %.' : ''),
    faze: (po, pid) => stavkeInt(po).map((s) => ({ id: pid + 'f' + uid(), oznaka: 'INT', naziv: s.opis || 'Interijer', pravilnik: '', dodatno: 'interijer', nositelj: po.ured, iznos: +s.iznos, status: 0, rok: '', suradnici: [], obroci: obroci(po.dinamika.INT, +s.iznos) }))
  }
};
export const ukupnoDodatno = (po) => DODATNO[po.vrsta].ukupno(po);
export const uProjektu = (po, p) => !!p && p.faze.some((f) => f.ponudaId === po.id);
const bez = ({ id, ...x }) => x;

// Podaci naručitelja i građevine iz projekta, njegova investitora i ponude iz koje je projekt nastao
export function izProjekta(p, investitori, ponude) {
  const i = investitori.find((x) => x.id === p.investitorId), o = ponude.find((x) => !x.vrsta && x.projektId === p.id);
  const r = { projektId: p.id, investitorId: p.investitorId || '', narucitelj: i?.ime || o?.narucitelj || '', adresa: i?.adresa || o?.adresa || '', mob: i?.tel || o?.mob || '', mail: i?.email || o?.mail || '' };
  if (o) ['gradjevina', 'cestice', 'ko', 'lokacija', 'povrsina'].forEach((k) => { r[k] = o[k] ?? ''; });
  return r;
}

export function fazeDodatne(po, pid, postojece = []) {
  let n = Math.max(0, ...postojece.filter((f) => f.dodatno === 'interijer').map((f) => parseInt(f.oznaka.slice(4)) || 0));
  return DODATNO[po.vrsta].faze(po, pid).map((f) => ({ ...f, oznaka: po.vrsta === 'interijer' ? 'INT ' + ++n : f.oznaka, ponudaId: po.id, ponudaBroj: po.broj }));
}
// Vraća spremljenu ponudu ili poruku o grešci
export async function prihvatiDodatnu(po, p) {
  const g = DODATNO[po.vrsta].greska(po);
  if (g) return { greska: g };
  if (!confirm('Investitor je prihvatio ponudu ' + po.broj + ' (' + eur(ukupnoDodatno(po)) + ')? Dodaje se u faze i naplatu projekta „' + p.naziv + '”.')) return {};
  if (!uProjektu(po, p)) await spremi('projekti', p.id, bez({ ...p, faze: [...p.faze, ...fazeDodatne(po, p.id, p.faze)] }));
  const x = { ...po, status: 'prihvacena' };
  await spremi('ponude', po.id, bez(x));
  return { ponuda: x };
}
export async function ponistiDodatnu(po, p) {
  const moje = p.faze.filter((f) => f.ponudaId === po.id), ids = moje.map((f) => f.id);
  if (moje.some((f) => fakturiranoFaze(f) > 0)) return { greska: 'Dio je već fakturiran, pa se prihvaćanje ne može poništiti.' };
  if (!confirm('Poništiti prihvaćanje ponude ' + po.broj + '? Njezine faze i zadaci uklanjaju se iz projekta.')) return {};
  await spremi('projekti', p.id, bez({ ...p, faze: p.faze.filter((f) => !ids.includes(f.id)), zadaci: (p.zadaci || []).filter((t) => !ids.includes(t.faza)) }));
  const x = { ...po, status: 'poslana' };
  await spremi('ponude', po.id, bez(x));
  return { ponuda: x };
}

// ---------- kartica u projektu ----------
export function DodatnaUProjektu({ po, p, statusi, otvoriPonudu }) {
  const [greska, setGreska] = useState('');
  const unutra = uProjektu(po, p), d = DODATNO[po.vrsta];
  const radi = (pr) => pr.then((r) => setGreska(r.greska || '')).catch((e) => setGreska('Nije spremljeno: ' + e.message));
  return (
    <div className="card dodatna">
      <div className="row"><b>{d.oznaka} · {d.naziv}</b><span className="muted small">ponuda br. {po.broj}</span><span className={'pill p-' + po.status}>{statusi[po.status]}</span><span className="sp" /><b>{eur(ukupnoDodatno(po))}</b></div>
      {!unutra && <p className="muted small">{po.status === 'prihvacena' ? 'Ponuda je prihvaćena, ali njezine faze više nisu u projektu.' : 'Ne ulazi u naplatu dok investitor ne prihvati.'}</p>}
      <div className="row"><button onClick={() => otvoriPonudu(po.id)}>Otvori ponudu</button>
        {unutra ? <button className="x" onClick={() => radi(ponistiDodatnu(po, p))}>Poništi prihvaćanje</button> : <>
          <button className="primary" onClick={() => radi(prihvatiDodatnu(po, p))}>{po.status === 'prihvacena' ? 'Vrati faze u projekt' : 'Investitor je prihvatio'}</button>
          {po.status !== 'odbijena' && <button onClick={() => radi(spremi('ponude', po.id, bez({ ...po, status: 'odbijena' })).then(() => ({})))}>Investitor je odbio</button>}</>}</div>
      {greska && <p className="err" role="alert">{greska}</p>}
    </div>
  );
}

// ---------- obrazac ponude ----------
export function CijeneDodatne({ d, setD, poM2 }) {
  if (d.vrsta === 'nadzor') {
    const polje = (k, l, x = {}) => <label><span>{l}</span><input value={d.nadzor[k]} onChange={(e) => setD((y) => ({ ...y, nadzor: { ...y.nadzor, [k]: e.target.value } }))} {...x} /></label>;
    return (
      <><h3>Nadzor i cijena</h3>
        <div className="card form">
          {polje('naziv', 'Naziv')}
          {polje('cijena', 'Mjesečni iznos (€, bez PDV-a)', { type: 'number', step: '0.01', min: 0 })}
          {polje('od', 'Prvi mjesec', { type: 'month', placeholder: '2027-01' })}
          {polje('mjeseci', 'Predviđeno trajanje (mjeseci)', { type: 'number', min: 1, max: 60 })}
          {polje('prijava', 'Prijava gradilišta (€, ako se naplaćuje)', { type: 'number', step: '0.01', min: 0 })}
          {polje('izvjesce', 'Završno izvješće (€, ako se naplaćuje)', { type: 'number', step: '0.01', min: 0 })}
          <p className="muted small">Trajanje je procjena. Kad ponuda bude prihvaćena, u Naplati projekta mjesece možete dodavati ili nadzor završiti ranije.</p>
        </div></>
    );
  }
  const stavka = (id, k, v) => setD((x) => ({ ...x, stavke: x.stavke.map((s) => (s.id === id ? { ...s, [k]: v } : s)) }));
  const din = (i, k, v) => setD((x) => ({ ...x, dinamika: { INT: x.dinamika.INT.map((r, j) => (j === i ? { ...r, [k]: v } : r)) } }));
  return (
    <><h3>Stavke i cijene</h3>
      <div className="card">
        <label className="small muted">Što obuhvaća (prostorije)<input style={{ width: '100%' }} value={d.obuhvat} placeholder="npr. dnevni boravak s kuhinjom i dvije kupaonice" onChange={(e) => setD((x) => ({ ...x, obuhvat: e.target.value }))} /></label>
        <table><tbody>{d.stavke.map((s, n) => (
          <tr key={s.id}><td><input style={{ width: '100%' }} aria-label={'Naziv stavke ' + (n + 1)} value={s.opis} onChange={(e) => stavka(s.id, 'opis', e.target.value)} /></td>
            <td className="r"><input className="num" type="number" step="0.01" min="0" aria-label={'Iznos: ' + s.opis} value={s.iznos} onChange={(e) => stavka(s.id, 'iznos', e.target.value)} /> €</td>
            <td className="r muted po-m2">{poM2(s.iznos)}</td>
            <td><button className="x" aria-label={'Ukloni: ' + s.opis} onClick={() => setD((x) => ({ ...x, stavke: x.stavke.filter((y) => y.id !== s.id) }))}>×</button></td></tr>))}</tbody></table>
        <button className="link-btn small" onClick={() => setD((x) => ({ ...x, stavke: [...x.stavke, { id: uid(), opis: '', iznos: '', struka: '' }] }))}>+ stavka</button>
        <div className="small" style={{ marginTop: 8 }}><span className="muted">Dinamika plaćanja svake stavke: </span>
          {d.dinamika.INT.map((r, i) => <span key={i} className="din"><input className="pct" type="number" value={r.p} onChange={(e) => din(i, 'p', +e.target.value)} />% <input value={r.t} onChange={(e) => din(i, 't', e.target.value)} /></span>)}
          {d.dinamika.INT.reduce((a, r) => a + (+r.p || 0), 0) !== 100 && <span className="err"> zbroj nije 100 %</span>}</div>
        <p className="muted small">Stavke bez iznosa ne ulaze u ponudu. Svaka stavka s iznosom postaje zasebna faza projekta.</p>
      </div></>
  );
}

// ---------- tekst ponude ----------
export function TekstDodatne({ d, u, B, PB }) {
  const N = d.vrsta === 'nadzor', n = d.nadzor, uk = ukupnoDodatno(d);
  const st = N ? [] : stavkeInt(d);
  const br = (v) => +v || 0;
  const mj = Math.round(br(n?.mjeseci));
  const mjeseci = mj === 1 ? '1 mjesec' : mj + (mj % 10 >= 2 && mj % 10 <= 4 && !(mj > 10 && mj < 20) ? ' mjeseca' : ' mjeseci');
  const redovi = N ? [[n.naziv + ', ' + iznos(n.cijena) + ' € mjesečno, predviđeno ' + mjeseci, br(n.cijena) * mj], ...(br(n.prijava) ? [['prijava gradilišta', n.prijava]] : []), ...(br(n.izvjesce) ? [['završno izvješće nadzornog inženjera', n.izvjesce]] : [])] : st.map((s) => [s.opis, s.iznos]);
  const mjesto = <>{POVEZNO(d.gradjevina)}, k.č. {POVEZNO(d.cestice)}, k.o. {POVEZNO(d.ko)}{d.lokacija ? ', ' + d.lokacija : ''}</>;
  return (
    <>
      {B('uvod', <>
        <p>naručitelj: {d.narucitelj}<br />adresa: {d.adresa}{d.mob && <><br />mob: {d.mob}</>}{d.mail && <><br />mail: {d.mail}</>}</p>
        {N ? <p>za provedbu stručnog nadzora građenja {mjesto}.{+d.povrsina > 0 && ' Površina građevine iznosi oko ' + d.povrsina + ' m2.'}</p>
          : <p>za izradu projekta interijera {mjesto}.{d.obuhvat && ' Projekt interijera obuhvaća: ' + d.obuhvat + '.'}{+d.povrsina > 0 && ' Površina obuhvaćena projektom iznosi oko ' + d.povrsina + ' m2.'}</p>}
      </>)}
      {PB('I')}
      {B('I', <><h3>I. Projektni ured, ovlaštenja i potvrde o stručnim ispitima</h3><p>{u.ovlastenje}</p></>)}
      {PB('II')}
      {B('II', N ? <>
        <h3>II. Predmet ponude</h3><p>Stručni nadzor građenja uključuje:</p>
        <ul><li>nadzor nad građenjem u skladu s građevinskom dozvolom, glavnim projektom i važećim propisima</li><li>redovite obilaske gradilišta i prisutnost u ključnim fazama radova</li><li>pregled građevinskog dnevnika i upis zapažanja nadzornog inženjera</li><li>provjeru dokaza o kvaliteti ugrađenih proizvoda i izvedenih radova</li><li>upozoravanje investitora i izvođača na nedostatke i praćenje njihova otklanjanja</li><li>izradu završnog izvješća nadzornog inženjera i sudjelovanje na tehničkom pregledu</li></ul>
        <p>Ovom ponudom nisu obuhvaćene slijedeće usluge:</p>
        <ul><li>projektantski nadzor</li><li>koordinator zaštite na radu na gradilištu</li><li>geodetski nadzor i geodetske usluge</li><li>ispitivanja materijala i kontrolna ispitivanja</li><li>vođenje projekta i ugovaranje izvođača</li></ul>
      </> : <>
        <h3>II. Predmet ponude</h3><p>Ponuda uključuje:</p>
        <ul>{st.map((s) => <li key={s.id}>{s.opis}</li>)}</ul>
        <p>Ovom ponudom nisu obuhvaćene slijedeće usluge:</p>
        <ul><li>nabava opreme i materijala</li><li>nadzor nad izvođenjem radova u interijeru</li><li>radionički nacrti proizvođača namještaja</li><li>izmjene projekata instalacija i konstrukcije</li></ul>
        <p>Napomena: usluge koje nisu obuhvaćene Ponudom mogu se ugovoriti naknadno ako se za njih ukaže potreba.</p>
      </>)}
      {PB('III')}
      <h3 className="pb">III. Cijena ponude</h3>
      <table className="doc-tab"><thead><tr><th /><th>usluga</th><th className="r">ukupno (€)</th></tr></thead>
        <tbody>{redovi.map(([l, iz], i) => <tr key={i}><td>{i + 1}</td><td>{l}</td><td className="r">{iznos(iz)}</td></tr>)}
          <tr className="tot"><td className="tot" colSpan={2}>{N ? 'predviđeno ukupno' : 'sveukupno'} bez PDV-a</td><td className="r tot">{iznos(uk)}</td></tr>
          {u.pdv ? <><tr><td colSpan={2}>PDV 25 %</td><td className="r">{iznos(uk * 0.25)}</td></tr><tr className="tot"><td className="tot" colSpan={2}>{N ? 'predviđeno ukupno' : 'sveukupno'} s PDV-om</td><td className="r tot">{iznos(uk * 1.25)}</td></tr></> : <tr><td colSpan={3} className="small">nije u sustavu PDV-a</td></tr>}</tbody></table>
      {B('III-nap', <><p>{u.izdaje}</p>
        {N && <p>Trajanje nadzora je procjena. Obračunava se stvarni broj mjeseci nadzora, pa konačan iznos može biti manji ili veći od predviđenog.</p>}
        {d.napomena && <p>{d.napomena}</p>}</>)}
      {PB('IV')}
      {B('IV', N ? <><h3>IV. Trajanje nadzora</h3><p>Predviđeni početak nadzora je {/^\d{4}-\d{2}$/.test(n.od) ? mjesecTekst(n.od) : '…'}, a predviđeno trajanje {mjeseci}. Nadzor započinje početkom građenja, a završava predajom završnog izvješća nadzornog inženjera.</p></>
        : <><h3>IV. Predmet isporuke i rok izrade</h3><p>Projekt interijera predaje se investitoru u digitalnom obliku u pdf formatu. Rok izrade dogovara se s investitorom pri prihvaćanju ponude.</p></>)}
      {PB('V')}
      <h3>V. Način/dinamika plaćanja</h3>
      <ul>{N ? <><li>Stručni nadzor – {iznos(n.cijena)} € mjesečno, račun se izdaje za svaki mjesec nadzora</li>{br(n.prijava) > 0 && <li>Prijava gradilišta – po prijavi gradilišta</li>}{br(n.izvjesce) > 0 && <li>Završno izvješće – po predaji završnog izvješća</li>}</>
        : <><li>Svaka stavka – {d.dinamika.INT.map((r) => r.p + '% ' + r.t).join(', ')}</li><li>Računi će se izrađivati za svaku pojedinačnu stavku</li></>}</ul>
      {PB('VII')}
      {B('VII', <><h3>VI. Rok valjanosti ponude</h3><p>Sve eventualne promjene i dopune opsega izvršenja radova na zahtjev Naručitelja i Isporučitelja, rješavat će se pisanom dopunom ponudi.<br />Rok valjanosti ponude iznosi {d.rokValjanosti || 30} dana.<br />Prihvaćanje ponude nalaže izradu i potpis Ugovora između dviju strana, sukladno prihvaćenoj i obostrano usuglašenoj ponudi.</p><p>S poštovanjem,</p></>)}
    </>
  );
}

export const opcijaProjekta = (p) => oznakaP(p) + ' · ' + p.naziv;
