'use strict';
function renderList() {
  const q = Core.norm($('#q').value), cf = $('#fcat').value, all = $('#allm').checked;
  let T = ALL.filter(t => all || monthOf(t.ts) === month);
  if (filter === 'in') T = T.filter(t => t.amount > 0); else if (filter === 'out') T = T.filter(t => t.amount < 0);
  if (cf) T = T.filter(t => t.category === cf);
  if (q) T = T.filter(t => Core.norm(`${t.desc} ${t.cpName} ${t.note} ${t.category} ${t.ref} ${Math.abs(t.amount)}`).includes(q));
  T = T.slice().reverse();
  if (!T.length) { $('#list').innerHTML = '<div class="empty">Không có giao dịch.<br>Vào tab “Nhập” để thêm.</div>'; return; }
  let h = '', cur = '';
  const dayTotals = {};
  T.forEach(t => { const k = Core.dayKey(t.ts); dayTotals[k] = (dayTotals[k] || 0) + t.amount; });
  for (const t of T) {
    const k = Core.dayKey(t.ts);
    if (k !== cur) { if (cur) h += '</div>'; cur = k; h += `<div class="day"><span>${fmtDay(t.ts)}</span><span class="num">${sgn(dayTotals[k])}</span></div><div class="card" style="padding:4px 14px">`; }
    h += txHtml(t, fmtTime(t.ts) + ' · ');
  }
  $('#list').innerHTML = h + '</div>';
}


// ---------- Chi tiết / sửa ----------
document.addEventListener('click', e => {
  const r = e.target.closest('.tx'); if (!r) return;
  const t = ALL.find(x => x.id === +r.dataset.id); if (!t) return;
  $('#dBody').innerHTML = `
    <div class="num big ${t.amount > 0 ? 'in' : 'out'}" style="font-size:24px">${sgn(t.amount)} ₫</div>
    <div class="lbl" style="margin-bottom:8px">${fmtDay(t.ts)} ${pad(new Date(t.ts).getHours())}:${pad(new Date(t.ts).getMinutes())}:${pad(new Date(t.ts).getSeconds())}</div>
    <p style="margin:6px 0;word-break:break-word">${esc(t.desc)}</p>
    ${t.cpName ? `<div class="lbl">Đối tác: ${esc(t.cpName)} ${t.cpBank ? '· ' + esc(t.cpBank) : ''}</div>` : ''}
    ${t.ref ? `<div class="lbl">Mã GD: ${esc(t.ref)}</div>` : ''}
    ${t.balance != null ? `<div class="lbl">Số dư sau GD: ${VND(t.balance)} ₫</div>` : ''}
    <div class="lbl" style="margin-top:10px">Danh mục</div>
    <select id="eCat">${Core.CATEGORIES.map(c => `<option${c === t.category ? ' selected' : ''}>${c}</option>`).join('')}</select>
    <div class="lbl" style="margin-top:8px">Ghi chú</div>
    <input type="text" id="eNote" value="${esc(t.note)}">
    <div class="row" style="margin-top:14px;justify-content:space-between">
      <button class="btn dng" id="eDel">Xóa</button>
      <span class="row"><button class="btn sec" id="eClose">Đóng</button><button class="btn" id="eSave">Lưu</button></span>
    </div>`;
  $('#dlg').showModal();
  $('#eClose').onclick = () => $('#dlg').close();
  $('#eSave').onclick = async () => {
    const c = $('#eCat').value; if (c !== t.category) { t.category = c; t.catAuto = false; }
    t.note = $('#eNote').value.trim(); await dbPut(t); $('#dlg').close(); reload();
  };
  $('#eDel').onclick = async () => { if (confirm('Xóa giao dịch này?')) { t.deleted = true; await dbPut(t); $('#dlg').close(); reload(); toast('Đã xóa'); } };
});
