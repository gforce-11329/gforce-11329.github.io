/**
 * xlsx.js — reads the first sheet of an Excel file (.xlsx), for the roster import (SPEC 3א).
 *
 * An .xlsx is a zip of XML files. The browser unzips it (DecompressionStream)
 * and parses the XML, so there is no library and nothing leaves the phone.
 * Returns rows as arrays of text: [['שם', 'מחלקה', …], ['ישראל ישראלי', 'תוכנה', …]].
 */
const Xlsx = (() => {
  const u16 = (b, i) => b[i] | (b[i + 1] << 8);
  const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
  const BAD = 'הקובץ לא נקרא כקובץ Excel תקין. אפשר לשמור אותו מחדש ב-Excel, או בשם CSV UTF-8.';

  /** The files in the zip: name → async () => text */
  function unzip(buf) {
    const b = new Uint8Array(buf);
    let e = b.length - 22;
    while (e >= 0 && u32(b, e) !== 0x06054b50) e--;
    if (e < 0) throw new Error(BAD);
    const files = {}, dec = new TextDecoder();
    let p = u32(b, e + 16);
    for (let n = u16(b, e + 10); n > 0; n--) {
      if (u32(b, p) !== 0x02014b50) throw new Error(BAD);
      const method = u16(b, p + 10), size = u32(b, p + 20), nl = u16(b, p + 28), xl = u16(b, p + 30), cl = u16(b, p + 32), at = u32(b, p + 42);
      const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
      const start = at + 30 + u16(b, at + 26) + u16(b, at + 28), raw = b.subarray(start, start + size);
      files[name] = async () => {
        if (method === 0) return dec.decode(raw);
        if (method !== 8) throw new Error(BAD);
        const out = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Response(out).text();
      };
      p += 46 + nl + xl + cl;
    }
    return files;
  }

  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  const all = (n, tag) => Array.from(n.getElementsByTagNameNS('*', tag));
  const text = n => all(n, 't').map(t => t.textContent).join('');
  const col = ref => { let c = 0; for (const ch of ref.replace(/\d+$/, '')) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };

  async function read(buf) {
    const z = unzip(buf), get = async n => z[n] ? xml(await z[n]()) : null;
    const wb = await get('xl/workbook.xml');
    if (!wb) throw new Error(BAD);
    // the first sheet, wherever it lives
    const first = all(wb, 'sheet')[0], rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const rels = await get('xl/_rels/workbook.xml.rels');
    let target = 'worksheets/sheet1.xml';
    if (rels && rid) { const r = all(rels, 'Relationship').find(x => x.getAttribute('Id') === rid); if (r) target = r.getAttribute('Target'); }
    const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
    const sheet = await get(path);
    if (!sheet) throw new Error(BAD);
    const ss = await get('xl/sharedStrings.xml'), shared = ss ? all(ss, 'si').map(text) : [];
    const rows = [];
    all(sheet, 'row').forEach(r => {
      const out = [];
      all(r, 'c').forEach((c, i) => {
        const ref = c.getAttribute('r'), j = ref ? col(ref) : i, type = c.getAttribute('t');
        const v = all(c, 'v')[0], raw = v ? v.textContent : '';
        out[j] = type === 's' ? (shared[+raw] || '') : type === 'inlineStr' ? text(c) : type === 'b' ? (raw === '1' ? 'TRUE' : 'FALSE') : raw;
      });
      const n = Number(r.getAttribute('r')) || rows.length + 1;
      rows[n - 1] = Array.from(out, x => x == null ? '' : String(x));
    });
    return Array.from(rows, r => r || []).filter((r, i) => i === 0 || r.join('').trim());
  }

  return { read };
})();
