'use strict';
// Mỗi hàm nhận ctx = { T (giao dịch của kỳ), Y (đang xem năm?), y, m, sout } và trả về HTML.
const NO_EXPENSE = '<div class="lbl">Chưa có khoản chi.</div>';
// Khoản không có tên đối tác thì hiện theo danh mục thay vì "(không tên)"
const NAMELESS = { 'Rút tiền mặt': 'Rút tiền mặt (ATM)', 'Phí ngân hàng': 'Phí ngân hàng' };
const isNameless = n => n === '(không tên)' || Object.values(NAMELESS).includes(n);
const spend = T => T.filter(t => t.amount < 0);

// Tab 1: thu/chi theo ngày (xem tháng) hoặc theo tháng (xem năm)
function chartPeriod({ T, Y, y, m }) {
  const nb = Y ? 12 : new Date(y, m, 0).getDate(), di = Array(nb).fill(0), dout = Array(nb).fill(0);
  T.forEach(t => { const d = Y ? new Date(t.ts).getMonth() : new Date(t.ts).getDate() - 1; if (t.amount > 0) di[d] += t.amount; else dout[d] -= t.amount; });
  const mx = Math.max(1, ...di, ...dout), W = 320, H = 110, bw = W / nb;
  let s = `<svg viewBox="0 0 ${W} ${H + 14}" width="100%" role="img" aria-label="Thu chi">`;
  for (let d = 0; d < nb; d++) {
    const hi = di[d] / mx * H, ho = dout[d] / mx * H, lab = Y ? `T${d + 1}` : `${d + 1}/${m}`;
    s += Y ? `<g class="mg" data-m="${y}-${pad(d + 1)}" style="cursor:pointer"><rect x="${d * bw}" y="0" width="${bw}" height="${H + 14}" fill="transparent"/>` : '<g>';
    if (hi) s += `<rect x="${d * bw + .5}" y="${H - hi}" width="${bw / 2 - .5}" height="${hi}" rx="1.5" fill="var(--in)"><title>${lab} vào ${VND(di[d])}</title></rect>`;
    if (ho) s += `<rect x="${d * bw + bw / 2}" y="${H - ho}" width="${bw / 2 - .5}" height="${ho}" rx="1.5" fill="var(--out)"><title>${lab} ra ${VND(dout[d])}</title></rect>`;
    if (Y || (d + 1) % 5 === 0 || d === 0) s += `<text x="${d * bw + bw / 2}" y="${H + 11}" text-anchor="middle">${d + 1}</text>`;
    s += '</g>';
  }
  return s + `</svg><small>Xanh: vào · Đỏ: ra · Cao nhất ${VND(mx)} ₫${Y ? ' · bấm cột để xem tháng đó' : ''}</small>`;
}

// Tab 2: đường số dư (mỗi điểm = số dư sau một giao dịch)
function chartBalance({ T, Y, y, m }) {
  const bp = T.filter(t => t.balance != null);
  if (bp.length < 2) return '<div class="lbl">Cần ít nhất 2 giao dịch có số dư trong kỳ này.</div>';
  const BW = 320, BH = 100;
  const t0 = Y ? new Date(y, 0, 1).getTime() : new Date(y, m - 1, 1).getTime();
  const t1 = Y ? new Date(y + 1, 0, 1).getTime() : new Date(y, m, 1).getTime();
  const vals = bp.map(t => t.balance), lo = Math.min(...vals), hiV = Math.max(...vals), rg = Math.max(hiV - lo, 1);
  const px = t => 4 + (t - t0) / (t1 - t0) * (BW - 8), py = v => 6 + (1 - (v - lo) / rg) * (BH - 12);
  const pts = bp.map(t => `${px(t.ts).toFixed(1)},${py(t.balance).toFixed(1)}`);
  const last = bp[bp.length - 1];
  return `<svg viewBox="0 0 ${BW} ${BH + 14}" width="100%" role="img" aria-label="Số dư">
      <polygon points="${px(bp[0].ts).toFixed(1)},${BH} ${pts.join(' ')} ${px(last.ts).toFixed(1)},${BH}" fill="var(--acc)" opacity=".10"/>
      <polyline points="${pts.join(' ')}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${px(last.ts).toFixed(1)}" cy="${py(last.balance).toFixed(1)}" r="3.5" fill="var(--acc)"/>
      <text x="4" y="${BH + 11}">${Y ? '1/1' : '1/' + m}</text><text x="${BW - 4}" y="${BH + 11}" text-anchor="end">${Y ? '31/12' : new Date(y, m, 0).getDate() + '/' + m}</text></svg>
      <small>Thấp nhất ${VND(lo)} · Cao nhất ${VND(hiV)} · Hiện tại ${VND(last.balance)}</small>`;
}

