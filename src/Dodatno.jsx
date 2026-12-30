import { useState } from 'react';
import { spremi, spremiZajedno } from './firebase.js';
import { eur, uid, iznos, fakturiranoFaze, ovajMjesec, oznakaP } from './calc.js';
import { fazaNadzora, ukupnoNadzor, provjeriNadzor, postotak } from './Nadzor.jsx';

// Ponude za stručni nadzor i interijer: izdaju se u kartici Ponude (polje "vrsta") i mogu se vezati uz projekt.
// U faze i naplatu projekta ulaze tek kad ih investitor prihvati; te faze pamte broj i id ponude.
const POVEZNO = (x) => x || '…';
const stavkeInt = (po) => (po.stavke || []).filter((s) => +s.iznos > 0);
const obroci = (din, iz) => {
  const out = din.map((r, j) => ({ id: uid(), opis: (j + 1) + '. obrok · ' + r.t + ' (' + r.p + ' %)', iznos: Math.round(iz * r.p) / 100, status: 'nije', racun: '' }));
  if (out.length) out[out.length - 1].iznos = Math.round((out[out.length - 1].iznos + iz - out.reduce((a, o) => a + o.iznos, 0)) * 100) / 100;
  return out;
};
// Stavke i opisi iz ponude ureda 252/2026
const STAVKE_INT = [
  ['Projekt interijera', '', ['izvedbeni detalji u mjerilima 1:50, 1:25 (1:20)', 'koncept uređenja interijera (materijali, boje, teksture, namještaj, pogledi zidova)', 'iscrtani i opisani arhitektonski tlocrti, presjeci, pogledi 1:50', 'tlocrtne pozicije elemenata vodovoda i odvodnje 1:50', 'tlocrtne pozicije rasvjete, prekidača i utičnica 1:50', 'shema polaganja podnih i zidnih obloga te polaganja pločica 1:50', 'sheme ugradbenog namještaja (podest, kuhinja, obloge, ugradbeni ormari...)', 'popis opreme koja se ugrađuje (npr. sanitarni elementi i sl.)', 'radni 3D prikazi unutarnjih prostora (6-8 prikaza)']],
  ['Izvedbeni projekt (plan oplate, nacrti i dr.)', '', ['plan oplate / prevaljeni presjeci, 1:50 (podloga za izradu plana armature)', 'nacrt spuštenih stropova 1:50', 'detalji ograda, klupčica, pročelja', 'sheme vrata i prozora']],
  ['Izvedbeni projekt (plan armature)', 'Statika', ['armaturni plan građevine', 'krojna lista i popis armature']],
  ['Troškovnik i popis opreme', '', ['troškovnik građevinsko-obrtničkih radova', 'popis opreme (interijerski radovi)']]
];
const slovo = (i) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i] || '';
export const DODATNO = {
  nadzor: {
    oznaka: 'SN', naziv: 'Stručni nadzor',
    novo: () => ({ nadzor: { naziv: 'Stručni nadzor građenja', radovi: 'gradnji', skupina: '3.b', cijena: '', od: ovajMjesec(), mjeseci: 8, produljenje: 80, neaktivnost: 50, prijava: 100, izvjesce: 200, izvjesceGl: 200, putni: false } }),
    ukupno: (po) => ukupnoNadzor(po.nadzor),
    greska: (po) => provjeriNadzor(po.nadzor),
    faze: (po, pid) => [fazaNadzora({ ...po.nadzor, nositelj: po.ured }, pid)]
  },
  interijer: {
    oznaka: 'INT', naziv: 'Interijer',
    novo: () => ({ obuhvat: '', rok: 40, rasvjeta: true, stavke: STAVKE_INT.map(([opis, struka, detalji]) => ({ id: uid(), opis, struka, detalji: detalji.join('\n'), iznos: '' })), dinamika: { INT: [{ t: 'predujam', p: 50 }, { t: 'po završetku', p: 50 }] } }),
    ukupno: (po) => (po.stavke || []).reduce((a, s) => a + (+s.iznos || 0), 0),
    greska: (po) => (!stavkeInt(po).length ? 'Upišite iznos barem jedne stavke.' : po.dinamika.INT.reduce((a, r) => a + (+r.p || 0), 0) !== 100 ? 'Zbroj dinamike plaćanja mora biti 100 %.' : ''),
    faze: (po, pid) => stavkeInt(po).map((s) => ({ id: pid + 'f' + uid(), oznaka: 'INT', naziv: s.opis || 'Interijer', pravilnik: '', dodatno: 'interijer', nositelj: po.ured, iznos: +s.iznos, status: 0, rok: '', suradnici: s.struka ? [{ struka: s.struka, iznos: +s.iznos, suradnikId: '' }] : [], obroci: obroci(po.dinamika.INT, +s.iznos) }))
  }
};
export const ukupnoDodatno = (po) => DODATNO[po.vrsta].ukupno(po);
export const uProjektu = (po, p) => !!p && p.faze.some((f) => f.ponudaId === po.id);
const bez = ({ id, ...x }) => x;

