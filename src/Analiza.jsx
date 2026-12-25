import { useEffect, useRef, useState } from 'react';
import { spremi, obrisi } from './firebase.js';
import { uid, FAZE } from './calc.js';
import { STAVKE, NIJE_OBUHVACENO, novaPonuda } from './Ponude.jsx';
import { NAMJENE, PAKETI, KVALITETA, DODACI, dopuni, aktivniDodaci, postotakCijene, PROGRAM, OBLIKOVANJE, FAZE_OPIS, KOEF, VRSTA_NAZIV, PAUSAL_DO, RASPON, novaAnaliza, sobeAnalize, obracun, faktorCijene, skalirajStavku, upozorenja, projektniZadatak } from './analiza-podaci.js';

const bez = ({ id, ...x }) => x;
const br = (x, d = 0) => (+x || 0).toLocaleString('hr-HR', { maximumFractionDigits: d });
const m2 = (x) => br(x, 1) + ' m²';
const e = (x) => br(Math.round(x)) + ' €';
const na = (x, k) => Math.round(x / k) * k;
const hrDatum = (d) => (d ? d.split('-').reverse().join('.') + '.' : '');

const stavkePonude = (a, f) => a.faze.flatMap((o) => STAVKE[o].map(([opis, iz, struka]) => ({ id: uid(), faza: o, opis, iznos: skalirajStavku(opis, iz, f), struka })));

function izracun(a) {
  const o = obracun(sobeAnalize(a), a.par);
  const f = faktorCijene(o.obracunska, postotakCijene(a));
  const stavke = stavkePonude(a, f);
  const faze = Object.fromEntries(Object.keys(STAVKE).map((x) => [x, STAVKE[x].reduce((s, [opis, iz]) => s + skalirajStavku(opis, iz, f), 0)]));
  return { o, f, faze, cijena: stavke.reduce((s, x) => s + x.iznos, 0), gradnja: o.bruto * (+a.par.cijenaM2 || 0) };
}

// ---------- popis ----------
export function Analize({ analize, ponude, invMap, otvori }) {
  if (analize === null) return <p>Učitavanje…</p>;
  const nova = () => { const id = 'an-' + uid(); spremi('analize', id, novaAnaliza()).then(() => otvori(id)); };
  return (
    <>
      <div className="row"><h1>Analiza potreba</h1><span className="sp" /><button className="primary" onClick={nova}>+ Nova analiza</button></div>
      <p className="muted">Popis želja investitora s okvirnom cijenom. Iz analize nastaje ponuda, a prihvaćena ponuda prenosi je u projekt kao projektni zadatak.</p>
      {analize.length === 0 ? <p className="muted">Još nema analiza.</p> :
        <table><thead><tr><th>Investitor</th><th className="hm">Lokacija</th><th className="hm">Datum</th><th className="r">Površina</th><th className="r">Okvirna cijena</th><th>Ponuda</th></tr></thead>
          <tbody>{analize.map(dopuni).map((a) => { const r = izracun(a); const po = (ponude || []).find((p) => p.id === a.ponudaId); return (
            <tr key={a.id} className="link" onClick={() => otvori(a.id)}><td><b>{invMap[a.investitorId]?.ime || a.ime || 'Bez imena'}</b></td><td className="hm">{a.lokacija || '—'}</td><td className="hm">{hrDatum(a.datum)}</td><td className="r">{br(r.o.obracunska)} m²</td><td className="r">{e(r.cijena)}</td>
              <td>{po ? <span className={'pill p-' + po.status}>{po.broj}</span> : <span className="muted small">nije izrađena</span>}</td></tr>); })}</tbody></table>}
    </>
  );
}

// ---------- jedna analiza ----------
const KORACI = [['osnovno', 'Investitor'], ['program', 'Prostorije'], ['oblik', 'Oblikovanje'], ['cijena', 'Faze i cijena'], ['pregled', 'Pregled']];

