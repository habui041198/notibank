/* Logic thuần (không đụng DOM): parse sao kê xlsx, phân loại. */
(function (root) {
  'use strict';

  const noDia = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  const norm = s => noDia(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const pad = n => String(n).padStart(2, '0');

  // Số nguyên có dấu; hiểu "1.234.567", "1,234,567", "1.234,56", "-5.000", "(5.000)", "5.000-".
  function toInt(s) {
    if (s == null || s === '') return null;
    if (typeof s === 'number') return Number.isFinite(s) ? Math.round(s) : null;
    let t = String(s).trim();
    const neg = /^[-\u2212(]/.test(t) || /-$/.test(t);
    t = t.replace(/[^\d.,]/g, '');
    if (!/\d/.test(t)) return null;
    const lastD = t.lastIndexOf('.'), lastC = t.lastIndexOf(',');
    let dec = -1;
    if (lastD >= 0 && lastC >= 0) dec = Math.max(lastD, lastC);
    else if (lastD >= 0 || lastC >= 0) {
      const sep = lastD >= 0 ? '.' : ',', i = Math.max(lastD, lastC);
      const multi = t.split(sep).length > 2;
      if (!multi && t.length - i - 1 !== 3) dec = i;       // "1234,5" -> thập phân; "1.234" -> nghìn
    }
    const intPart = (dec >= 0 ? t.slice(0, dec) : t).replace(/[.,]/g, '');
    const frac = dec >= 0 ? t.slice(dec + 1).replace(/[.,]/g, '') : '';
    const n = Math.round(parseFloat((intPart || '0') + (frac ? '.' + frac : '')));
    return Number.isFinite(n) ? (neg ? -n : n) : null;
  }

  // "16-11-2026 15:45:09" | "18/12/2026 13:43" | số serial Excel -> timestamp (ms, giờ máy)
  function parseDate(v) {
    if (typeof v === 'number' && v > 30000 && v < 90000) {
      const d = new Date(Math.round((v - 25569) * 86400000));
      return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()).getTime();
    }
    const m = String(v == null ? '' : v).match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  }

  const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; };

  // ---- Phân loại tự động ----
  const CATEGORIES = ['Ăn uống', 'Mua sắm', 'Đi lại', 'Hóa đơn', 'Lương', 'Lãi', 'Rút tiền mặt', 'Phí ngân hàng', 'Chuyển khoản', 'Thu khác', 'Chi khác'];
  const RULES = [
    [/^phi\b|\bphi (rut|chuyen|duy tri|sms|thuong nien|quan ly|giao dich|dich vu)|\bfee\b|sms banking|duy tri tai khoan|thuong nien/, 'Phí ngân hàng'],   // trước luật ATM để "Phí rút tiền mặt" vào đây
    [/rut tien mat|\batm\b/, 'Rút tiền mặt'],   // gồm cả "Phí rút tiền mặt tại ATM"
    [/tra lai|lai suat/, 'Lãi'],
    [/luong|salary|thuong/, 'Lương'],
    [/petrolimex|xang|grab|gojek|be group|taxi|parking|gui xe/, 'Đi lại'],
    [/shopee|tiktok|lazada|tiki|sendo|mua hang/, 'Mua sắm'],
    [/highlands|coffee|cafe|ca phe|phuc long|grabfood|shopeefood|an uong|com |bun |pho /, 'Ăn uống'],
    [/tien dien|tien nuoc|internet|viettel|vnpt|mobifone|vinaphone|evn|hoc phi|bao hiem/, 'Hóa đơn'],
  ];
  function categorize(t) {
    const s = norm(`${t.desc || ''} ${t.cpName || ''}`);
    for (const [re, c] of RULES) if (re.test(s)) return c;
    if (/chuyen tien|ct di|ct den/.test(s)) return 'Chuyển khoản';
    return t.amount >= 0 ? 'Thu khác' : 'Chi khác';
  }

  // Khóa chống trùng: có mã GD thì dùng mã GD (+ số tiền, phòng 1 mã tách nhiều dòng); không thì dùng số tiền|số dư|giờ có giây.
  function makeTx(o) {
    const t = {
      ts: o.ts, amount: o.amount, balance: o.balance == null ? null : o.balance,
      desc: (o.desc || '').replace(/\s+/g, ' ').trim(),
      ref: String(o.ref || '').trim(), cpName: o.cpName || '', cpBank: o.cpBank || '', cpAcc: o.cpAcc || '',
      source: 'statement', note: '', catAuto: true,
    };
    t.category = categorize(t);
    t.key = t.ref ? `r|${t.ref}|${t.amount}` : `${t.amount}|${t.balance}|${t.ts}`;
    return t;
  }

  // Dựng lại giao dịch từ file sao lưu JSON: kiểm tra định dạng, tính lại key, giữ danh mục/ghi chú/đã xóa.
  function fromBackup(o) {
    if (!o || typeof o !== 'object') return null;
    const ts = Number(o.ts), amount = Number(o.amount);
    if (!Number.isFinite(ts) || !Number.isInteger(amount)) return null;
    const bal = o.balance == null || o.balance === '' ? null : Number(o.balance);
    if (bal != null && !Number.isFinite(bal)) return null;
    const t = makeTx({ ts, amount, balance: bal, desc: String(o.desc || ''), ref: String(o.ref || ''), cpName: String(o.cpName || ''), cpBank: String(o.cpBank || ''), cpAcc: String(o.cpAcc || '') });
    if (typeof o.category === 'string' && CATEGORIES.includes(o.category)) t.category = o.category;
    t.note = typeof o.note === 'string' ? o.note : '';
    t.catAuto = o.catAuto !== false;
    if (o.deleted === true) t.deleted = true;
    return t;
  }

  // ---- Đọc xlsx (zip + xml, không cần thư viện) ----
  async function inflateRaw(u8) {
    const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  }

  function unzip(buf) {
    const u8 = new Uint8Array(buf);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let e = u8.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('Không phải file xlsx/zip hợp lệ');
    const n = dv.getUint16(e + 10, true);
    let p = dv.getUint32(e + 16, true);
    const files = {};
    const td = new TextDecoder();
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      files[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { method, csize, lho };
      p += 46 + nl + el + cl;
    }
    return {
      names: Object.keys(files),
      async text(name) {
        const f = files[name];
        if (!f) return null;
        const nl = dv.getUint16(f.lho + 26, true), el = dv.getUint16(f.lho + 28, true);
        const st = f.lho + 30 + nl + el;
        let d = u8.subarray(st, st + f.csize);
        if (f.method === 8) d = await inflateRaw(d);
        else if (f.method !== 0) throw new Error('Kiểu nén không hỗ trợ');
        return td.decode(d);
      },
    };
  }

  const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, '&');
  const joinT = x => { let r = '', m; const re = /<t\b[^>]*>([\s\S]*?)<\/t>/g; while ((m = re.exec(x))) r += m[1]; return unesc(r); };
  const colIdx = ref => { const L = ref.match(/[A-Z]+/)[0]; let n = 0; for (const ch of L) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };

  function readSheet(sheetXml, shared) {
    const rows = [];
    const rowRe = /<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g;
    let rm;
    while ((rm = rowRe.exec(sheetXml))) {
      const cells = [];
      const cRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cm;
      while ((cm = cRe.exec(rm[1] || ''))) {
        const attr = cm[1], body = cm[2] || '';
        const r = (attr.match(/\br="([A-Z]+\d+)"/) || [])[1];
        if (!r) continue;
        const t = (attr.match(/\bt="(\w+)"/) || [])[1];
        let v = null;
        if (t === 'inlineStr') v = joinT(body);
        else {
          const vm = body.match(/<v>([\s\S]*?)<\/v>/);
          if (vm) {
            if (t === 's') v = shared[+vm[1]];
            else if (t === 'str' || t === 'e') v = unesc(vm[1]);
            else v = Number(vm[1]);
          }
        }
        cells[colIdx(r)] = v;
      }
      rows.push(cells);
    }
    return rows;
  }

  const HEADERS = [
    ['date', 'ngay giao dich'], ['desc', 'noi dung'], ['debit', 'ghi no'], ['credit', 'ghi co'],
    ['balance', 'so du cuoi'], ['cpAcc', 'so tai khoan doi ung'], ['cpName', 'ten tai khoan doi ung'],
    ['cpBank', 'ngan hang doi ung'], ['ref', 'ma giao dich'],
  ];

  async function parseStatement(buf) {
    const z = unzip(buf);
    const sstXml = await z.text('xl/sharedStrings.xml');
    const shared = [];
    if (sstXml) { const re = /<si\b[^>]*>([\s\S]*?)<\/si>/g; let m; while ((m = re.exec(sstXml))) shared.push(joinT(m[1])); }
    const sheetName = z.names.filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0];
    if (!sheetName) throw new Error('Không tìm thấy sheet trong file');
    const rows = readSheet(await z.text(sheetName), shared);

    let hi = -1, col = {};
    for (let i = 0; i < rows.length && hi < 0; i++) {
      const r = rows[i] || [];
      if (r.some(c => typeof c === 'string' && norm(c).startsWith('ngay giao dich'))) {
        hi = i;
        r.forEach((c, ci) => {
          if (typeof c !== 'string') return;
          const n = norm(c);
          for (const [k, h] of HEADERS) if (col[k] == null && n.startsWith(h)) { col[k] = ci; break; }
        });
      }
    }
    if (hi < 0 || col.date == null || (col.debit == null && col.credit == null))
      throw new Error('Không nhận ra dòng tiêu đề (cần cột "Ngày giao dịch", "Ghi Nợ", "Ghi Có")');

    const txs = []; let skipped = 0;
    for (let i = hi + 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const ts = parseDate(r[col.date]);
      if (ts == null) continue;                       // dòng tiếng Anh, tổng, chú thích...
      const debit = toInt(r[col.debit]), credit = toInt(r[col.credit]);
      if (debit == null && credit == null) { skipped++; continue; }
      const amount = (credit || 0) - (debit || 0);
      const s = k => (col[k] != null && r[col[k]] != null ? String(r[col[k]]).trim() : '');
      txs.push(makeTx({
        ts, amount, balance: toInt(r[col.balance]), desc: s('desc'), ref: s('ref'),
        cpName: s('cpName'), cpBank: s('cpBank'), cpAcc: s('cpAcc'),
      }));
    }
    return { txs, skipped };
  }

  const api = { norm, toInt, parseDate, dayKey, categorize, makeTx, fromBackup, parseStatement, CATEGORIES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(typeof self !== 'undefined' ? self : globalThis);