// Podaci o građevini i lokaciji čuvaju se u projektu; ako ih nema, uzimaju se iz ponude iz koje je projekt nastao
const POLJA_LOKACIJE = [['gradjevina', 'Građevina', 'obiteljske kuće (stambene namjene)'], ['cestice', 'Čestica / čestice (k.č.)', 'npr. 2036/2 i 2036/1'], ['ko', 'Katastarska općina (k.o.)', 'npr. Gornji Stenjevec'], ['lokacija', 'Lokacija', 'npr. u Ulici Dubje (Perjavica, Zagreb)'], ['povrsina', 'Površina građevine (m²)', '']];
export const izvornaPonuda = (p, ponude) => (ponude || []).find((x) => !x.vrsta && x.projektId === p.id) || (ponude || []).find((x) => !x.vrsta && p.broj && x.broj === p.broj);
export function lokacijaProjekta(p, ponude) {
  const o = izvornaPonuda(p, ponude) || {};
  const r = Object.fromEntries(POLJA_LOKACIJE.map(([k]) => [k, p[k] ?? o[k] ?? '']));
  if (!r.lokacija && p.lokacija === undefined) r.lokacija = (String(p.naziv || '').match(/\(([^()]+)\)\s*$/) || [])[1] || '';
  return r;
}
export const lokacijaIzPonude = (po) => Object.fromEntries(POLJA_LOKACIJE.filter(([k]) => k !== 'povrsina' || po.vrsta !== 'interijer').map(([k]) => [k, po[k] ?? '']));
// Projekt dopunjen podacima iz ponude (samo prazna polja), ili null ako nema što dopuniti
export function dopuniProjekt(p, po) {
  const novo = Object.entries(lokacijaIzPonude(po)).filter(([k, v]) => String(v).trim() && !String(p[k] ?? '').trim());
  return novo.length ? { ...p, ...Object.fromEntries(novo) } : null;
}
export function LokacijaProjekta({ p, ponude, set }) {
  const l = lokacijaProjekta(p, ponude);
  const sazetak = [l.cestice && 'k.č. ' + l.cestice, l.ko && 'k.o. ' + l.ko, l.lokacija].filter(Boolean).join(', ');
  return (
    <details className="card lokacija"><summary><b>Lokacija i građevina</b> <span className="muted">{sazetak || 'nije upisano'}{!l.cestice && sazetak ? ' · čestica nije upisana' : ''}</span></summary>
      <div className="form">{POLJA_LOKACIJE.map(([k, naslov, pr]) => <label key={k}><span>{naslov}</span><input key={l[k]} type={k === 'povrsina' ? 'number' : 'text'} defaultValue={l[k]} placeholder={pr} onBlur={(e) => { const v = e.target.value.trim(); if (v !== String(l[k])) set((x) => { x[k] = v; }); }} /></label>)}
        <p className="muted small">Ovi se podaci sami upisuju u ponude za stručni nadzor i interijer.</p></div></details>
  );
}