export function Analiza({ a: zapis, investitori, ponude, natrag, otvoriPonudu, otvoriProjekt }) {
  const a = dopuni(zapis);
  const [d, setD] = useState(a);
  const [korak, setKorak] = useState('osnovno');
  const [stanje, setStanje] = useState('');
  const zadnje = useRef(a);
  const ceka = useRef(null);
  const zapisi = () => { clearTimeout(ceka.current); ceka.current = null; return spremi('analize', a.id, bez(zadnje.current)).then(() => setStanje('Spremljeno')).catch((x) => setStanje('Nije spremljeno: ' + x.message)); };
  useEffect(() => () => { if (ceka.current) zapisi(); }, []);
  const set = (fn) => { const k = structuredClone(zadnje.current); fn(k); zadnje.current = k; setD(k); setStanje('Spremam…'); clearTimeout(ceka.current); ceka.current = setTimeout(zapisi, 700); };

  const r = izracun(d);
  const po = (ponude || []).find((p) => p.id === d.ponudaId);
  const inv = investitori.find((i) => i.id === d.investitorId);
  const ime = inv?.ime || d.ime;
  const i = KORACI.findIndex(([k]) => k === korak);
  const idi = (k) => { setKorak(k); window.scrollTo(0, 0); };

  const izAnalize = () => ({
    analizaId: a.id, investitorId: d.investitorId, narucitelj: ime, adresa: inv?.adresa || '', mob: inv?.tel || d.mob, mail: inv?.email || d.mail,
    gradjevina: NAMJENE[d.namjena][1], cestice: d.cestice, ko: d.ko, lokacija: d.lokacija, povrsina: Math.round(r.o.gradjevina), bazeni: r.o.bazen ? [{ povrsina: Math.round(r.o.bazen) }] : [],
    faze: d.faze, stavke: stavkePonude(d, r.f), projektniZadatak: projektniZadatak(d, a.id)
  });
  const napravi = async (ured) => {
    if (!ime) { idi('osnovno'); return alert('Upišite ime investitora.'); }
    if (!d.faze.length) return alert('Odaberite barem jednu fazu.');
    const p = { ...novaPonuda(ponude || [], ured), ...izAnalize() };
    const id = 'po-' + p.broj.replace('/', '-');
    await spremi('ponude', id, p);
    set((k) => (k.ponudaId = id)); await zapisi(); otvoriPonudu(id);
  };
  const azuriraj = async () => {
    if (!confirm('Prenijeti novu površinu, faze, cijene i projektni zadatak u ponudu ' + po.broj + '? Ručno promijenjene cijene u ponudi bit će zamijenjene.')) return;
    const { povrsina, bazeni, faze, stavke, projektniZadatak: pz } = izAnalize();
    const osnova = novaPonuda([], po.ured).dinamika;
    await spremi('ponude', po.id, { ...bez(po), povrsina, bazeni, faze, stavke, projektniZadatak: pz, dinamika: { ...osnova, ...po.dinamika } }); otvoriPonudu(po.id);
  };

  return (
    <>
      <button className="link-btn" onClick={natrag}>← Analiza potreba</button>
      <div className="row"><h1>{ime || 'Nova analiza'}</h1><span className="sp" /><span className="muted small" role="status">{stanje}</span></div>
      <div className="koraci">{KORACI.map(([k, l], j) => <button key={k} className={'korak' + (k === korak ? ' on' : '')} aria-current={k === korak ? 'step' : undefined} onClick={() => idi(k)}><i>{j + 1}</i>{l}</button>)}</div>
      <div className="an">
        <div>
          {korak === 'osnovno' && <Osnovno d={d} set={set} investitori={investitori} inv={inv} />}
          {korak === 'program' && <Program d={d} set={set} />}
          {korak === 'oblik' && <Oblik d={d} set={set} />}
          {korak === 'cijena' && <Cijena d={d} set={set} r={r} />}
          {korak === 'pregled' && (
            <>
              <h2>Projektni zadatak</h2>
              <p className="muted">Ovo se sprema u ponudu i nakon prihvaćanja prelazi u projekt.</p>
              <div className="card"><Zadatak z={projektniZadatak(d, a.id)} /></div>
              {po ? (
                <div className="card">
                  <b>Ponuda {po.broj} izrađena je iz ove analize.</b>
                  <p className="muted">{po.projektId ? 'Ponuda je prihvaćena, pa izmjene analize više ne mijenjaju ni ponudu ni projekt.' : 'Izmjene analize ne mijenjaju ponudu dok ih sami ne prenesete.'}</p>
                  <div className="row"><button className="primary" onClick={() => otvoriPonudu(po.id)}>Otvori ponudu {po.broj}</button>
                    {po.projektId ? <button onClick={() => otvoriProjekt(po.projektId)}>Otvori projekt</button> : <button onClick={azuriraj}>Prenesi izmjene u ponudu</button>}</div>
                </div>
              ) : (
                <div className="card">
                  <b>Napravi ponudu iz analize</b>
                  <p className="muted">U ponudu se prenose investitor, lokacija, površina, odabrane faze i cijene. Sve možete dotjerati u kartici Ponude.</p>
                  <div className="row">{['Studio Bokalab', 'Aksilap534'].map((u) => <button key={u} className="primary" onClick={() => napravi(u)}>Ponuda · {u}</button>)}
                    <span className="sp" /><button onClick={() => { if (!confirm('Obrisati ovu analizu?')) return; clearTimeout(ceka.current); ceka.current = null; obrisi('analize', a.id).then(natrag); }}>Obriši analizu</button></div>
                </div>
              )}
            </>
          )}
          <div className="row dalje">{i > 0 && <button onClick={() => idi(KORACI[i - 1][0])}>← {KORACI[i - 1][1]}</button>}<span className="sp" />{i < KORACI.length - 1 && <button className="primary" onClick={() => idi(KORACI[i + 1][0])}>{KORACI[i + 1][1]} →</button>}</div>
        </div>
        <Sazetak d={d} r={r} />
      </div>
    </>
  );
}

