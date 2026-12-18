'use strict';
// ---------- IndexedDB ----------
let db;
const open = () => new Promise((res, rej) => {
  const r = indexedDB.open('notibank', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('tx', { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = mode => db.transaction('tx', mode).objectStore('tx');
const prom = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const dbAll = () => prom(tx('readonly').getAll());
const dbPut = o => prom(tx('readwrite').put(o));
const dbClear = () => prom(tx('readwrite').clear());

// ---------- State ----------
let RAW = [], ALL = [], month = null, view = 'month', filter = 'all', mism = new Set();

// Cùng một thời điểm (cùng ts): xếp lại theo chuỗi số dư (số dư trước = balance - amount) để không sinh ⚠ giả.
function orderTies(arr) {
  const out = [];
  for (let i = 0; i < arr.length;) {
    let j = i; while (j < arr.length && arr[j].ts === arr[i].ts) j++;
    const g = arr.slice(i, j);
    if (g.length > 1 && g.every(t => t.balance != null)) {
      const balances = new Set(g.map(t => t.balance));
      const starts = g.filter(t => !balances.has(t.balance - t.amount));
      const chain = [];
      if (starts.length === 1) {
        let cur = starts[0], used = new Set();
        while (cur && !used.has(cur)) {
          chain.push(cur); used.add(cur);
          cur = g.find(t => !used.has(t) && t.balance - t.amount === chain[chain.length - 1].balance);
        }
      }
      out.push(...(chain.length === g.length ? chain : g));
    } else out.push(...g);
    i = j;
  }
  return out;
}

// Áp lại luật phân loại cho giao dịch chưa bị người dùng sửa tay (để luật mới có tác dụng với dữ liệu cũ)
async function recategorize() {
  let n = 0;
  for (const t of await dbAll()) {
    if (t.catAuto === false) continue;
    const c = Core.categorize(t);
    if (c !== t.category) { t.category = c; await dbPut(t); n++; }
  }
  return n;
}

async function reload() {
  RAW = await dbAll();
  ALL = orderTies(RAW.filter(t => !t.deleted).sort((a, b) => a.ts - b.ts || a.id - b.id));
  mism = new Set();
  for (let i = 1; i < ALL.length; i++) {
    const p = ALL[i - 1], c = ALL[i];
    if (p.balance != null && c.balance != null && p.balance + c.amount !== c.balance) mism.add(c.id);
  }
  if (!month || !ALL.some(t => monthOf(t.ts) === month)) month = ALL.length ? monthOf(ALL[ALL.length - 1].ts) : monthOf(Date.now());
  render();
}

// Thêm giao dịch; trùng key (kể cả đã xóa) thì bỏ qua. overwrite=true (khôi phục JSON) thì ghi đè danh mục/ghi chú/đã xóa.
async function addTxs(list, overwrite = false) {
  const byKey = new Map((await dbAll()).map(t => [t.key, t]));
  let added = 0, updated = 0;
  for (const x of list) {
    const ex = byKey.get(x.key);
    if (!ex) { x.id = await dbPut(x); byKey.set(x.key, x); added++; continue; }
    if (overwrite) {
      for (const k of ['category', 'note', 'catAuto']) ex[k] = x[k];
      if (x.deleted) ex.deleted = true; else delete ex.deleted;
      for (const k of ['balance', 'ref', 'cpName', 'cpBank', 'cpAcc', 'desc']) if ((ex[k] === '' || ex[k] == null) && x[k] != null && x[k] !== '') ex[k] = x[k];
      await dbPut(ex); updated++;
    }
  }
  await reload();
  return { added, updated };
}
