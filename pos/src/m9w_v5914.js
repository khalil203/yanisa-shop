/* v5.9.15 — ยอดขายตามหมวดหมู่ on the dashboard (replaces the old fixed "this month" chart).
   Follows the dashboard's own range buttons (วันนี้ / เมื่อวาน / 7 วัน / 30 วัน / เดือนนี้ / กำหนดเอง),
   uses each category's own colour, shows share + profit, and a tap on a category opens every item and every sale line.
   Numbers come from the server (sales_by_category / sales_lines_by_category) and refresh every 30 s,
   together with the today / this-month tiles, so every device shows the same figures. */
const CS = { a: null, b: null, key: 'today', data: null };
const csPct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const csChip = c => c.color ? `style="background:${esc(c.color)};color:${catText(c)}"` : '';
const csRangeName = () => (RANGES.find(r => r[0] === CS.key) || [])[1] || '';
const csLabel = () => { if (!CS.a) return ''; const f = d => d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  return ymd(CS.a) === ymd(CS.b) ? f(CS.a) : `${f(CS.a)} – ${f(CS.b)}`; };

/* remember the dashboard's selected range and redraw the category panel when it changes */
const _rangeBar915 = rangeBar;
rangeBar = function (el, onChange, def) {
  if (el && el.id === 'dr') {
    const inner = onChange;
    onChange = (a, b, key) => { CS.a = a; CS.b = b; CS.key = key; csLoad(false); return inner(a, b, key); };
  }
  return _rangeBar915(el, onChange, def);
};