function Sazetak({ d, r }) {
  const { o } = r;
  const up = upozorenja(d);
  return (
    <aside className="sazetak">
      <div className="card">
        <div className="muted small">Okvirna cijena projekta ({d.faze.join('+') || 'bez faza'})</div>
        <div className="raspon">{d.faze.length ? br(na(r.cijena * RASPON[0], 100)) + ' – ' + br(na(r.cijena * RASPON[1], 100)) + ' €' : '—'}</div>
        <div className="muted small">bez PDV-a</div>
        <h3>Kako smo došli do površine</h3>
        <dl className="racun">
          <dt>Zbroj prostorija</dt><dd>{m2(o.neto)}</dd>
          <dt>+ hodnici i stubište ({d.par.komunikacije} %)</dt><dd>{m2(o.kom)}</dd>
          <dt>+ zidovi ({d.par.zidovi} %)</dt><dd>{m2(o.zid)}</dd>
          <dt className="zb">Bruto površina kuće</dt><dd className="zb">{m2(o.bruto)}</dd>
          {['natkriveno', 'otvoreno', 'nadstresnica', 'bazen'].filter((v) => o[v]).map((v) => [<dt key={v}>+ {VRSTA_NAZIV[v]} {br(o[v], 1)} × {br(KOEF[v], 2)}</dt>, <dd key={v + 'd'}>{m2(o[v] * KOEF[v])}</dd>])}
          <dt className="zb">Obračunska površina</dt><dd className="zb">{m2(o.obracunska)}</dd>
        </dl>
        <h3>Procjena gradnje</h3>
        <div><b>oko {e(na(r.gradnja, 1000))}</b></div>
        <div className="muted small">{br(o.bruto)} m² × {br(d.par.cijenaM2)} €/m², bez PDV-a, uređenja okoliša, bazena i terasa</div>
        {r.gradnja > 0 && d.faze.length > 0 && <div className="small udio">Projekt je oko <b>{br(r.cijena / r.gradnja * 100, 1)} %</b> vrijednosti gradnje.</div>}
      </div>
      {up.length > 0 && <div className="card paziti"><b>Razjasniti s investitorom</b><ul>{up.map((t) => <li key={t}>{t}</li>)}</ul></div>}
    </aside>
  );
}

function Polje({ l, k, d, set, ...x }) { return <label><span>{l}</span><input value={d[k] || ''} onChange={(ev) => set((y) => (y[k] = ev.target.value))} {...x} /></label>; }

function Odabir({ l, k, d, set, op }) {
  return <div className="polje"><span>{l}</span><span className="seg" role="group" aria-label={l}>{op.map(([v, t]) => <button key={v} className={'cip' + (d[k] === v ? ' da' : '')} aria-pressed={d[k] === v} onClick={() => set((y) => (y[k] = v))}>{t}</button>)}</span></div>;
}

