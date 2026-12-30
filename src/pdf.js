// Izrada PDF-a ponude (pdfmake): isti izgled u svakom pregledniku, zaglavlje i podnožje na svakoj stranici.
import htmlToPdfmake from 'html-to-pdfmake';

const SIVA = '#444444';

// Pretvara HTML ponude (s ručnim izmjenama) u pdfmake definiciju dokumenta.
export function definicijaPdf({ html, ured, uredPodaci, kontakti, potpisi, naslov, krajZajedno, win }) {
  const w = win || window;
  const kont = w.document.createElement('div');
  kont.innerHTML = html;
  kont.querySelectorAll('.noprint, .vrati, .doc-potpis, [hidden]').forEach((e) => e.remove());
  kont.querySelectorAll('.prijelom').forEach((e) => { e.textContent = 'x'; });
  kont.querySelectorAll('[contenteditable]').forEach((e) => e.removeAttribute('contenteditable'));
  // sitni tekst ispod naslova faze (div-ovi) u odlomke
  const sadrzaj = htmlToPdfmake(kont.innerHTML, { window: w, tableAutoSize: false, removeExtraBlanks: true,
    defaultStyles: { h2: { fontSize: 13, bold: true, marginBottom: 8, marginTop: 0 }, h3: { fontSize: 11, bold: true, marginTop: 10, marginBottom: 4 }, p: { margin: [0, 0, 0, 6] }, ul: { marginBottom: 6, marginLeft: 6 }, li: { marginBottom: 1 }, table: { marginBottom: 8 }, th: { bold: false, color: '#555555', fillColor: null }, td: {} } });

  // tablice: puna širina, opis se širi, tanke vodoravne linije
  const obradi = (n) => {
    if (Array.isArray(n)) { n.forEach(obradi); return; }
    if (!n || typeof n !== 'object') return;
    if (n.table && n.table.body) {
      const cols = n.table.body[0]?.length || 1;
      n.table.widths = Array.from({ length: cols }, (_, i) => (i === (cols > 2 ? 1 : 0) ? '*' : 'auto'));
      n.layout = { hLineWidth: (i, node) => (i === 0 ? 0 : 0.5), vLineWidth: () => 0, hLineColor: () => '#cccccc', paddingTop: () => 2, paddingBottom: () => 2, paddingLeft: () => 4, paddingRight: () => 4 };
      n.dontBreakRows = true;
    }
    const st = [].concat(n.style || []);
    if (st.includes('ind')) n.margin = [14, 0, 0, 1];
    if (st.includes('doc-faza')) n.margin = [10, 0, 0, 9];
    Object.values(n).forEach(obradi);
  };
  let potpisPrijelom = false;
  obradi(sadrzaj);
  // prijelom stranice: oznaka (prazan div.prijelom) prebacuje sljedeći dio na novu stranicu
  const lista = Array.isArray(sadrzaj) ? sadrzaj : [sadrzaj];
  const jePrijelom = (n) => n && typeof n === 'object' && [].concat(n.style || []).includes('prijelom');
  for (let i = lista.length - 1; i >= 0; i--) {
    if (jePrijelom(lista[i])) { const sl = lista.slice(i + 1).find((x) => !jePrijelom(x)); if (sl) sl.pageBreak = 'before'; else potpisPrijelom = true; lista.splice(i, 1); }
  }

  const pecat = potpisi?.[ured === 'Aksilap534' ? 'pecatAksilap' : 'pecatBokalab'];
  const potpisKol = (img, ime) => ({ width: '*', stack: [img ? { image: img, fit: [125, 62], alignment: 'center' } : { text: ' ', margin: [0, 40, 0, 0] }, { text: ime, alignment: 'center' }] });
  const potpisBlok = { unbreakable: true, margin: [0, 16, 0, 0], columns: [potpisKol(potpisi?.ivan, 'Ivan Petričec, dipl.ing.arh.'), { width: 120, stack: pecat ? [{ image: pecat, fit: [88, 48], alignment: 'center' }] : [] }, potpisKol(potpisi?.marko, 'Marko Paliska, mag.ing.arh.')] };

  // zadnja točka (rok valjanosti) i potpisi ostaju na istoj stranici, da potpisi ne ostanu sami
  const kraj = krajZajedno && !potpisPrijelom && lista.length > 1 && !lista[lista.length - 1].pageBreak ? { unbreakable: true, stack: [lista.pop(), { ...potpisBlok, unbreakable: undefined }] } : potpisBlok;

  const logo = ured === 'Aksilap534'
    ? { text: [{ text: 'aksilap' }, { text: '534', bold: true }, { text: ' d.o.o.' }], fontSize: 18 }
    : { text: [{ text: 'studio' }, { text: 'bokalab', bold: true }, { text: ' j.d.o.o.' }], fontSize: 18 };

  return {
    info: { title: naslov },
    pageSize: 'A4',
    pageMargins: [50, 88, 50, 62],
    defaultStyle: { font: 'Roboto', fontSize: 9.5, lineHeight: 1.2 },
    styles: { r: { alignment: 'right' }, small: { fontSize: 8 }, tot: { bold: true }, 'doc-title': { fontSize: 13, bold: true }, ind: { marginLeft: 14 }, 'doc-faza': { marginLeft: 10, marginBottom: 3 }, opcija: { color: '#8a8a8a' } },
    header: () => ({
      margin: [50, 30, 50, 0],
      stack: [
        { columns: [{ width: '*', stack: [logo, { text: uredPodaci.adresa.join(', '), fontSize: 8, color: SIVA, margin: [0, 2, 0, 0] }] },
          { width: 'auto', alignment: 'right', fontSize: 8, color: SIVA, stack: [kontakti[0] + ' · ' + kontakti[1], kontakti[2] + ' · ' + kontakti[3]], margin: [0, 8, 0, 0] }] },
        { canvas: [{ type: 'line', x1: 0, y1: 6, x2: 495, y2: 6, lineWidth: 0.5, lineColor: '#999999' }] }
      ]
    }),
    footer: (str, uk) => ({
      margin: [50, 10, 50, 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 495, y2: 0, lineWidth: 0.5, lineColor: '#999999' }] },
        { columns: [{ width: '*', fontSize: 6.5, color: SIVA, margin: [0, 3, 0, 0], stack: [...uredPodaci.footer] }, { width: 40, text: str + '/' + uk, fontSize: 7, color: SIVA, alignment: 'right', margin: [0, 3, 0, 0] }] }
      ]
    }),
    content: [...lista, potpisPrijelom ? { ...potpisBlok, pageBreak: 'before' } : kraj]
  };
}

export async function preuzmiPdf(args, imeDatoteke) {
  const [{ default: pdfMake }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')]);
  pdfMake.addVirtualFileSystem(vfs);
  await pdfMake.createPdf(definicijaPdf(args)).download(imeDatoteke);
}
