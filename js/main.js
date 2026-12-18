'use strict';
// ---------- Điều hướng ----------
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.v').forEach(v => v.classList.toggle('on', v.id === 'v-' + b.dataset.v));
  scrollTo(0, 0);
});
document.querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
  g.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); document.getElementById(x.dataset.p).classList.toggle('on', x === b); });
}));
document.querySelectorAll('.chip').forEach(c => c.onclick = () => { filter = c.dataset.f; document.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === c)); renderList(); });
$('#q').oninput = renderList; $('#fcat').onchange = renderList; $('#allm').onchange = renderList;
$('#fcat').innerHTML = '<option value="">Mọi danh mục</option>' + Core.CATEGORIES.map(c => `<option>${c}</option>`).join('');
const shift = d => { const [y, m] = month.split('-').map(Number); const n = view === 'year' ? new Date(y + d, m - 1, 1) : new Date(y, m - 1 + d, 1); month = monthOf(n.getTime()); render(); };
document.querySelectorAll('#viewSeg button').forEach(b => b.onclick = () => { view = b.dataset.v; render(); });
$('#mprev').onclick = () => shift(-1); $('#mnext').onclick = () => shift(1);

(async () => { db = await open(); await recategorize(); await reload(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {}); })();