function Osnovno({ d, set, investitori, inv }) {
  return (
    <>
      <h2>Tko gradi i gdje</h2>
      <div className="card form">
        <label><span>Postojeći investitor</span><select value={d.investitorId} onChange={(ev) => set((k) => (k.investitorId = ev.target.value))}><option value="">— novi investitor —</option>{investitori.map((i) => <option key={i.id} value={i.id}>{i.ime}</option>)}</select></label>
        {!inv && <><Polje l="Ime i prezime / naziv" k="ime" d={d} set={set} /><Polje l="Mobitel" k="mob" d={d} set={set} type="tel" /><Polje l="E-mail" k="mail" d={d} set={set} type="email" /></>}
        <Polje l="Lokacija" k="lokacija" d={d} set={set} placeholder="npr. u Ulici Dubje (Zagreb)" />
        <Polje l="Čestica (k.č.)" k="cestice" d={d} set={set} />
        <Polje l="Katastarska općina (k.o.)" k="ko" d={d} set={set} />
        <Polje l="Površina parcele (m²)" k="parcela" d={d} set={set} type="number" />
      </div>
      <h2>Što se gradi</h2>
      <div className="card form">
        <Odabir l="Vrsta građevine" k="namjena" d={d} set={set} op={Object.entries(NAMJENE).map(([k, [l]]) => [k, l])} />
        <Odabir l="Vrsta zahvata" k="zahvat" d={d} set={set} op={[['nova', 'Nova gradnja'], ['rekonstrukcija', 'Rekonstrukcija']]} />
        <Odabir l="Zaštićeno područje" k="zasticeno" d={d} set={set} op={[['ne', 'Ne'], ['da', 'Da'], ['nepoznato', 'Ne znamo']]} />
        <Polje l="Kada treba dokumentacija" k="rok" d={d} set={set} placeholder="npr. do ljeta 2027." />
        <Odabir l="Je li rok hitan" k="hitno" d={d} set={set} op={[['ne', 'Ne'], ['da', 'Da']]} />
      </div>
      <h2>Kako će se kuća koristiti</h2>
      <div className="card form">
        <Polje l="Broj ukućana" k="ukucana" d={d} set={set} placeholder="npr. 2 odraslih, 2 djece" />
        <Polje l="Budžet za gradnju (€, bez PDV-a)" k="budzet" d={d} set={set} type="number" />
        <Polje l="Željeni početak gradnje" k="pocetak" d={d} set={set} placeholder="npr. proljeće 2028." />
        <label><span>Navike i posebne želje</span><textarea rows={4} value={d.zelje} onChange={(ev) => set((k) => (k.zelje = ev.target.value))} placeholder="Što im je najvažnije, što im smeta u sadašnjem domu, imaju li ljubimce, planiraju li faznu gradnju…" /></label>
      </div>
    </>
  );
}

