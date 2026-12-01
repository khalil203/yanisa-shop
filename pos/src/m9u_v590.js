/* v5.9.0 — 📅 ออเดอร์ล่วงหน้า: orders customers place on the website (yanisashop.dpdns.org).
   Live: a new order rings, shows a toast and a red count on the menu. Staff confirm → ready → done,
   see the PromptPay slip, mark paid, leave a note the customer sees, or cancel. */
(function () {
  if (!PERMS.some(p => p[0] === 'preorders')) {
    PERMS.push(['preorders', 'ออเดอร์ล่วงหน้า (จากเว็บไซต์)']); ALL_PERMS.push('preorders');
    ['manager', 'cashier'].forEach(r => PERM_DEF[r] && !PERM_DEF[r].includes('preorders') && PERM_DEF[r].push('preorders'));
  }
  PAGE_PERM.preorders = 'preorders';
  PAGE_DESC.preorders = 'ออเดอร์ที่ลูกค้าสั่งล่วงหน้าจากเว็บไซต์ร้าน — ยืนยัน เตรียม ส่งมอบ ดูสลิป';
  if (!PAGES.some(p => p.id === 'preorders')) PAGES.splice(PAGES.findIndex(p => p.id === 'sales') + 1, 0, { id: 'preorders', ic: '📅', name: 'ออเดอร์ล่วงหน้า', perm: 'preorders', roles: [] });
  if (typeof TAB_SHORT === 'object') TAB_SHORT.preorders = ['ล่วงหน้า', 'Orders'];
})();
const _pageOK590 = pageOK;
pageOK = function (p) { if (p.id === 'preorders' && !(S.shop?.public_site && isResto())) return false; return _pageOK590(p); };

const PRE_ST = { new: ['🆕', 'ใหม่', 'warn'], confirmed: ['✅', 'ยืนยันแล้ว', 'info'], ready: ['🍱', 'พร้อมรับ', 'ok'], done: ['🏁', 'เสร็จแล้ว', ''], cancelled: ['❌', 'ยกเลิก', 'bad'] };
const PRE_NEXT = { new: ['confirmed', '✅ ยืนยันออเดอร์'], confirmed: ['ready', '🍱 พร้อมรับ / พร้อมส่ง'], ready: ['done', '🏁 ส่งมอบแล้ว'] };
let PREO = { rows: [], filter: 'open', ch: null, shop: null, poll: null };
const poWhen = d => new Date(d).toLocaleString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
const poDay = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });

async function poLoad() {
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  PREO.rows = await q(sb.from('preorders').select('*').eq('shop_id', S.shop.id).or(`want_at.gte.${since},status.in.(new,confirmed,ready)`).order('want_at').limit(300));
  poBadge();
}
function poBadge() {
  const n = PREO.rows.filter(r => r.status === 'new').length;
  $$('[data-p="preorders"]').forEach(b => { let i = b.querySelector('.pobdg'); if (!n) { i?.remove(); return; }
    if (!i) { i = document.createElement('i'); i.className = 'pobdg'; b.appendChild(i); } i.textContent = n; });
}
function poDing() {
  try { const a = new (window.AudioContext || window.webkitAudioContext)(); [0, .18, .36].forEach((t0, k) => { const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = [880, 1175, 1568][k]; g.gain.setValueAtTime(.25, a.currentTime + t0); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + t0 + .25);
    o.connect(g).connect(a.destination); o.start(a.currentTime + t0); o.stop(a.currentTime + t0 + .26); }); } catch {}
  try { navigator.vibrate?.([120, 60, 120]); } catch {}
}
/* live updates for the open shop */
function poWatch() {
  if (!S.shop || !(S.shop.public_site && isResto()) || !canDo('preorders')) { if (PREO.ch) { sb.removeChannel(PREO.ch); PREO.ch = null; } return; }
  if (PREO.shop === S.shop.id && PREO.ch) return;
  if (PREO.ch) sb.removeChannel(PREO.ch);
  PREO.shop = S.shop.id;
  PREO.ch = sb.channel('po-' + S.shop.id).on('postgres_changes', { event: '*', schema: 'public', table: 'preorders', filter: `shop_id=eq.${S.shop.id}` }, ev => {
    const r = ev.new; if (!r?.id) return;
    const i = PREO.rows.findIndex(x => x.id === r.id); if (i >= 0) PREO.rows[i] = r; else PREO.rows.push(r);
    if (ev.eventType === 'INSERT') { poDing(); toast(`📅 ออเดอร์ใหม่ ${r.code} · ${r.customer_name} · ฿${money(r.total)}`, 'ok'); }
    poBadge(); if (S.page === 'preorders') poRender();
  }).subscribe();
  poLoad().catch(() => {});
  clearInterval(PREO.poll); PREO.poll = setInterval(() => { if (document.visibilityState === 'visible') poLoad().then(() => S.page === 'preorders' && poRender()).catch(() => {}); }, 60000);
}
const _renderShell590 = renderShell;
renderShell = function () { const r = _renderShell590.apply(this, arguments); setTimeout(() => { poWatch(); poBadge(); }, 0); return r; };

