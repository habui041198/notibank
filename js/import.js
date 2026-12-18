'use strict';
// ---------- Nhập ----------
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 3200); }

$('#file').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const { txs, skipped } = await Core.parseStatement(await f.arrayBuffer());
    if (!txs.length) throw new Error('Không có dòng giao dịch nào');
    const r = await addTxs(txs);
    toast(`Sao kê ${txs.length} dòng: thêm ${r.added}, trùng/đã xóa ${txs.length - r.added}${skipped ? ', bỏ ' + skipped : ''}`);
  } catch (err) { toast('Lỗi: ' + err.message); }
  e.target.value = '';
};

const dl = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('#exCsv').onclick = () => {
  const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  const rows = [['Thời gian', 'Tiền vào', 'Tiền ra', 'Số dư', 'Danh mục', 'Nội dung', 'Đối tác', 'Mã GD', 'Ghi chú']];
  ALL.forEach(t => { const d = new Date(t.ts); rows.push([`${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`, t.amount > 0 ? t.amount : '', t.amount < 0 ? -t.amount : '', t.balance ?? '', t.category, t.desc, t.cpName, t.ref, t.note]); });
  dl('notibank.csv', '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n'), 'text/csv');
};
$('#exJson').onclick = () => dl('notibank-backup.json', JSON.stringify(RAW), 'application/json');
$('#imJson').onchange = async e => {
  try {
    const arr = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(arr)) throw new Error('File không đúng định dạng');
    const list = arr.map(Core.fromBackup).filter(Boolean);
    const r = await addTxs(list, true);
    toast(`Khôi phục: thêm ${r.added}, cập nhật ${r.updated}${list.length < arr.length ? ', bỏ ' + (arr.length - list.length) + ' dòng sai định dạng' : ''}`);
  } catch (err) { toast('Lỗi: ' + err.message); }
  e.target.value = '';
};
$('#wipe').onclick = async () => { if (confirm('Xóa toàn bộ giao dịch trên máy này? Không thể hoàn tác.') && confirm('Chắc chắn xóa hết?')) { await dbClear(); await reload(); toast('Đã xóa hết'); } };
