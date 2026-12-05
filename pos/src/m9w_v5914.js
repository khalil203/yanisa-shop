/* v5.9.14 — 🗂️ ยอดขายตามหมวด: sales dashboard by category.
   Totals, share, profit and bills per category for a date range; tap a category → every item and every sale line.
   Data comes from the server (sales_by_category / sales_lines_by_category), refreshes every 30 s while open. */
(function () {
  if (!PAGES.some(p => p.id === 'catsales')) {
    const at = PAGES.findIndex(p => p.id === 'dashboard');
    PAGES.splice(at + 1, 0, { id: 'catsales', ic: '🗂️', name: 'ยอดขายตามหมวด', perm: 'view_reports', roles: [] });
  }
  PAGE_PERM.catsales = 'view_reports';
  PAGE_DESC.catsales = 'ยอดขาย กำไร และทุกรายการขาย แยกตามหมวดหมู่สินค้า';
  if (typeof TAB_SHORT === 'object') TAB_SHORT.catsales = ['ตามหมวด', 'By cat'];
})();

const CS = { range: 'today', from: '', to: '', data: null, timer: null };
const csDay = (d = new Date()) => new Date(d.getTime() + 7 * 36e5).toISOString().slice(0, 10);
const csAddDays = (s, n) => csDay(new Date(new Date(s + 'T12:00:00+07:00').getTime() + n * 864e5));
function csSpan() {
  const today = csDay();
  const [a, b] = CS.range === 'today' ? [today, today] : CS.range === 'yday' ? [csAddDays(today, -1), csAddDays(today, -1)]
    : CS.range === '7d' ? [csAddDays(today, -6), today] : CS.range === 'month' ? [today.slice(0, 8) + '01', today]
    : [CS.from || today, CS.to || CS.from || today];
  const [f, t] = a <= b ? [a, b] : [b, a];
  return { f, t, from: `${f}T00:00:00+07:00`, to: `${csAddDays(t, 1)}T00:00:00+07:00` };
}
const csLabel = () => { const { f, t } = csSpan(); const d = s => new Date(s + 'T12:00:00+07:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'Asia/Bangkok' }); return f === t ? d(f) : `${d(f)} – ${d(t)}`; };
const csChip = c => c.color ? `style="background:${esc(c.color)};color:${catText(c)}"` : '';
const csPct = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;

VIEWS.catsales = async pg => {
  const pr = canDo('view_profit');
  pg.innerHTML = `<div class="cs-top">
      <div class="seg cs-r">${[['today', 'วันนี้'], ['yday', 'เมื่อวาน'], ['7d', '7 วัน'], ['month', 'เดือนนี้'], ['custom', 'เลือกวัน']].map(([k, l]) => `<button type="button" data-r="${k}" class="${CS.range === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="cs-cus" ${CS.range === 'custom' ? '' : 'hidden'}><input type="date" class="in" id="csf" value="${CS.from || csDay()}"><span>ถึง</span><input type="date" class="in" id="cst" value="${CS.to || CS.from || csDay()}"></div>
    </div>
    <div class="cs-sum" id="cssum"></div>
    <div class="card cs-chart"><div class="cs-h"><b>สัดส่วนยอดขายตามหมวด</b><span class="muted" id="cslbl"></span></div><div id="csbars"><div class="skel"><i></i><i></i></div></div></div>
    <div class="cs-list" id="cslist"></div>`;
  $$('[data-r]', pg).forEach(b => b.onclick = () => { CS.range = b.dataset.r; $$('[data-r]', pg).forEach(x => x.classList.toggle('on', x === b)); $('.cs-cus', pg).hidden = CS.range !== 'custom'; csLoad(); });
  $('#csf', pg).onchange = e => { CS.from = e.target.value; csLoad(); };
  $('#cst', pg).onchange = e => { CS.to = e.target.value; csLoad(); };
  await csLoad();
  clearInterval(CS.timer);
  CS.timer = setInterval(() => { if (S.page !== 'catsales') return clearInterval(CS.timer); if (document.visibilityState === 'visible' && !$('.mbg')) csLoad(true); }, 30000);

  async function csLoad(quiet) {
    const sp = csSpan();
    try {
      const { data, error } = await sb.rpc('sales_by_category', { p_shop: S.shop.id, p_from: sp.from, p_to: sp.to });
      if (error) throw error; CS.data = data; csDraw();
    } catch (e) { if (!quiet) fail(e); }
  }
  function csDraw() {
    const d = CS.data || { total: 0, profit: 0, bills: 0, cats: [] }, tot = num(d.total);
    $('#cslbl').textContent = csLabel();
    $('#cssum').innerHTML = `<div class="stat"><span>ยอดขายรวม</span><b>฿${money(tot)}</b></div>
      ${pr ? `<div class="stat"><span>กำไรขั้นต้น</span><b class="${num(d.profit) < 0 ? 'bad' : 'ok'}">฿${money(d.profit)}</b><small>${csPct(num(d.profit), tot)}%</small></div>` : ''}
      <div class="stat"><span>จำนวนบิล</span><b>${qtyf(d.bills)}</b></div>
      <div class="stat"><span>เฉลี่ยต่อบิล</span><b>฿${money(d.bills ? tot / d.bills : 0)}</b></div>`;
    if (!d.cats.length) { $('#csbars').innerHTML = '<div class="empty"><div style="font-size:40px">🗂️</div><p>ยังไม่มียอดขายในช่วงนี้</p></div>'; $('#cslist').innerHTML = ''; return; }
    const max = Math.max(...d.cats.map(c => num(c.sales)), 1);
    $('#csbars').innerHTML = d.cats.map(c => `<button type="button" class="cs-bar" data-c="${esc(c.id)}">
        <span class="cs-nm"><span class="cs-chip" ${csChip(c)}>${c.icon ? esc(c.icon) + ' ' : ''}${esc(c.name)}</span></span>
        <span class="cs-tr"><i style="width:${Math.max(2, num(c.sales) / max * 100)}%;background:${esc(c.color || 'var(--brand)')}"></i></span>
        <span class="cs-v"><b>฿${money(c.sales)}</b><small>${csPct(num(c.sales), tot)}%</small></span></button>`).join('');
    $('#cslist').innerHTML = d.cats.map(c => `<button type="button" class="card cs-card" data-c="${esc(c.id)}" style="--cc:${esc(c.color || 'var(--brand)')}">
        <div class="cs-ch"><span class="cs-chip" ${csChip(c)}>${c.icon ? esc(c.icon) + ' ' : ''}${esc(c.name)}</span><span class="cs-sh">${csPct(num(c.sales), tot)}%</span></div>
        <div class="cs-big">฿${money(c.sales)}</div>
        <div class="cs-meta"><span>🧾 ${qtyf(c.bills)} บิล</span><span>📦 ${qtyf(c.qty)} ชิ้น</span>${pr ? `<span class="${num(c.profit) < 0 ? 'bad' : 'ok'}">💰 กำไร ฿${money(c.profit)} (${csPct(num(c.profit), num(c.sales))}%)</span>` : ''}</div>
        <div class="cs-more">ดูทุกรายการ ›</div></button>`).join('');
    $$('[data-c]', $('#pg')).forEach(b => b.onclick = () => csDetail(d.cats.find(c => c.id === b.dataset.c)));
  }
};

async function csDetail(c) {
  if (!c) return;
  const pr = canDo('view_profit'), sp = csSpan();
  const m = modal(`🗂️ ${c.icon ? c.icon + ' ' : ''}${c.name} · ${csLabel()}`, '<div class="skel"><i></i><i></i><i></i></div>', { wide: true });
  const hd = $('.mh h3', m); if (hd && c.color) { hd.innerHTML = `<span class="cs-chip" ${csChip(c)}>${c.icon ? esc(c.icon) + ' ' : ''}${esc(c.name)}</span> <small class="muted">${esc(csLabel())}</small>`; }
  try {
    const { data: rows, error } = await sb.rpc('sales_lines_by_category', { p_shop: S.shop.id, p_from: sp.from, p_to: sp.to, p_cat: c.id });
    if (error) throw error;
    const items = {}; rows.forEach(r => { const k = r.name; const it = items[k] ||= { name: k, qty: 0, total: 0, cost: 0, bills: new Set() }; it.qty += num(r.qty); it.total += num(r.total); it.cost += num(r.cost); it.bills.add(r.bill_no); });
    const list = Object.values(items).sort((a, b) => b.total - a.total), tot = list.reduce((a, x) => a + x.total, 0);
    const time = s => new Date(s).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
    const body = $('.mb', m);
    body.innerHTML = `<div class="cs-sum in"><div class="stat"><span>ยอดขาย</span><b>฿${money(tot)}</b></div><div class="stat"><span>บิล</span><b>${qtyf(c.bills)}</b></div><div class="stat"><span>ชิ้น</span><b>${qtyf(c.qty)}</b></div>${pr ? `<div class="stat"><span>กำไร</span><b class="${num(c.profit) < 0 ? 'bad' : 'ok'}">฿${money(c.profit)}</b></div>` : ''}</div>
      <h4 class="cs-h4">สรุปตามสินค้า (${list.length})</h4>
      <div class="tbl-wrap"><table class="tbl cs-t"><thead><tr><th>สินค้า</th><th class="r">จำนวน</th><th class="r">ยอด</th>${pr ? '<th class="r">กำไร</th>' : ''}<th class="r">%</th></tr></thead><tbody>
      ${list.map(i => `<tr><td>${esc(i.name)}</td><td class="r">${qtyf(i.qty)}</td><td class="r"><b>${money(i.total)}</b></td>${pr ? `<td class="r ${i.total - i.cost < 0 ? 'bad' : ''}">${money(i.total - i.cost)}</td>` : ''}<td class="r muted">${csPct(i.total, tot)}</td></tr>`).join('')}</tbody></table></div>
      <h4 class="cs-h4">ทุกรายการขาย (${rows.length})</h4>
      <div class="cs-rec">${rows.map(r => `<div class="cs-ln"><div class="cs-l1"><b>${esc(r.name)}</b>${r.channel === 'lineman' ? ' <span class="chip ok">LINE MAN</span>' : ''}<span class="muted">${qtyf(r.qty)} × ${money(r.price)}</span></div>
        <b class="cs-amt">฿${money(r.total)}</b><div class="cs-l2 muted">${time(r.at)} · บิล ${esc(r.bill_no || '-')} · ${esc(r.cashier || '')} ${r.pay === 'cash' ? '💵 เงินสด' : '📱 โอน/สแกน'}</div></div>`).join('') || '<p class="muted">ไม่มีรายการ</p>'}</div>`;
  } catch (e) { fail(e); m.close(); }
}
