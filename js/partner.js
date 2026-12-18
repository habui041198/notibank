'use strict';
// ---------- Đối tác ----------
const txRow = t => txHtml(t, fmtDay(t.ts) + ' ' + fmtTime(t.ts) + ' · ');
function fillPeriod() {
  const mode = $('#cpMode').value, sel = $('#cpPeriod');
  sel.hidden = mode === 'all';
  if (mode === 'all') return;
  const keys = [...new Set(ALL.map(t => mode === 'year' ? String(new Date(t.ts).getFullYear()) : monthOf(t.ts)))].sort().reverse();
  const old = sel.value;
  sel.innerHTML = keys.map(k => `<option value="${k}">${mode === 'year' ? 'Năm ' + k : 'Tháng ' + k.slice(5) + '/' + k.slice(0, 4)}</option>`).join('');
  if (keys.includes(old)) sel.value = old;
}
function renderPartner() {
  const q = Core.norm($('#cpQ').value), mode = $('#cpMode').value;
  fillPeriod();
  const per = $('#cpPeriod').value;
  if (!q) { $('#cpOut').innerHTML = '<div class="empty">Nhập tên người chuyển khoản để xem tổng tiền đã chuyển và nhận lại.</div>'; return; }
  let T = ALL.filter(t => Core.norm(`${t.cpName} ${t.cpAcc}`).includes(q));
  if (mode === 'month') T = T.filter(t => monthOf(t.ts) === per);
  else if (mode === 'year') T = T.filter(t => String(new Date(t.ts).getFullYear()) === per);
  if (!T.length) { $('#cpOut').innerHTML = '<div class="empty">Không có giao dịch nào khớp.</div>'; return; }
  const rec = T.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const sent = T.filter(t => t.amount < 0).reduce((s, t) => s - t.amount, 0);
  const net = rec - sent;
  const names = {};
  T.forEach(t => { const n = t.cpName || '(không tên)'; (names[n] = names[n] || { n: 0, net: 0 }); names[n].n++; names[n].net += t.amount; });
  const nl = Object.entries(names);
  let h = `<div class="grid">
    <div class="card"><div class="lbl">Nhận từ họ</div><div class="big num in" style="font-size:20px">+${VND(rec)}</div></div>
    <div class="card"><div class="lbl">Đã chuyển cho họ</div><div class="big num out" style="font-size:20px">−${VND(sent)}</div></div></div>
    <div class="card"><div class="lbl">Chênh lệch (${T.length} giao dịch)</div><div class="num" style="font-size:18px;font-weight:700"><span class="${net >= 0 ? 'in' : 'out'}">${net >= 0 ? '+' : '−'}${VND(net)} ₫</span></div></div>`;
  if (nl.length > 1) h += `<div class="card"><div class="lbl" style="margin-bottom:6px">${nl.length} tên khớp, bấm để chọn đúng người</div>` +
    nl.sort((a, b) => b[1].n - a[1].n).map(([n, v]) => `<div class="row" style="justify-content:space-between;padding:4px 0"><a href="#" class="cpPick" data-n="${esc(n)}" style="color:var(--acc)">${esc(n)}</a><span class="num s">${v.n} GD · ${sgn(v.net)}</span></div>`).join('') + '</div>';
  h += '<div class="card" style="padding:4px 14px">' + T.slice().reverse().map(txRow).join('') + '</div>';
  $('#cpOut').innerHTML = h;
}
$('#cpQ').oninput = renderPartner; $('#cpMode').onchange = renderPartner; $('#cpPeriod').onchange = renderPartner;
document.addEventListener('click', e => {
  const g = e.target.closest('.mg');
  if (g && g.dataset.m) { month = g.dataset.m; if (view !== 'month') { view = 'month'; } render(); return; }
  if (g && g.dataset.y) { month = g.dataset.y + '-' + month.slice(5); render(); return; }
  const tp = e.target.closest('.tp'); if (tp && tp.dataset.n) { $('#cpQ').value = tp.dataset.n; const yy = month.slice(0, 4); $('#cpMode').value = view; fillPeriod(); $('#cpPeriod').value = view === 'year' ? yy : month; renderPartner(); document.querySelector('nav button[data-v="cp"]').click(); }
});
document.addEventListener('click', e => { const a = e.target.closest('.cpPick'); if (!a) return; e.preventDefault(); $('#cpQ').value = a.dataset.n; renderPartner(); });