// Podaci naručitelja i građevine za ponudu vezanu uz projekt
export function izProjekta(p, investitori, ponude) {
  const i = investitori.find((x) => x.id === p.investitorId), o = izvornaPonuda(p, ponude);
  const r = { projektId: p.id, investitorId: p.investitorId || '', narucitelj: i?.ime || o?.narucitelj || '', adresa: i?.adresa || o?.adresa || '', mob: i?.tel || o?.mob || '', mail: i?.email || o?.mail || '', ...lokacijaProjekta(p, ponude) };
  if (!r.gradjevina) delete r.gradjevina;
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
  const x = { ...po, status: 'prihvacena' }, zapisi = [{ kolekcija: 'ponude', id: po.id, podaci: bez(x) }];
  if (!uProjektu(po, p)) zapisi.push({ kolekcija: 'projekti', id: p.id, podaci: bez({ ...(dopuniProjekt(p, po) || p), faze: [...p.faze, ...fazeDodatne(po, p.id, p.faze)] }) });
  await spremiZajedno(zapisi);
  return { ponuda: x };
}
export async function ponistiDodatnu(po, p) {
  const moje = p.faze.filter((f) => f.ponudaId === po.id), ids = moje.map((f) => f.id);
  if (moje.some((f) => fakturiranoFaze(f) > 0)) return { greska: 'Dio je već fakturiran, pa se prihvaćanje ne može poništiti.' };
  if (!confirm('Poništiti prihvaćanje ponude ' + po.broj + '? Njezine faze i zadaci uklanjaju se iz projekta.')) return {};
  const x = { ...po, status: 'poslana' };
  await spremiZajedno([
    { kolekcija: 'projekti', id: p.id, podaci: bez({ ...p, faze: p.faze.filter((f) => !ids.includes(f.id)), zadaci: (p.zadaci || []).filter((t) => !ids.includes(t.faza)) }) },
    { kolekcija: 'ponude', id: po.id, podaci: bez(x) }]);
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
export function CijeneDodatne({ d, setD, poM2, struke = [] }) {
  if (d.vrsta === 'nadzor') {
    const polje = (k, l, x = {}) => <label><span>{l}</span><input value={d.nadzor[k]} onChange={(e) => setD((y) => ({ ...y, nadzor: { ...y.nadzor, [k]: e.target.value } }))} {...x} /></label>;
    return (
      <><h3>Nadzor i cijena</h3>
        <div className="card form">
          {polje('radovi', 'Nadzor pri (vrsta radova)', { placeholder: 'npr. gradnji, rekonstrukciji i nadogradnji' })}
          {polje('skupina', 'Skupina građevine')}
          {polje('cijena', 'Mjesečni iznos (€, bez PDV-a)', { type: 'number', step: '0.01', min: 0 })}
          {polje('od', 'Prvi mjesec (za naplatu)', { type: 'month', placeholder: '2027-01' })}
          {polje('mjeseci', 'Pretpostavljeno trajanje (mjeseci)', { type: 'number', min: 1, max: 60 })}
          {polje('produljenje', 'Mjesec nakon tog trajanja (% iznosa)', { type: 'number', min: 0, max: 100 })}
          {polje('neaktivnost', 'Mjesec bez aktivnosti nakon tog trajanja (%)', { type: 'number', min: 0, max: 100 })}
          {polje('prijava', 'Prijava gradilišta (€)', { type: 'number', step: '0.01', min: 0 })}
          {polje('izvjesce', 'Završno izvješće nadzornog inženjera (€)', { type: 'number', step: '0.01', min: 0 })}
          {polje('izvjesceGl', 'Završno izvješće glavnog nadzornog inženjera (€)', { type: 'number', step: '0.01', min: 0 })}
          <label className="chk"><input type="checkbox" checked={!!d.nadzor.putni} onChange={(e) => setD((y) => ({ ...y, nadzor: { ...y.nadzor, putni: e.target.checked } }))} /> troškovi putovanja i smještaja naplaćuju se zasebno</label>
          <p className="muted small">Jednokratni iznosi i postoci preuzeti su iz ponude 244/2026. Stavke bez iznosa ne ulaze u ponudu. Dogovor s investitorom (npr. broj dolazaka) upišite u dodatnu napomenu, ulazi u točku III.</p>
        </div></>
    );
  }
  const stavka = (id, k, v) => setD((x) => ({ ...x, stavke: x.stavke.map((s) => (s.id === id ? { ...s, [k]: v } : s)) }));
  const din = (i, k, v) => setD((x) => ({ ...x, dinamika: { INT: x.dinamika.INT.map((r, j) => (j === i ? { ...r, [k]: v } : r)) } }));
  return (
    <><h3>Stavke i cijene</h3>
      <div className="card">
        <label className="small muted">Što obuhvaća (prostorije)<input style={{ width: '100%' }} value={d.obuhvat} placeholder="npr. dnevni boravak s kuhinjom i dvije kupaonice" onChange={(e) => setD((x) => ({ ...x, obuhvat: e.target.value }))} /></label>
        {d.stavke.map((s, n) => (
          <div key={s.id} className="stavka-int">
            <div className="row"><input style={{ flex: 1, minWidth: 180 }} aria-label={'Naziv stavke ' + (n + 1)} value={s.opis} onChange={(e) => stavka(s.id, 'opis', e.target.value)} />
              <select aria-label={'Izvršitelj: ' + s.opis} value={s.struka || ''} onChange={(e) => stavka(s.id, 'struka', e.target.value)}><option value="">naš rad</option>{struke.map((x) => <option key={x}>{x}</option>)}</select>
              <span><input className="num" type="number" step="0.01" min="0" aria-label={'Iznos: ' + s.opis} value={s.iznos} onChange={(e) => stavka(s.id, 'iznos', e.target.value)} /> €</span>
              <span className="r muted po-m2">{poM2(s.iznos)}</span>
              <button className="x" aria-label={'Ukloni: ' + s.opis} onClick={() => setD((x) => ({ ...x, stavke: x.stavke.filter((y) => y.id !== s.id) }))}>×</button></div>
            <details><summary className="small muted">Što uključuje ({(s.detalji || '').split('\n').filter((l) => l.trim()).length})</summary><textarea aria-label={'Što uključuje: ' + s.opis} rows={Math.max(3, (s.detalji || '').split('\n').length)} value={s.detalji || ''} placeholder="svaki red je jedna točka u ponudi" onChange={(e) => stavka(s.id, 'detalji', e.target.value)} /></details>
          </div>))}
        <button className="link-btn small" onClick={() => setD((x) => ({ ...x, stavke: [...x.stavke, { id: uid(), opis: '', detalji: '', iznos: '', struka: '' }] }))}>+ stavka</button>
        <div className="row small"><label>Rok izrade <input className="pct" type="number" min="1" value={d.rok ?? ''} onChange={(e) => setD((x) => ({ ...x, rok: e.target.value }))} /> radnih dana</label>
          <label className="chk"><input type="checkbox" checked={!!d.rasvjeta} onChange={(e) => setD((x) => ({ ...x, rasvjeta: e.target.checked }))} /> navedi da je projekt rasvjete dio zasebne ponude</label></div>
        <div className="small" style={{ marginTop: 8 }}><span className="muted">Dinamika plaćanja svake stavke: </span>
          {d.dinamika.INT.map((r, i) => <span key={i} className="din"><input className="pct" type="number" value={r.p} onChange={(e) => din(i, 'p', +e.target.value)} />% <input value={r.t} onChange={(e) => din(i, 't', e.target.value)} /></span>)}
          {d.dinamika.INT.reduce((a, r) => a + (+r.p || 0), 0) !== 100 && <span className="err"> zbroj nije 100 %</span>}</div>
        <p className="muted small">Stavke bez iznosa ne ulaze u ponudu. Za usporedbu, u ponudi 252/2026 (215 m² neto) iznosi su bili 4.100, 1.200, 1.300 i 200 €. Svaka stavka s iznosom postaje zasebna faza projekta, a stavka označena strukom ulazi kao iznos za suradnika.</p>
      </div></>
  );
}

// ---------- tekst ponude ----------
const brojMj = (n, gen) => (n === 1 ? (gen ? '1 mjeseca' : '1 mjesec') : n + (n % 10 >= 2 && n % 10 <= 4 && !(n > 10 && n < 20) ? ' mjeseca' : ' mjeseci'));
const Valjanost = ({ d, br = 'VI' }) => <><h3>{br}. Rok valjanosti ponude</h3><p>Sve eventualne promjene i dopune opsega izvršenja radova na zahtjev Naručitelja i Isporučitelja, rješavat će se pisanom dopunom ponudi.</p><p>Rok valjanosti ponude iznosi {d.rokValjanosti || 30} dana. Prihvaćanje ponude nalaže izradu i potpis Ugovora između dviju strana, sukladno prihvaćenoj i obostrano usuglašenoj ponudi.</p><p>S poštovanjem,</p></>;
const Narucitelj = ({ d }) => <p>naručitelj: {d.narucitelj}<br />adresa: {d.adresa}{d.mob && <><br />mob: {d.mob}</>}{d.mail && <><br />mail: {d.mail}</>}</p>;
const cestica = (d) => (/,| i /.test(d.cestice) ? 'na česticama oznaka' : 'na čestici oznake') + ' k.č. ' + POVEZNO(d.cestice) + ', k.o. ' + POVEZNO(d.ko) + (d.lokacija ? ', ' + d.lokacija : '');
export function TekstDodatne(p) { return p.d.vrsta === 'nadzor' ? <TekstNadzora {...p} /> : <TekstInterijera {...p} />; }

// Tekst i način obračuna prema ponudama ureda 244/2026 i 257/2026
function TekstNadzora({ d, u, B, PB }) {
  const n = d.nadzor, mj = Math.round(+n.mjeseci || 0);
  const cijene = [
    +n.prijava > 0 && ['prijava gradilišta', iznos(n.prijava) + ' eur', ' – jednokratna uplata'],
    ['glavni nadzor, odnosno nadzor nad ispunjavanjem temeljnog zahtjeva meh. otpornosti i stabilnosti te instalacija vodoopskrbe i odvodnje', iznos(n.cijena) + ' eur/mjesečno', ''],
    +n.izvjesce > 0 && ['završno izvješće nadzornog inženjera (za GO i ViO)', iznos(n.izvjesce) + ' eur', ' – jednokratna uplata'],
    +n.izvjesceGl > 0 && ['završno izvješće glavnog nadzornog inženjera', iznos(n.izvjesceGl) + ' eur', ' – jednokratna uplata'],
    n.putni && ['troškovi putovanja i smještaja stručnog nadzora na gradilište', 'uplata prema predočenim troškovima', '']
  ].filter(Boolean);
  const ovlastenje = u.ovlastenje.replace('građenja i nadzora nad građenjem', 'građenja i stručnog nadzora nad građenjem').replace('ovlašteni inženjeri arhitekture.', 'ovlašteni inženjeri arhitekture te osobe za provođenje stručnog nadzora.');
  return (
    <>
      {B('uvod', <><Narucitelj d={d} /><p>za provedbu <b>stručnog nadzora građenja</b> pri {POVEZNO(n.radovi)} {POVEZNO(d.gradjevina)} {cestica(d)}.</p></>)}
      {PB('I')}
      {B('I', <><h3>I. Projektni ured, ovlaštenja i potvrde o stručnim ispitima</h3><p>{ovlastenje}</p></>)}
      {PB('II')}
      {B('II', <>
        <h3>II. Predmet ponude</h3>
        <p>Prema važećem Zakonu o gradnji nadzor nad izgradnjom stambene građevine{n.skupina ? ' skupine ' + n.skupina : ''} podrazumijeva nadzor nad ispunjavanjem temeljnog zahtjeva mehaničke otpornosti i stabilnosti te instalacija vodoopskrbe i odvodnje, odnosno ostalih struka (elektroinstalacije, strojarske instalacije).</p>
        <p><b>Nadzor započinje upisom u građevinski dnevnik svih sudionika u gradnji te obavljanjem pripremnih radova</b> (zaštita gradilišta, postavljanje građevinske ploče...). Nadzorni inženjer nadzire građenje u odnosu na usklađenost građenja s glavnim projektom, Zakonom o gradnji, posebnim propisima i pravilima struke. Nadzorni inženjer upoznaje pisanom obaviješću investitora sa svim nedostacima odnosno nepravilnostima koje uoči u glavnom projektu i tijekom građenja.</p>
        <p><b>Nadzor završava izvedbom svih radova do pune gotovosti i sigurnosti, provjerom i puštanjem u pogon svih infrastrukturnih sustava (struja, rasvjeta, bojler, dizalica topline...) i sastavljanjem Završnih izvješća svih struka koje provode stručni nadzor.</b> Provođenje nadzora nije određeno brojem izlazaka na teren već prema potrebama gradilišta u intenzitetu koji je potreban da se svi radovi odrade kvalitetno. Obračun počinje s danom prijave početka gradilišta i završava s isporučenim završnim izvješćem nadzornog inženjera, odnosno zatvaranjem e-građevinskog dnevnika.</p>
      </>)}
      {PB('III')}
      {B('III', <><h3>III. Cijena ponude</h3><p>Pretpostavljeno trajanje radova je {brojMj(mj)}. Ukoliko se trajanje građenja produlji svaki slijedeći mjesec se obračunava sa {postotak(n.produljenje, 80)}% ponuđene cijene mjesečnog nadzora. Također, nakon {brojMj(mj, true)} u slučaju neaktivnosti na gradilištu za tekući mjesec se obračunava {postotak(n.neaktivnost, 50)}% ugovorenog mjesečnog paušala.{d.napomena && ' ' + d.napomena}</p></>)}
      <p>{cijene.map(([l, iz, kraj], i) => <span key={l}>{i > 0 && <br />}{'abcde'[i]}) {l} – <b>{iz}{kraj}</b></span>)}</p>
      {B('III-pdv', <p><i>{u.pdv ? 'Cijene su prikazane bez PDV-a. Na navedene iznose obračunava se PDV od 25 %.' : u.naziv + ' nije u sustavu PDV-a te se PDV ne obračunava.'}</i></p>)}
      {PB('IV')}
      {B('IV', <><h3>IV. Predmet isporuke i obveze stručnog nadzora</h3>
        <ul>{['Potpisati Ugovor o stručnom nadzoru s investitorom o obavljanju stručnog nadzora', 'Otvoriti e-građevinski dnevnik, provjeriti valjanost isprava i unijeti ih u e-građevinski dnevnik', 'Redovno unositi podatke u e-građevinski dnevnik pri njegovu otvaranju i daljnjem vođenju', 'Pratiti da se gradnja izvodi u skladu s građevinskom dozvolom i svim mapama glavnog projekta, odnosno izvedbenog projekta (ako je izrađen)', 'Pratiti da se pri ugradnji koriste građevni proizvodi s dokazima sukladnosti', 'Uvidjeti eventualne nepravilnosti te tražiti njihovo uklanjanje i/ili ispravljanje te zaustaviti radove ako postoji odstupanje od projekta', 'Unijeti u e-građevinski dnevnik sve ateste koje pribavlja izvođač (ukoliko ih voditelj gradilišta ne unese što je njegova obveza)', 'Unijeti u e-građevinski dnevnik sva tehnička ispitivanja koja ishođuje izvođač (ukoliko ih voditelj gradilišta ne unese što je njegova obveza)', 'Koordinacija izvođenja u skladu s izvedbenim projektom', 'Sastaviti i potpisati završno izvješće nadzornog inženjera i glavnog nadzornog inženjera', 'Unijeti u e-građevinski dnevnik sve potrebne izjave', 'Sudjelovati na tehničkom pregledu'].map((l) => <li key={l}>{l}</li>)}</ul></>)}
      {PB('V')}
      {B('V', <><h3>V. Način/dinamika plaćanja</h3><p>Obračun i plaćanje ugovorenih poslova obavit će se putem računa i u skladu s Ugovorom te prema ovoj ponudi:</p><ul className="dash"><li>Mjesečno</li><li>Po završetku izrade završnog izvješća</li></ul></>)}
      {PB('VII')}
      {B('VII', <Valjanost d={d} />)}
    </>
  );
}

