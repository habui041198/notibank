'use strict';
// ---------- Render ----------
function render() {
  $('#cnt').textContent = ALL.length + ' giao dịch';
  renderHome(); renderList(); renderPartner();
}

// Số dư hiện tại: mặc định ẩn (mỗi lần mở app đều ẩn lại), bấm nút mắt để hiện
let showBal = false, curBal = null;
function renderBal() {
  $('#bal').innerHTML = curBal == null ? '–' : showBal ? VND(curBal) + '<span class="cur">VND</span>' : '<span class="mask">••••••••••</span>';
  const b = $('#balEye'); if (!b) return;
  b.textContent = showBal ? '🙈' : '👁️'; b.setAttribute('aria-label', showBal ? 'Ẩn số dư' : 'Hiện số dư'); b.setAttribute('aria-pressed', showBal);
}
const eye = $('#balEye'); if (eye) eye.onclick = () => { showBal = !showBal; renderBal(); };

const sumIf = (T, pred) => T.filter(pred).reduce((s, t) => s + Math.abs(t.amount), 0);

// Tab Tổng quan: tính số liệu của kỳ đang chọn (tháng hoặc năm), rồi giao cho từng biểu đồ trong charts.js
function renderHome() {
  const [y, m] = month.split('-').map(Number);
  const Y = view === 'year';
  const T = ALL.filter(t => Y ? new Date(t.ts).getFullYear() === y : monthOf(t.ts) === month);
  const sin = sumIf(T, t => t.amount > 0), sout = sumIf(T, t => t.amount < 0), net = sin - sout;
  const ctx = { T, Y, y, m, sout };

  $('#mlabel').textContent = Y ? `Năm ${y}` : `Tháng ${m}/${y}`;
  document.querySelectorAll('#viewSeg button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  document.querySelector('[data-p="chart"]').textContent = Y ? 'Tháng' : 'Ngày';
  document.querySelector('[data-p="mchart"]').textContent = Y ? 'Năm' : 'Tháng';

  const withBal = [...ALL].reverse().find(t => t.balance != null);
  curBal = withBal ? withBal.balance : null; renderBal();
  $('#balAt').textContent = withBal ? `Tại ${fmtDay(withBal.ts)} ${fmtTime(withBal.ts)}` : '';
  $('#sIn').textContent = '+' + VND(sin); $('#sOut').textContent = '−' + VND(sout);
  $('#sNet').innerHTML = `<span class="${net >= 0 ? 'in' : 'out'}">${net >= 0 ? '+' : '−'}${VND(net)}</span>`;

  const nm = T.filter(t => mism.has(t.id)).length;
  $('#warnBox').innerHTML = nm ? `<div class="card warn">⚠ ${nm} giao dịch trong ${Y ? 'năm' : 'tháng'} không khớp số dư với giao dịch liền trước. Có thể đang thiếu giao dịch, hãy nhập sao kê để bổ sung.</div>` : '';

  $('#chart').innerHTML = chartPeriod(ctx);
  $('#balchart').innerHTML = chartBalance(ctx);
  $('#wchart').innerHTML = chartWeekday(ctx);
  $('#mchart').innerHTML = chartTrend(ctx);
  $('#cats').innerHTML = chartCats(ctx);
  $('#tops').innerHTML = chartTops(ctx);
}
