import { tr, getLang } from './i18n.js';
// كاتب ملفات Excel صغير بلا مكتبات: أوراق من اليمين لليسار، عناوين ملونة، ومجاميع بمعادلات
const X = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

function zip(files) {
  const enc = new TextEncoder(), out = [], cen = []; let off = 0;
  const rec = (sig, f) => { const a = new Uint8Array(f.reduce((s, [n]) => s + n, 4)), v = new DataView(a.buffer); v.setUint32(0, sig, true); let p = 4; for (const [n, x] of f) { n === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += n; } return a; };
  for (const [name, txt] of files) {
    const nm = enc.encode(name), d = enc.encode(txt), c = crc(d), com = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, d.length], [4, d.length], [2, nm.length], [2, 0]];
    const l = rec(0x04034b50, com); out.push(l, nm, d);
    cen.push(rec(0x02014b50, [[2, 20], ...com, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), nm); off += l.length + nm.length + d.length;
  }
  const size = cen.reduce((s, a) => s + a.length, 0);
  return new Blob([...out, ...cen, rec(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, off], [2, 0]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const serial = (s) => Math.round((Date.UTC(...s.split('-').map((x, i) => +x - (i === 1))) - Date.UTC(1899, 11, 30)) / 864e5);
const col = (i) => String.fromCharCode(65 + i);

// sheets: [{name, title, cols:[{t,w,type:'text|money|date'}], rows:[[...]], totals:[عمود...], plain}]
export function workbook(sheets) {
  sheets = sheets.map((s) => ({ ...s, name: tr(s.name).slice(0, 31), title: tr(s.title), cols: s.cols.map((c) => ({ ...c, t: tr(c.t) })), rows: s.rows.map((r) => r.map((v, i) => s.cols[i].type || typeof v !== 'string' ? v : tr(v))) }));
  const cell = (r, c, v, type, head) => {
    const ref = `${col(c)}${r}`;
    if (head != null) return `<c r="${ref}" s="${head}" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`;
    if (v == null || v === '') return '';
    if (v.f) return `<c r="${ref}" s="5"><f>${X(v.f)}</f><v>${v.v}</v></c>`;
    if (type === 'date') return `<c r="${ref}" s="4"><v>${serial(v)}</v></c>`;
    if (type === 'money') return `<c r="${ref}" s="3"><v>${+v}</v></c>`;
    return `<c r="${ref}" s="6" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`;
  };
  const sheet = (s) => {
    const row = (r, cells) => `<row r="${r}">${cells.join('')}</row>`, first = 4, last = first + s.rows.length - 1, out = [row(1, [cell(1, 0, s.title, '', 1)]), row(3, s.cols.map((c, i) => cell(3, i, c.t, '', 2)))];
    s.rows.forEach((x, i) => out.push(row(first + i, x.map((v, c) => cell(first + i, c, v, s.cols[c].type)))));
    if (s.totals && s.rows.length) out.push(row(last + 1, s.cols.map((c, i) => i === 0 ? cell(last + 1, 0, tr('المجموع'), '', 2)
      : s.totals.includes(i) ? cell(last + 1, i, { f: `SUM(${col(i)}${first}:${col(i)}${last})`, v: s.rows.reduce((a, x) => a + (+x[i] || 0), 0) }) : '')));
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="${getLang() === 'en' ? 0 : 1}" workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w || 14}" customWidth="1"/>`).join('')}</cols><sheetData>${out.join('')}</sheetData>${s.rows.length && !s.plain ? `<autoFilter ref="A3:${col(s.cols.length - 1)}${last}"/>` : ''}</worksheet>`;
  };
  const ns = 'http://schemas.openxmlformats.org', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${X(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${ns}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${ns}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${H}<styleSheet xmlns="${ns}/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="#,##0.00"/><numFmt numFmtId="165" formatCode="yyyy\\-mm\\-dd"/></numFmts><fonts count="4"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="15"/><color rgb="FF1B3418"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFBEB"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1B3418"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEB"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="7"><xf/><xf fontId="1" applyFont="1"/><xf fontId="2" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf fontId="3" fillId="3" numFmtId="164" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)]),
  ]);
}