// Tab 3: chi theo thứ trong tuần (T2..CN)
function chartWeekday({ T }) {
  const wd = Array(7).fill(0), wn = Array(7).fill(0), WN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
  spend(T).forEach(t => { const d = (new Date(t.ts).getDay() + 6) % 7; wd[d] -= t.amount; wn[d]++; });
  const wmx = Math.max(...wd);
  if (!wmx) return NO_EXPENSE;
  const WW = 320, WH = 90, bw = WW / 7, top = wd.indexOf(wmx);
  let w = `<svg viewBox="0 0 ${WW} ${WH + 16}" width="100%" role="img" aria-label="Chi theo thứ">`;
  wd.forEach((v, i) => {
    const h = v / wmx * WH;
    w += `<rect x="${i * bw + 8}" y="${WH - h}" width="${bw - 16}" height="${h}" rx="4" fill="var(--out)" opacity="${i === top ? 1 : .45}"><title>${WN[i]}: ${VND(v)} (${wn[i]} GD)</title></rect>`
      + `<text x="${i * bw + bw / 2}" y="${WH + 12}" text-anchor="middle" style="${i === top ? 'font-weight:700;fill:var(--out)' : ''}">${WN[i]}</text>`;
  });
  return w + `</svg><small>Chi nhiều nhất vào ${WN[top]}: ${VND(wmx)} (${wn[top]} giao dịch)</small>`;
}

// Tab 4: thu/chi theo tháng (12 tháng gần nhất) hoặc theo năm — toàn bộ dữ liệu, không phụ thuộc T
function chartTrend({ Y, y }) {
  const agg = {};
  ALL.forEach(t => { const k = Y ? String(new Date(t.ts).getFullYear()) : monthOf(t.ts); const o = agg[k] || (agg[k] = { i: 0, o: 0 }); if (t.amount > 0) o.i += t.amount; else o.o -= t.amount; });
  const ms = Object.keys(agg).sort().slice(-12);
  if (!ms.length) return '<div class="lbl">Chưa có dữ liệu.</div>';
  const mx = Math.max(1, ...ms.map(k => Math.max(agg[k].i, agg[k].o)));
  const W = 320, H = 100, sw = W / ms.length;
  let s = `<svg viewBox="0 0 ${W} ${H + 16}" width="100%" role="img" aria-label="Thu chi">`;
  ms.forEach((k, i) => {
    const hi = agg[k].i / mx * H, ho = agg[k].o / mx * H, x = i * sw, w = Math.min(sw * .36, 16), sel = Y ? +k === y : k === month;
    s += `<g class="mg" ${Y ? `data-y="${k}"` : `data-m="${k}"`}><rect class="m" x="${x}" y="0" width="${sw}" height="${H + 16}" fill="${sel ? 'var(--acc)' : 'transparent'}" opacity=".08"/>`
      + `<rect class="m" x="${x + sw / 2 - w - 1}" y="${H - hi}" width="${w}" height="${hi}" rx="2" fill="var(--in)"><title>${k}: vào ${VND(agg[k].i)}</title></rect>`
      + `<rect class="m" x="${x + sw / 2 + 1}" y="${H - ho}" width="${w}" height="${ho}" rx="2" fill="var(--out)"><title>${k}: ra ${VND(agg[k].o)}</title></rect>`
      + `<text x="${x + sw / 2}" y="${H + 11}" text-anchor="middle" style="${sel ? 'font-weight:700;fill:var(--acc)' : ''}">${Y ? k : k.slice(5) + '/' + k.slice(2, 4)}</text></g>`;
  });
  return s + `</svg><small>Xanh: vào · Đỏ: ra · Cao nhất ${VND(mx)}</small>`;
}

// Chi theo danh mục
function chartCats({ T, sout }) {
  const cat = {}; spend(T).forEach(t => cat[t.category] = (cat[t.category] || 0) - t.amount);
  const cs = Object.entries(cat).sort((a, b) => b[1] - a[1]);
  if (!cs.length) return NO_EXPENSE;
  return cs.map(([c, v]) => `<div class="catrow"><div class="row" style="justify-content:space-between"><span>${catIc(c)} ${esc(c)}</span><span class="num">${VND(v)} <small>${Math.round(v / sout * 100)}%</small></span></div><div class="bar"><i style="width:${v / cs[0][1] * 100}%;background:${catCol(c)}"></i></div></div>`).join('');
}

// Top 5 đối tác chi nhiều nhất
function chartTops({ T }) {
  const tp = {};
  spend(T).forEach(t => { const n = t.cpName || NAMELESS[t.category] || '(không tên)'; tp[n] = (tp[n] || 0) - t.amount; });
  const tl = Object.entries(tp).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (!tl.length) return NO_EXPENSE;
  return tl.map(([n, v]) => `<a class="tp" data-n="${esc(isNameless(n) ? '' : n)}"><div class="row" style="justify-content:space-between"><span>${esc(n)}</span><span class="num">${VND(v)}</span></div><div class="bar"><i style="width:${v / tl[0][1] * 100}%"></i></div></a>`).join('');
}