// Tekst prema ponudi ureda 252/2026
function TekstInterijera({ d, u, B, PB }) {
  const uk = ukupnoDodatno(d), st = stavkeInt(d), slova = st.map((_, i) => slovo(i));
  const izvedbeni = st.some((s) => /izvedbeni/i.test(s.opis)), troskovnik = st.some((s) => /troškovnik/i.test(s.opis));
  return (
    <>
      {B('uvod', <><Narucitelj d={d} /><p>za izradu projektne dokumentacije za manje zahtjevnu građevinu (<b>projekt interijera s detaljima za izvedbu</b>) {POVEZNO(d.gradjevina)} {cestica(d)}.{+d.povrsina > 0 && ' Netto površina iznosi ' + d.povrsina + ' m2.'}{d.obuhvat && ' Projekt interijera obuhvaća: ' + d.obuhvat + '.'}</p></>)}
      {PB('I')}
      {B('I', <><h3>I. Projektni ured, ovlaštenja i potvrde o stručnim ispitima</h3><p>{u.ovlastenje}</p></>)}
      {PB('II')}
      {B('II', <>
        <h3>II. Predmet ponude</h3><p>Ponuda uključuje:</p>
        {st.map((s, i) => <div key={s.id}><p><b>{slovo(i)}. {s.opis}</b></p>{(s.detalji || '').trim() && <ul className="dash">{s.detalji.split('\n').filter((l) => l.trim()).map((l, j) => <li key={j}>{l.trim()}</li>)}</ul>}</div>)}
        {d.rasvjeta && <div><p className="opcija"><b>{slovo(st.length)}. Projekt rasvjete</b></p><ul className="dash"><li className="opcija">Napomena: projekt rasvjete dio je zasebne ponude, a dijelovi projekta rasvjete bit će prikazani kroz projekt interijera iz ove ponude</li></ul></div>}
        <p>Ovom ponudom nisu obuhvaćene slijedeće usluge:</p>
        <ul>{['geodetski postupci (geod. podaci za projekt, iskolčenje, upis zgrade...)', 'projekt hortikulture', 'stručni nadzor građenja / projektni nadzor', 'elaborat etažiranja', 'energetski certifikat', 'profesionalne realistične 3D vizualizacije', 'projektiranje smart home (KNX) instalacije', 'projekt sustava alternativnih izvora energije (solarni paneli, fotonap. ćelije), ovisno o kW', 'izlazak na teren (zasebno se naplaćuje prema dogovoru s investitorom)', 'obilazak salona/trgovina s investitorom (zasebno se naplaćuje prema dogovoru s investitorom)'].map((l) => <li key={l}>{l}</li>)}</ul>
      </>)}
      {PB('III')}
      <h3 className="pb">III. Cijena ponude</h3>
      {B('III-uvod', <><p>Cijena izrade svih gore navedenih usluga iznosi:</p><p><b>Sažeti izračun po fazama izrade projektne dokumentacije:</b></p></>)}
      <table className="doc-tab"><thead><tr><th /><th>vrsta projekta{+d.povrsina > 0 ? ' (neto površina prostora cca ' + d.povrsina + ' m2)' : ''}</th><th className="r">ukupno (eur)</th></tr></thead>
        <tbody>{st.map((s, i) => <tr key={s.id}><td>{slovo(i)}</td><td>{s.opis}</td><td className="r">{iznos(s.iznos)}</td></tr>)}
          {d.rasvjeta && <tr><td className="opcija">{slovo(st.length)}</td><td className="opcija">Projekt rasvjete (dio zasebne ponude)</td><td className="r opcija">{iznos(0)}</td></tr>}
          <tr className="tot"><td className="tot" colSpan={2}>ukupno projekt {slova.join('+')} bez PDV-a</td><td className="r tot">{iznos(uk)}</td></tr>
          {u.pdv ? <><tr><td colSpan={2}>PDV 25 %</td><td className="r">{iznos(uk * 0.25)}</td></tr><tr className="tot"><td className="tot" colSpan={2}>sveukupno s PDV-om</td><td className="r tot">{iznos(uk * 1.25)}</td></tr></> : <tr><td colSpan={3} className="small">nije u sustavu PDV-a</td></tr>}</tbody></table>
      {B('III-nap', <>{izvedbeni && <p>*Napomena:<br />Izvedbeni projekt nije obvezan, ali je poželjan za investitora jer olakšava razvoj gradilišta i komunikaciju između sudionika.</p>}<p>{u.izdaje}</p>{d.napomena && <p>{d.napomena}</p>}</>)}
      {PB('IV')}
      {B('IV', <><h3>IV. Predmet isporuke</h3><ul><li>Projekt interijera{izvedbeni ? ' i izvedbeni projekt – predaju' : ' – predaje'} se investitoru na hrvatskom jeziku u papirnatom obliku u 1 primjerku te u digitalnom obliku u pdf formatu.</li>{troskovnik && <li>Troškovnik – predaje se investitoru u digitalnom obliku</li>}</ul></>)}
      {PB('V')}
      {B('V', <><h3>V. Rok izrade</h3><ul><li>Rok za izradu projekta interijera{izvedbeni ? ' i izvedbenog projekta' : ''} iznosi {POVEZNO(d.rok)} radnih dana</li></ul></>)}
      {PB('VI')}
      <h3>VI. Način/dinamika plaćanja</h3>
      <ul><li>{slova.length > 1 ? 'Faze ' + slova.join(', ') : 'Faza A'} – {d.dinamika.INT.map((r) => r.p + '% ' + r.t).join(', ')}</li><li>Računi će se izrađivati za svaku pojedinačnu fazu projekta</li></ul>
      {PB('VII')}
      {B('VII', <Valjanost d={d} br="VII" />)}
    </>
  );
}

export const opcijaProjekta = (p) => oznakaP(p) + ' · ' + p.naziv;
