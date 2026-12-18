'use strict';
// ---------- Render ----------
function render() {
  $('#cnt').textContent = ALL.length + ' giao dịch';
  renderHome(); renderList(); renderPartner();
}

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
  $('#bal').innerHTML = withBal ? VND(withBal.balance) + '<span class="cur">VND</span>' : '–';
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