function Program({ d, set }) {
  const uSobu = (id, k, v) => set((x) => { x.sobe[id] = { ...x.sobe[id], [k]: v }; });
  const uDod = (i, k, v) => set((x) => { x.dodatne[i][k] = v; });
  const komadi = (kom, na2, naziv) => <span className="kom"><button aria-label={'Manje: ' + naziv} disabled={!(+kom > 0)} onClick={() => na2(+kom - 1)}>−</button><b>{+kom || 0}</b><button aria-label={'Više: ' + naziv} onClick={() => na2((+kom || 0) + 1)}>+</button></span>;
  return (
    <>
      <h2>Koje prostorije trebaju i koliko velike</h2>
      <p className="muted">Broj 0 znači da prostorija nije potrebna. Upisane su uobičajene veličine iz vaše tablice, a preporučeni raspon stoji uz svaku prostoriju.</p>
      {PROGRAM.map(([g, sobe]) => (
        <section className="card" key={g}>
          <div className="row"><h3>{g}</h3><span className="sp" /><span className="muted">{m2(sobe.reduce((s, x) => s + (+d.sobe[x.id]?.kom || 0) * (+d.sobe[x.id]?.m2 || 0), 0))}</span></div>
          {sobe.map((s) => { const v = d.sobe[s.id] || { kom: 0, m2: s.m2, nap: '' }; const on = +v.kom > 0; const izvan = on && s.do && (+v.m2 < s.od || +v.m2 > s.do); return (
            <div key={s.id} className={'soba' + (on ? '' : ' off')}>
              <div className="ime"><b>{s.naziv}</b><div className="muted small">{s.opis}{s.do ? ' Preporuka ' + s.od + '–' + s.do + ' m².' : ''}</div></div>
              {komadi(v.kom, (x) => uSobu(s.id, 'kom', x), s.naziv)}
              {on ? <label className={'vel' + (izvan ? ' izvan' : '')} title={izvan ? 'Izvan preporučenog raspona' : ''}><input aria-label={'Veličina: ' + s.naziv} type="number" min="0" step="0.5" value={v.m2} onChange={(ev) => uSobu(s.id, 'm2', ev.target.value)} /> m²</label> : <span className="vel" />}
              {on && <input className="nap" aria-label={'Napomena: ' + s.naziv} placeholder="napomena investitora…" value={v.nap || ''} onChange={(ev) => uSobu(s.id, 'nap', ev.target.value)} />}
            </div>); })}
        </section>))}
      <section className="card">
        <h3>Dodatne prostorije</h3>
        {d.dodatne.map((s, i) => (
          <div key={s.id} className="soba">
            <input className="ime" aria-label="Naziv prostorije" placeholder="naziv prostorije" value={s.naziv} onChange={(ev) => uDod(i, 'naziv', ev.target.value)} />
            {komadi(s.kom, (x) => uDod(i, 'kom', x), s.naziv)}
            <label className="vel"><input aria-label="Veličina" type="number" min="0" value={s.m2} onChange={(ev) => uDod(i, 'm2', ev.target.value)} /> m²</label>
            <span className="nap row"><select aria-label="Vrsta površine" value={s.v} onChange={(ev) => uDod(i, 'v', ev.target.value)}>{Object.entries(VRSTA_NAZIV).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button className="x" aria-label="Ukloni prostoriju" onClick={() => set((x) => x.dodatne.splice(i, 1))}>×</button></span>
          </div>))}
        <button className="link-btn" onClick={() => set((x) => x.dodatne.push({ id: uid(), naziv: '', kom: 1, m2: 10, v: 'zatvoreno', nap: '' }))}>+ dodaj prostoriju</button>
      </section>
    </>
  );
}

function Oblik({ d, set }) {
  const kl = (g, s) => g + '|' + s;
  const SLJ = { '': 'da', da: 'ne', ne: '' };
  return (
    <>
      <h2>Kako kuća treba izgledati i što uključuje</h2>
      <p className="muted">Jedan klik znači <span className="cip da">želi</span>, drugi <span className="cip ne">ne želi</span>, a treći briše odgovor.</p>
      {OBLIKOVANJE.map((g) => (
        <section className="card" key={g.naziv}>
          <h3>{g.naziv}</h3>
          <div className="cipovi">{g.stavke.map((s) => { const v = d.oblik[kl(g.naziv, s.naziv)] || {}; return (
            <span key={s.naziv} className="cip-w"><button className={'cip ' + (v.o || '')} aria-label={s.naziv + ': ' + ({ da: 'želi', ne: 'ne želi' }[v.o] || 'bez odgovora')} onClick={() => set((x) => { const n = SLJ[v.o || '']; if (n) x.oblik[kl(g.naziv, s.naziv)] = { ...v, o: n }; else delete x.oblik[kl(g.naziv, s.naziv)]; })}>{s.naziv}</button>
              {s.izvedbe && v.o === 'da' && <select aria-label={'Izvedba: ' + s.naziv} value={v.izv || ''} onChange={(ev) => set((x) => (x.oblik[kl(g.naziv, s.naziv)].izv = ev.target.value))}><option value="">izvedba…</option>{s.izvedbe.map((z) => <option key={z}>{z}</option>)}</select>}</span>); })}</div>
          <input className="nap" aria-label={'Napomena: ' + g.naziv} placeholder={g.savjet} value={d.oblikNap[g.naziv] || ''} onChange={(ev) => set((x) => (x.oblikNap[g.naziv] = ev.target.value))} />
        </section>))}
    </>
  );
}

function Cijena({ d, set, r }) {
  const par = (k, l) => <label><span>{l}</span><input type="number" value={d.par[k]} onChange={(ev) => set((x) => (x.par[k] = ev.target.value))} /></label>;
  const dod = aktivniDodaci(d);
  const post = postotakCijene(d);
  const preko = r.o.obracunska > PAUSAL_DO;
  return (
    <>
      <h2>Koliko projekta investitoru treba</h2>
      <div className="paketi">{PAKETI.map(([l, f, opis]) => { const on = f.join() === d.faze.join(); return (
        <button key={l} className={'paket' + (on ? ' on' : '')} aria-pressed={on} onClick={() => set((x) => (x.faze = [...f]))}><b>{l}</b><span className="muted small">{opis}</span><span className="pk">{e(f.reduce((s, o) => s + r.faze[o], 0))}</span><span className="muted small">faze {f.join(' + ')}</span></button>); })}</div>
      <h3>Faze po izboru</h3>
      {Object.keys(STAVKE).map((o) => (
        <label key={o} className={'card faza' + (d.faze.includes(o) ? '' : ' off')}>
          <input type="checkbox" checked={d.faze.includes(o)} onChange={() => set((x) => (x.faze = x.faze.includes(o) ? x.faze.filter((f) => f !== o) : [...x.faze, o].sort()))} />
          <span><b>{o} · {FAZE[o][0]}</b><br /><span className="muted">{FAZE_OPIS[o]}</span></span>
          <b className="r">{e(r.faze[o])}</b>
        </label>))}
      <div className="card row"><b>Zbroj odabranih faza</b><span className="sp" /><b>{e(r.cijena)}</b></div>
      <details className="card"><summary>Što nije uključeno u cijenu</summary><ul>{NIJE_OBUHVACENO.map((t) => <li key={t}>{t}</li>)}</ul></details>
      <h2>Očekivana kvaliteta gradnje</h2>
      <p className="muted">Služi samo za procjenu gradnje i ne mijenja cijenu projekta.</p>
      <div className="paketi tri">{KVALITETA.map(([l, c, opis]) => { const on = +d.par.cijenaM2 === c; return <button key={l} className={'paket' + (on ? ' on' : '')} aria-pressed={on} onClick={() => set((x) => (x.par.cijenaM2 = c))}><b>{l}</b><span className="muted small">{opis}</span><span className="pk">{br(c)} €/m²</span></button>; })}</div>
      <h2>Kako se računa</h2>
      <div className="card">
        <p>Prikazani raspon ide od 10 % ispod do 15 % iznad zbroja faza, a u ponudu se prenosi točan zbroj.</p>
        <p>Polazi se od cijena u predlošku ponude za {PAUSAL_DO} m². Do {PAUSAL_DO} m² cijena je paušalna, a iznad toga raste s površinom, kako piše i u vašim ponudama.</p>
        <p><b>{preko ? 'Obračunska površina je ' + br(r.o.obracunska) + ' m², pa se cijene množe s ' + br(r.o.obracunska / PAUSAL_DO, 2) + '.' : 'Obračunska površina je ' + br(r.o.obracunska) + ' m², pa vrijedi paušal.'}</b> Naknade za podnošenje zahtjeva ne rastu s površinom.</p>
        {(dod.length > 0 || post !== 0) && <p>Povećanje zbog okolnosti: <b>{br(post, 1)} %</b>{dod.length > 0 && ' (' + dod.map((k) => DODACI[k].toLowerCase() + ' ' + (+d.par[k] || 0) + ' %').join(', ') + ')'}.</p>}
        <details><summary>Promijeni pretpostavke</summary>
          <div className="form">{par('komunikacije', 'Hodnici i stubište (%)')}{par('zidovi', 'Debljina zidova (%)')}{par('cijenaM2', 'Cijena gradnje (€/m²)')}{Object.entries(DODACI).map(([k, l]) => <span key={k}>{par(k, l + ' (+ %)')}</span>)}{par('korekcija', 'Ostala korekcija cijene (%)')}</div>
          <p className="muted small">Postoci za rekonstrukciju, zaštićeno područje i hitnost primjenjuju se samo ako su označeni u prvom koraku. Ostala korekcija služi npr. za strm teren i može biti negativna.</p>
        </details>
      </div>
    </>
  );
}

// ---------- prikaz projektnog zadatka (analiza, ponuda, projekt) ----------
function Oblikovanje({ l }) {
  if (!l.length) return <p className="muted">Nije ispunjeno.</p>;
  return <dl className="obl">{l.map((g) => [<dt key={g.grupa}>{g.grupa}</dt>, <dd key={g.grupa + 'd'}>{g.da.join(', ')}{g.ne.length > 0 && <span className="neg">{g.da.length ? ' · ' : ''}ne želi: {g.ne.join(', ')}</span>}{g.nap && <span className="muted">{g.da.length || g.ne.length ? ' · ' : ''}{g.nap}</span>}</dd>])}</dl>;
}

export function Zadatak({ z, ostvareno, naOstvareno }) {
  const grupe = [...new Set(z.sobe.map((s) => s.grupa))];
  return (
    <>
      {(z.osnovno || z.ukucana || z.zelje) && <p>{z.osnovno && <><b>Zahvat:</b> {z.osnovno}<br /></>}{z.ukucana && <><b>Ukućani:</b> {z.ukucana}<br /></>}{z.zelje && <><b>Želje:</b> {z.zelje}</>}</p>}
      <table className="prog"><thead><tr><th>Prostorija</th><th className="r">Kom</th><th className="r">Planirano</th>{naOstvareno && <th className="r">Ostvareno</th>}</tr></thead>
        <tbody>{grupe.map((g) => [<tr key={g} className="grp"><td colSpan={naOstvareno ? 4 : 3}><b>{g}</b></td></tr>, ...z.sobe.filter((s) => s.grupa === g).map((s) => (
          <tr key={s.id}><td>{s.naziv}{s.nap && <div className="muted small">{s.nap}</div>}</td><td className="r">{s.kom}</td><td className="r">{m2(s.kom * s.m2)}</td>
            {naOstvareno && <td className="r"><input className="num" type="number" step="0.1" aria-label={'Ostvareno: ' + s.naziv} defaultValue={ostvareno?.[s.id] ?? ''} placeholder="—" onBlur={(ev) => ev.target.value !== String(ostvareno?.[s.id] ?? '') && naOstvareno(s.id, ev.target.value)} /></td>}</tr>))])}</tbody></table>
      <h3>Oblikovanje i oprema</h3>
      <Oblikovanje l={z.oblikovanje} />
    </>
  );
}

// Kartica u projektu: program iz ponude i površine ostvarene u idejnom rješenju
export function ZadatakProjekta({ p, set, otvoriAnalizu }) {
  const z = p.projektniZadatak;
  if (!z) return <p className="muted">Ovaj projekt nema projektni zadatak. Nastaje automatski kad se prihvati ponuda izrađena iz analize potreba.</p>;
  const ostv = z.ostvareno || {};
  const plan = obracun(z.sobe, z.par);
  const uneseno = z.sobe.filter((s) => ostv[s.id] !== undefined && ostv[s.id] !== '').length;
  const sad = obracun(z.sobe.map((s) => (ostv[s.id] !== undefined && ostv[s.id] !== '' ? { ...s, kom: 1, m2: ostv[s.id] } : s)), z.par);
  const razlika = plan.obracunska ? (sad.obracunska / plan.obracunska - 1) * 100 : 0;
  const granica = Math.max(PAUSAL_DO, plan.obracunska) * 1.15;
  return (
    <>
      <div className="kpis">
        <div className="kpi"><div className="muted small">Obračunska površina po ponudi</div><div className="big">{m2(plan.obracunska)}</div></div>
        <div className="kpi"><div className="muted small">S ostvarenim površinama</div><div className="big">{m2(sad.obracunska)}</div><div className="muted small">{uneseno ? (razlika > 0 ? '+' : '') + br(razlika, 1) + ' % prema ponudi' : 'još ništa nije uneseno'}</div></div>
      </div>
      {sad.obracunska > granica && <div className="card paziti">Površina je više od 15 % iznad ugovorene. Prema ponudi se cijena glavnog projekta može korigirati.</div>}
      <div className="card">
        <div className="row"><span className="muted">Preuzeto iz ponude {p.broj}, zapis od {hrDatum(z.datum)}</span><span className="sp" /><button className="link-btn" onClick={() => otvoriAnalizu(z.analizaId)}>Otvori analizu</button></div>
        <Zadatak z={z} ostvareno={ostv} naOstvareno={(id, v) => set((k) => (k.projektniZadatak.ostvareno = { ...(k.projektniZadatak.ostvareno || {}), [id]: v }))} />
      </div>
    </>
  );
}