VIEWS.preorders = async pg => {
  pg.innerHTML = `<div class="po-top"><div class="seg po-f">${[['open', 'ต้องทำ'], ['today', 'วันนี้'], ['done', 'เสร็จ/ยกเลิก']].map(([k, l]) => `<button class="${PREO.filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
    <a class="btn" href="https://yanisashop.dpdns.org/?site" target="_blank" rel="noopener">🌐 เปิดเว็บไซต์</a></div><div id="poList"><div class="skel"><i></i><i></i></div></div>`;
  $$('[data-f]', pg).forEach(b => b.onclick = () => { PREO.filter = b.dataset.f; $$('[data-f]', pg).forEach(x => x.classList.toggle('on', x === b)); poRender(); });
  await poLoad(); poRender();
};
function poRender() {
  const el = $('#poList'); if (!el) return;
  const today = poDay(Date.now());
  const rows = PREO.rows.filter(r => PREO.filter === 'open' ? ['new', 'confirmed', 'ready'].includes(r.status)
    : PREO.filter === 'today' ? poDay(r.want_at) === today : ['done', 'cancelled'].includes(r.status))
    .sort((a, b) => PREO.filter === 'done' ? new Date(b.want_at) - new Date(a.want_at) : (a.status === 'new' ? -1 : 0) - (b.status === 'new' ? -1 : 0) || new Date(a.want_at) - new Date(b.want_at));
  if (!rows.length) { el.innerHTML = `<div class="empty"><div style="font-size:44px">📅</div><p>${PREO.filter === 'open' ? 'ยังไม่มีออเดอร์ที่ต้องทำ' : 'ไม่มีออเดอร์'}</p><p class="muted">ลูกค้าสั่งล่วงหน้าได้ที่ yanisashop.dpdns.org — ออเดอร์ใหม่จะเด้งและมีเสียงเตือน</p></div>`; return; }
  el.innerHTML = rows.map(r => { const s = PRE_ST[r.status], nx = PRE_NEXT[r.status], late = ['new', 'confirmed'].includes(r.status) && new Date(r.want_at) < Date.now();
    return `<div class="card po ${r.status}" data-id="${r.id}">
      <div class="po-h"><b class="po-code">${esc(r.code)}</b><span class="chip ${s[2]}">${s[0]} ${s[1]}</span>${late ? '<span class="chip bad">⏰ เลยเวลา</span>' : ''}<span class="po-when">${r.kind === 'delivery' ? '🛵 ส่ง' : '🏪 รับ'} ${poWhen(r.want_at)}</span></div>
      <div class="po-c">👤 <b>${esc(r.customer_name)}</b> · <a href="tel:${esc(r.phone)}">📞 ${esc(r.phone.replace(/(\d{3})(\d{3})(\d+)/, '$1-$2-$3'))}</a></div>
      ${r.address ? `<div class="po-c">📍 ${esc(r.address)} · <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.address)}" target="_blank" rel="noopener">แผนที่</a></div>` : ''}
      <div class="po-items">${(r.items || []).map(l => `<div><span>${l.qty}× ${esc(l.name)}${l.choices?.length ? ` <em>(${esc(l.choices.join(', '))})</em>` : ''}${l.note ? ` <small>· ${esc(l.note)}</small>` : ''}</span><b>฿${money(l.total)}</b></div>`).join('')}</div>
      ${r.note ? `<div class="po-note">📝 ${esc(r.note)}</div>` : ''}${r.staff_note ? `<div class="po-note staff">💬 ร้านแจ้งลูกค้า: ${esc(r.staff_note)}</div>` : ''}
      <div class="po-f2"><span class="po-tot">฿${money(r.total)}</span>
        <span class="chip ${r.paid ? 'ok' : r.slip_path ? 'info' : ''}">${r.pay_method === 'promptpay' ? '📱 พร้อมเพย์' : '💵 เงินสด'}${r.paid ? ' · ชำระแล้ว' : r.slip_path ? ' · มีสลิป' : ''}</span></div>
      <div class="po-act">${nx ? `<button class="btn p" data-a="next">${nx[1]}</button>` : ''}
        ${r.slip_path ? '<button class="btn" data-a="slip">🧾 ดูสลิป</button>' : ''}
        ${!['done', 'cancelled'].includes(r.status) ? `<button class="btn" data-a="paid">${r.paid ? '↩️ ยังไม่จ่าย' : '💰 รับเงินแล้ว'}</button><button class="btn" data-a="msg">💬 แจ้งลูกค้า</button><button class="btn bad" data-a="cancel">ยกเลิก</button>` : ''}</div></div>`; }).join('');
  $$('.po [data-a]', el).forEach(b => b.onclick = () => poAct(b.closest('.po').dataset.id, b.dataset.a, b));
}
async function poAct(id, a, b) {
  const r = PREO.rows.find(x => x.id === id); if (!r) return;
  let up = null;
  if (a === 'next') up = { status: PRE_NEXT[r.status][0], ...(PRE_NEXT[r.status][0] === 'done' && r.pay_method === 'cash' ? { paid: true } : {}) };
  else if (a === 'paid') up = { paid: !r.paid };
  else if (a === 'cancel') { if (!await confirmBox(`ยกเลิกออเดอร์ ${r.code} ของ ${r.customer_name}?`)) return; up = { status: 'cancelled' }; }
  else if (a === 'msg') { const m = modal('💬 แจ้งลูกค้า', `<p class="muted">ลูกค้าจะเห็นข้อความนี้เมื่อเช็กสถานะออเดอร์ ${esc(r.code)} บนเว็บไซต์ (เช่น ค่าส่ง ฿20, ผลไม้หมด เปลี่ยนเป็น…)</p><textarea id="pomsg" rows="3" maxlength="300" style="width:100%">${esc(r.staff_note || '')}</textarea>`, { foot: '<button class="btn p" id="pomok">บันทึก</button>' });
    $('#pomok', m).onclick = async () => { try { await poSave(r, { staff_note: $('#pomsg', m).value.trim() || null }); m.close(); } catch (e) { fail(e); } }; return; }
  else if (a === 'slip') { try { const { data, error } = await sb.storage.from('slips').createSignedUrl(r.slip_path, 600); if (error) throw error;
      modal(`🧾 สลิป ${esc(r.code)} · ฿${money(r.total)}`, `<img src="${esc(data.signedUrl)}" alt="slip" style="width:100%;border-radius:12px">`, { foot: r.paid ? '' : '<button class="btn p" id="slok">💰 ยอดถูกต้อง รับเงินแล้ว</button>' });
      const ok = $('#slok'); if (ok) ok.onclick = async () => { try { await poSave(r, { paid: true }); $$('.mbg').pop()?.close?.(); } catch (e) { fail(e); } }; } catch (e) { fail(e); } return; }
  if (!up) return;
  b.disabled = true; try { await poSave(r, up); } catch (e) { fail(e); b.disabled = false; }
}
async function poSave(r, up) {
  const row = await q(sb.from('preorders').update({ ...up, updated_at: new Date().toISOString() }).eq('id', r.id).select().single());
  Object.assign(r, row); poBadge(); poRender(); toast('บันทึกแล้ว', 'ok');
}