function csDashPanel() {
  if (S.page !== 'dashboard' || $('#dcat')) return;
  const anchor = $('#dr'); if (!anchor) return;
  anchor.insertAdjacentHTML('afterend', `<div class="card cs-panel" id="dcat"><div class="cs-h"><b id="cstitle">ยอดขายตามหมวดหมู่</b><span class="muted" id="cslbl"></span></div>
    <div class="cs-kpi" id="cssum"></div><div id="csbars"><div class="skel"><i></i><i></i></div></div></div>`);
}
async function csLoad(quiet) {
  csDashPanel(); if (!$('#dcat') || !CS.a) return;
  try {
    const { data, error } = await sb.rpc('sales_by_category', { p_shop: S.shop.id, p_from: CS.a.toISOString(), p_to: new Date(CS.b.getTime() + 1).toISOString() });
    if (error) throw error; CS.data = data; csDraw();
  } catch (e) { if (!quiet) { const b = $('#csbars'); if (b) b.innerHTML = `<p class="muted">โหลดยอดตามหมวดไม่สำเร็จ — ${esc(e.message || e)}</p>`; } }
}
function csDraw() {
  const box = $('#dcat'); if (!box) return;
  const d = CS.data || { total: 0, profit: 0, bills: 0, cats: [] }, tot = num(d.total), pr = canDo('view_profit');
  const sold = d.cats.filter(c => num(c.sales)), none = d.cats.filter(c => !num(c.sales));
  $('#cstitle').textContent = `ยอดขายตามหมวดหมู่ · ${csRangeName()}`; $('#cslbl').textContent = csLabel();
  $('#cssum').innerHTML = `<span><small>ยอดขาย</small><b>฿${money(tot)}</b></span><span><small>บิล</small><b>${qtyf(d.bills)}</b></span>${pr ? `<span><small>กำไร</small><b class="${num(d.profit) < 0 ? 'bad' : 'ok'}">฿${money(d.profit)}</b><em>${csPct(num(d.profit), tot)}%</em></span>` : ''}<span><small>หมวดที่ขายได้</small><b>${sold.length}/${d.cats.length}</b></span>`;
  if (!sold.length) { $('#csbars').innerHTML = '<p class="muted cs-empty">ยังไม่มียอดขายในช่วงนี้</p>'; return; }
  const max = Math.max(...sold.map(c => num(c.sales)), 1), col = c => esc(c.color || 'var(--brand)');
  $('#csbars').innerHTML = `
    <div class="cs-stack" title="สัดส่วนยอดขาย">${sold.map(c => `<i data-c="${esc(c.id)}" style="flex:${num(c.sales)};background:${col(c)}" title="${esc(c.name)} ${csPct(num(c.sales), tot)}%"></i>`).join('')}</div>
    <div class="cs-rows">${sold.map((c, i) => `<button type="button" class="cs-row" data-c="${esc(c.id)}">
      <span class="cs-rk">${i + 1}</span>
      <span class="cs-dot" style="background:${col(c)}"></span>
      <span class="cs-n">${c.icon ? esc(c.icon) + ' ' : ''}${esc(c.name)}</span>
      <span class="cs-mb"><i style="width:${Math.max(3, num(c.sales) / max * 100)}%;background:${col(c)}"></i></span>
      <span class="cs-p">${csPct(num(c.sales), tot)}%</span>
      <b class="cs-a">฿${money(c.sales)}</b>
      <span class="cs-x">${qtyf(c.qty)} ชิ้น${pr ? ` · กำไร ${money(c.profit)}` : ''}</span></button>`).join('')}</div>
    ${none.length ? `<details class="cs-none"><summary>ยังไม่มียอดขาย <b>${none.length}</b> หมวด</summary><div>${none.map(c => `<span class="cs-chip sm" ${csChip(c)}>${c.icon ? esc(c.icon) + ' ' : ''}${esc(c.name)}</span>`).join('')}</div></details>` : ''}`;
  $$('[data-c]', $('#csbars')).forEach(b => b.onclick = () => csDetail(d.cats.find(c => c.id === b.dataset.c)));
}
async function csDetail(c) {
  if (!c || !CS.a) return;
  const pr = canDo('view_profit');
  const m = modal(`${c.icon ? c.icon + ' ' : ''}${c.name} · ${csLabel()}`, '<div class="skel"><i></i><i></i><i></i></div>', { wide: true });
  const hd = $('.mh h3', m); if (hd) hd.innerHTML = `<span class="cs-chip" ${csChip(c)}>${c.icon ? esc(c.icon) + ' ' : ''}${esc(c.name)}</span> <small class="muted">${esc(csLabel())}</small>`;
  try {
    const { data: rows, error } = await sb.rpc('sales_lines_by_category', { p_shop: S.shop.id, p_from: CS.a.toISOString(), p_to: new Date(CS.b.getTime() + 1).toISOString(), p_cat: c.id });
    if (error) throw error;
    const items = {}; rows.forEach(r => { const it = items[r.name] ||= { name: r.name, qty: 0, total: 0, cost: 0 }; it.qty += num(r.qty); it.total += num(r.total); it.cost += num(r.cost); });
    const list = Object.values(items).sort((a, b) => b.total - a.total), tot = list.reduce((a, x) => a + x.total, 0), cost = list.reduce((a, x) => a + x.cost, 0);
    const bills = new Set(rows.map(r => r.bill_no)).size, qty = list.reduce((a, x) => a + x.qty, 0);
    const time = s => new Date(s).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    $('.mb', m).innerHTML = `<div class="cs-sum in"><div class="stat"><span>ยอดขาย</span><b>฿${money(tot)}</b></div><div class="stat"><span>บิล</span><b>${qtyf(bills)}</b></div><div class="stat"><span>ชิ้น</span><b>${qtyf(qty)}</b></div>${pr ? `<div class="stat"><span>กำไร</span><b class="${tot - cost < 0 ? 'bad' : 'ok'}">฿${money(tot - cost)}</b></div>` : ''}</div>
      <h4 class="cs-h4">สรุปตามสินค้า (${list.length})</h4>
      <div class="tbl-wrap"><table class="tbl cs-t"><thead><tr><th>สินค้า</th><th class="r">จำนวน</th><th class="r">ยอด</th>${pr ? '<th class="r">กำไร</th>' : ''}<th class="r">%</th></tr></thead><tbody>
      ${list.map(i => `<tr><td>${esc(i.name)}</td><td class="r">${qtyf(i.qty)}</td><td class="r"><b>${money(i.total)}</b></td>${pr ? `<td class="r ${i.total - i.cost < 0 ? 'bad' : ''}">${money(i.total - i.cost)}</td>` : ''}<td class="r muted">${csPct(i.total, tot)}</td></tr>`).join('')}</tbody></table></div>
      <h4 class="cs-h4">ทุกรายการขาย (${rows.length})</h4>
      <div class="cs-rec">${rows.map(r => `<div class="cs-ln" role="button" tabindex="0" data-sale="${esc(r.sale_id || '')}" title="ดูบิล"><div class="cs-l1"><b>${esc(r.name)}</b>${r.channel === 'lineman' ? ' <span class="chip ok">LINE MAN</span>' : ''}<span class="muted">${qtyf(r.qty)} × ${money(r.price)}</span></div>
        <b class="cs-amt">฿${money(r.total)} <span class="cs-go">›</span></b><div class="cs-l2 muted">${time(r.at)} · 🧾 บิล ${esc(r.bill_no || '-')} · ${esc(r.cashier || '')} ${r.pay === 'cash' ? '💵 เงินสด' : '📱 โอน/สแกน'}</div></div>`).join('') || '<p class="muted">ไม่มีรายการ</p>'}</div>`;
    $$('.cs-ln[data-sale]', m).forEach(el => { const go = () => csOpenBill(el.dataset.sale); el.onclick = go; el.onkeydown = e => { if (e.key === 'Enter') go(); }; });
  } catch (e) { fail(e); m.close(); }
}
/* tap a sale line → the full bill (receipt, payments, refunds, reprint) */
async function csOpenBill(id) {
  if (!id) return;
  try { const sale = await q(sb.from('sales').select('*').eq('id', id).single()); await billDetail(sale, () => csLoad(true)); } catch (e) { fail(e); }
}
/* keep the dashboard live: tiles + categories every 30 s and whenever the app comes back to the front */
function csTick() { if (S.page !== 'dashboard' || document.visibilityState !== 'visible' || $('.mbg')) return; if (typeof dstripLoad === 'function') dstripLoad(true); csLoad(true); }
setInterval(csTick, 30000);
document.addEventListener('visibilitychange', csTick);
