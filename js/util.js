'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const VND = n => Math.abs(n).toLocaleString('vi-VN');
const sgn = n => (n < 0 ? '−' : '+') + VND(n);
const pad = n => String(n).padStart(2, '0');
const monthOf = ts => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const fmtDay = ts => { const d = new Date(ts); return `${['CN','T2','T3','T4','T5','T6','T7'][d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const fmtTime = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

const CAT = {'Ăn uống':['🍜','#f59e0b'],'Mua sắm':['🛍️','#ec4899'],'Đi lại':['🚕','#06b6d4'],'Hóa đơn':['💡','#8b5cf6'],'Lương':['💰','#16a34a'],'Lãi':['📈','#10b981'],'Rút tiền mặt':['🏧','#64748b'],'Phí ngân hàng':['💸','#a855f7'],'Chuyển khoản':['🔁','#3b82f6'],'Thu khác':['⬇️','#22c55e'],'Chi khác':['⬆️','#ef4444']};
const catIc = c => (CAT[c] || ['💳'])[0], catCol = c => (CAT[c] || [0, '#ef4444'])[1];
const txHtml = (t, extra = '') => `<div class="tx" data-id="${t.id}"><div class="av ${t.amount > 0 ? 'in' : 'out'}">${catIc(t.category)}</div><div class="d"><div class="t">${esc(t.cpName || t.desc)}</div><div class="s"><span class="pill">${esc(t.category)}</span>${extra}${esc(t.note || t.desc)}</div></div>
  <div class="a"><div class="num ${t.amount > 0 ? 'in' : 'out'}">${sgn(t.amount)}</div><div class="s num">${t.balance != null ? VND(t.balance) : ''}${mism.has(t.id) ? ' <span class="warn">⚠</span>' : ''}</div></div></div>`;
