import { E, rp } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { B, iconButton } from '../components/actions.js';
import { F } from '../components/forms.js';
import { statusLabel, emptyState, D } from '../components/data-display.js';
import { notification, toast } from '../components/feedback.js';
import { showDialog, showReasonDialog } from '../components/overlays.js';
import { heroStat, filterButton, filterChips, listCard, backNav, detailHead, cardSection, detailLine, summaryRows, infoBlock, actionBar, openFilterSheet } from '../components/list-kit.js';
import { posStore } from '../services/pos-store.js';
import { stockEngine } from '../services/stock-engine.js';
import { settingsStore } from '../services/settings-store.js';

export function createTransactionsPage(root, onView, isActive, getRole = () => 'owner') {
  let view = 'list', query = '', period = 'month', statusFilter = 'recorded', methodFilter = 'all', from = '', to = '', selected = null, notice = '';
  const todayISO = () => stockEngine.dateKey();
  const timeLabel = s => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(s));
  const shortTime = s => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(s));
  const option = (v, l, s) => `<option value="${E(v)}" ${v === s ? 'selected' : ''}>${E(l)}</option>`;
  const isVoid = t => t.status === 'voided';
  const statusMark = t => statusLabel(isVoid(t) ? 'Dibatalkan' : 'Tercatat', isVoid(t) ? 'error' : 'success', isVoid(t) ? '' : 'check');
  const kindLabel = k => (k === 'product' ? 'Produk' : 'Layanan');
  const shell = html => { root.innerHTML = `${notice ? toast(notice) : ''}${html}`; onView(view); };

  const PERIODS = [['month', 'Bulan ini'], ['today', 'Hari ini'], ['all', 'Semua tanggal'], ['custom', 'Rentang tanggal']];
  const STATUSES = [['recorded', 'Tercatat'], ['all', 'Semua status'], ['void', 'Dibatalkan']];
  const METHODS = [['all', 'Semua metode'], ['Tunai', 'Tunai'], ['QRIS', 'QRIS'], ['Transfer', 'Transfer']];
  const label = (arr, v) => arr.find(x => x[0] === v)?.[1] || '';
  const DEFAULTS = { period: 'month', statusFilter: 'recorded', methodFilter: 'all' };
  const activeCount = () => (period !== 'month' ? 1 : 0) + (statusFilter !== 'recorded' ? 1 : 0) + (methodFilter !== 'all' ? 1 : 0);

  function resetFilters() { query = ''; period = 'month'; statusFilter = 'recorded'; methodFilter = 'all'; from = todayISO().slice(0, 7) + '-01'; to = todayISO(); }
  const rangeInvalid = () => period === 'custom' && (!from || !to || from > to);

  function filtered() {
    const q = query.trim().toLowerCase(), today = todayISO();
    return posStore.list().filter(t =>
      (statusFilter === 'all' || (statusFilter === 'void' ? isVoid(t) : !isVoid(t))) &&
      (methodFilter === 'all' || t.paymentMethod === methodFilter) &&
      (period === 'all' || (period === 'today' && t.date === today) || (period === 'month' && t.date.slice(0, 7) === today.slice(0, 7)) ||
        (period === 'custom' && from && to && from <= to && t.date >= from && t.date <= to)) &&
      (!q || `${t.id} ${t.customer.name} ${t.items.map(i => i.name).join(' ')}`.toLowerCase().includes(q)));
  }

  function heroMarkup() {
    if (rangeInvalid()) return '';
    const rows = filtered();
    if (statusFilter === 'void') return heroStat({ label: 'Transaksi dibatalkan', total: String(rows.length), sub: `transaksi · ${label(PERIODS, period).toLowerCase()}`, tone: 'void' });
    const ok = rows.filter(t => !isVoid(t));
    const total = ok.reduce((s, t) => s + t.grandTotal, 0);
    const by = m => ok.filter(t => t.paymentMethod === m).reduce((s, t) => s + t.grandTotal, 0);
    return heroStat({ label: `Total penjualan · ${label(PERIODS, period).toLowerCase()}`, total: rp(total), sub: `${ok.length} transaksi`, minis: ['Tunai', 'QRIS', 'Transfer'].map(m => ({ label: m, value: rp(by(m)), pct: total ? Math.round(by(m) / total * 100) : 0 })) });
  }

  const action = t => iconButton('trx-detail', 'eye', 'Detail ' + t.id, `data-id="${t.id}"`);

  function listBody() {
    if (rangeInvalid()) return `<div class="stock-list-error">${notification('error', 'Pilih tanggal awal dan akhir yang valid.', 'Rentang tanggal tidak valid')}</div>`;
    const rows = filtered();
    if (!rows.length) return emptyState('Tidak ada transaksi.', B('trx-reset', 'Reset filter')) + '<div class="foot">0 transaksi</div>';
    return `<div class="desktop-data tablewrap"><table class="stock-table"><thead><tr><th>Transaksi</th><th>Pelanggan</th><th>Total bayar</th><th>Metode</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${rows.map(t => `<tr><td><button class="namebutton" type="button" data-a="trx-detail" data-id="${t.id}">${t.id}</button><div class="muted">${E(timeLabel(t.postedAt))}</div></td><td>${t.customer.name ? E(t.customer.name) : '-'}</td><td><strong>${rp(t.grandTotal)}</strong></td><td>${E(t.paymentMethod)}</td><td>${statusMark(t)}</td><td>${action(t)}</td></tr>`).join('')}</tbody></table></div><div class="mobile-data">${rows.map(t => listCard({ action: 'trx-detail', id: t.id, title: t.id, amount: rp(t.grandTotal), sub: [shortTime(t.postedAt), t.paymentMethod, t.customer.name].filter(Boolean).join(' · '), badge: isVoid(t) ? statusMark(t) : '', muted: isVoid(t) })).join('')}</div><div class="foot">${rows.length} transaksi</div>`;
  }

  const selectField = (id, aria, opts, cur) => `<div class="filter stock-status"><select id="${id}" aria-label="${aria}">${opts.map(([v, l]) => option(v, l, cur)).join('')}</select></div>`;
  const dateRange = () => period === 'custom' ? `<div class="two stock-date-range">${F('Dari', 'trx-from', from, 'date', `max="${todayISO()}"`)}${F('Sampai', 'trx-to', to, 'date', `min="${E(from)}" max="${todayISO()}"`)}</div>` : '';

  function chipsMarkup() {
    const chips = [];
    if (period !== 'month') chips.push({ key: 'period', label: label(PERIODS, period) });
    if (statusFilter !== 'recorded') chips.push({ key: 'status', label: label(STATUSES, statusFilter) });
    if (methodFilter !== 'all') chips.push({ key: 'method', label: methodFilter });
    return filterChips('trx-chip-remove', chips);
  }

  function list() {
    shell(`<h1 class="route-title">Transaksi</h1><div id="trx-hero">${heroMarkup()}</div><section class="panel"><div class="toolbar lk-toolbar"><div class="search">${I('search', 18)}<input id="trx-search" type="search" value="${E(query)}" placeholder="Cari transaksi..." aria-label="Cari transaksi"></div>${filterButton('trx-filter', activeCount())}<div class="lk-inline-filters">${selectField('trx-period', 'Filter tanggal', PERIODS, period)}${selectField('trx-status', 'Filter status', STATUSES, statusFilter)}${selectField('trx-method', 'Filter metode bayar', METHODS, methodFilter)}</div></div><div class="lk-inline-filters">${dateRange()}</div><div id="trx-chips">${chipsMarkup()}</div><div id="trx-rows">${listBody()}</div></section>`);
  }

  function openSheet() {
    openFilterSheet({
      groups: [{ key: 'period', title: 'Tanggal', options: PERIODS }, { key: 'statusFilter', title: 'Status', options: STATUSES }, { key: 'methodFilter', title: 'Metode bayar', options: METHODS }],
      values: { period, statusFilter, methodFilter, from, to }, defaults: DEFAULTS, today: todayISO(),
      onApply: v => { ({ period, statusFilter, methodFilter, from, to } = v); list(); }
    });
  }

  const back = () => `<button type="button" class="back" data-a="trx-back" aria-label="Kembali">${I('back')}</button>`;

  function itemsMarkup(t) {
    const ls = t.items.map(i => {
      const disc = (i.itemDiscount || 0) + (i.allocatedTrxDiscount || 0);
      const detail = [];
      if (i.qty > 1 || i.masterPrice !== i.price) detail.push(`${i.qty} × ${rp(i.price)}`);
      if (i.masterPrice !== i.price) detail.push(`harga master ${rp(i.masterPrice)}`);
      if (disc) detail.push(`diskon −${rp(disc)}`);
      return { name: i.name, emp: i.employeeName, kind: kindLabel(i.kind), qty: i.qty, price: i.price, master: i.masterPrice, disc, net: i.net, detail: detail.join(' · ') };
    });
    return `<div class="desktop-data tablewrap"><table class="stock-detail-table"><thead><tr><th>Item</th><th>Jumlah</th><th>Harga</th><th>Diskon</th><th>Subtotal</th></tr></thead><tbody>${ls.map(l => `<tr><td><div class="itemname">${E(l.name)}</div><div class="muted">${E(l.emp || l.kind)}</div></td><td>${l.qty}</td><td>${rp(l.price)}${l.master !== l.price ? ` <span class="muted">(master ${rp(l.master)})</span>` : ''}</td><td>${l.disc ? '−' + rp(l.disc) : '-'}</td><td><strong>${rp(l.net)}</strong></td></tr>`).join('')}</tbody></table></div><div class="mobile-data">${ls.map(l => detailLine({ name: l.name, sub: l.emp || l.kind, detail: l.detail, amount: rp(l.net) })).join('')}</div>`;
  }

  function summaryCard(t) {
    const modeLabel = t.discountMode === 'trx' ? 'Diskon transaksi' : t.discountMode === 'item' ? 'Diskon item' : 'Diskon';
    const cash = t.paymentMethod === 'Tunai';
    const proof = t.proof ? `<div class="trx-proof"><div class="muted">Bukti pembayaran</div><img src="${E(t.proof.dataUrl)}" alt="Bukti pembayaran ${E(t.id)}"></div>` : '';
    const rows = [{ label: 'Subtotal', value: rp(t.grossSubtotal) }];
    if (t.totalDiscount > 0) rows.push({ label: modeLabel, value: '−' + rp(t.totalDiscount) });
    t.tips.forEach(x => rows.push({ label: 'Tips · ' + x.employeeName, value: rp(x.amount) }));
    rows.push({ label: 'Total bayar', value: rp(t.grandTotal), grand: true });
    const pay = [{ label: 'Dibayar dengan', value: t.paymentMethod }];
    if (cash) pay.push({ label: 'Uang diterima', value: rp(t.cashReceived) }, { label: 'Kembalian', value: rp(t.change) });
    return cardSection('', summaryRows(rows) + infoBlock(pay, proof));
  }

  function detail() {
    const t = posStore.find(selected);
    if (!t) { toList(); return; }
    const owner = getRole() === 'owner';
    const who = [t.actor, t.customer.name, t.customer.phone].filter(Boolean).map(E).join(' · ');
    shell(`${backNav('trx-back', 'Transaksi')}${isVoid(t) ? `<div class="lk-void-note">${notification('error', `Alasan: ${t.voidReason} — ${t.voidedBy} · ${timeLabel(t.voidedAt)}`, 'Transaksi dibatalkan')}</div>` : ''}${cardSection('', detailHead({ title: t.id, badge: statusMark(t), meta: `${E(timeLabel(t.postedAt))} · ${who}` }) + `<h3 class="lk-label">Item</h3>` + itemsMarkup(t))}${summaryCard(t)}${t.note ? cardSection('', D('Catatan', E(t.note))) : ''}${actionBar(B('trx-print', I('receipt', 16) + ' Cetak / Simpan PDF') + (owner && !isVoid(t) ? B('trx-void', 'Batalkan Transaksi', 'danger-outline') : ''))}`);
  }

  function receiptHtml(t) {
    const prof = settingsStore.getProfile();
    const logo = prof.logoDataUrl ? `<img class="r-logo" src="${E(prof.logoDataUrl)}" alt="">` : '';
    const rows = t.items.map(i => `<div class="r-item"><div>${E(i.name)}${i.employeeName ? ` <small>(${E(i.employeeName)})</small>` : ''}</div><div class="r-line"><span>${i.qty} × ${rp(i.price)}</span><span>${rp(i.gross)}</span></div>${(i.itemDiscount + i.allocatedTrxDiscount) > 0 ? `<div class="r-line"><span>Diskon</span><span>−${rp(i.itemDiscount + i.allocatedTrxDiscount)}</span></div>` : ''}</div>`).join('');
    const line = (l, v, b = false) => `<div class="r-line${b ? ' r-bold' : ''}"><span>${l}</span><span>${v}</span></div>`;
    return `<div class="receipt"><div class="r-center">${logo}<strong>${E(prof.name)}</strong>${prof.address ? `<div>${E(prof.address)}</div>` : ''}${prof.phone ? `<div>${E(prof.phone)}</div>` : ''}</div>${isVoid(t) ? '<div class="r-void">DIBATALKAN</div>' : ''}<hr><div>${t.id}</div><div>${E(timeLabel(t.postedAt))}</div><div>Kasir: ${E(t.actor)}</div>${t.customer.name ? `<div>Pelanggan: ${E(t.customer.name)}</div>` : ''}<hr>${rows}<hr>${line('Subtotal', rp(t.grossSubtotal))}${t.totalDiscount > 0 ? line('Diskon', '−' + rp(t.totalDiscount)) : ''}${t.tips.map(x => line('Tips ' + E(x.employeeName), rp(x.amount))).join('')}${line('TOTAL', rp(t.grandTotal), true)}<hr>${line('Metode', E(t.paymentMethod))}${t.paymentMethod === 'Tunai' ? line('Diterima', rp(t.cashReceived)) + line('Kembalian', rp(t.change)) : ''}<hr><div class="r-center">${E(prof.receiptFooter || 'Terima kasih')}</div></div>`;
  }

  function printReceipt(t) {
    const node = document.createElement('div');
    node.id = 'receipt-print';
    node.innerHTML = receiptHtml(t);
    document.body.append(node);
    document.body.classList.add('printing-receipt');
    const done = () => { document.body.classList.remove('printing-receipt'); node.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }

  function blocked(message) {
    showDialog({ title: 'Transaksi tidak dapat dibatalkan', content: `<p>${E(message)}</p>`, confirmLabel: 'Tutup', onlyConfirm: true });
  }

  function requestVoid() {
    const role = getRole();
    const blockErr = posStore.voidBlockReason ? posStore.voidBlockReason(selected, role) : (!posStore.canVoid(selected, role) ? 'Transaksi tidak dapat dibatalkan.' : null);
    if (blockErr) { blocked(blockErr); return; }
    showReasonDialog({
      title: 'Batalkan transaksi?',
      content: '<p>Seluruh transaksi akan dibatalkan. Stok dan nilai persediaan dikembalikan; komisi dan tips tidak dihitung lagi.</p>',
      onConfirm: reason => {
        const r = posStore.voidSale(selected, reason, role);
        if (!r.ok) { blocked(r.error); return; }
        notice = 'Transaksi berhasil dibatalkan.';
        detail();
      }
    });
  }

  function toList() { notice = ''; view = 'list'; list(); window.scrollTo(0, 0); }
  const refreshRows = () => { const n = root.querySelector('#trx-rows'); if (n) n.innerHTML = listBody(); const h = root.querySelector('#trx-hero'); if (h) h.innerHTML = heroMarkup(); const c = root.querySelector('#trx-chips'); if (c) c.innerHTML = chipsMarkup(); const f = root.querySelector('.lk-filter-btn'); if (f) f.outerHTML = filterButton('trx-filter', activeCount()); };

  root.addEventListener('click', ev => {
    if (!isActive()) return;
    const b = ev.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'dismiss-toast') { notice = ''; b.closest('.toast')?.remove(); return; }
    if (!a.startsWith('trx-')) return;
    if (a === 'trx-reset') { resetFilters(); period = 'all'; statusFilter = 'all'; list(); return; }
    if (a === 'trx-filter') { openSheet(); return; }
    if (a === 'trx-chip-remove') { const k = b.dataset.k; if (k === 'period') period = 'month'; if (k === 'status') statusFilter = 'recorded'; if (k === 'method') methodFilter = 'all'; list(); return; }
    if (a === 'trx-detail') { selected = b.dataset.id; view = 'detail'; notice = ''; detail(); window.scrollTo(0, 0); return; }
    if (a === 'trx-back') { toList(); return; }
    if (a === 'trx-print') { const t = posStore.find(selected); if (t) printReceipt(t); return; }
    if (a === 'trx-void') requestVoid();
  });
  root.addEventListener('input', ev => {
    if (!isActive() || view !== 'list') return;
    if (ev.target.id === 'trx-search') { query = ev.target.value; refreshRows(); }
  });
  root.addEventListener('change', ev => {
    if (!isActive() || view !== 'list') return;
    const t = ev.target;
    if (t.id === 'trx-period') { period = t.value; list(); return; }
    if (t.id === 'trx-status') { statusFilter = t.value; refreshRows(); return; }
    if (t.id === 'trx-method') { methodFilter = t.value; refreshRows(); return; }
    if (t.name === 'trx-from' || t.name === 'trx-to') {
      if (t.name === 'trx-from') { from = t.value; const n = root.querySelector('[name="trx-to"]'); if (n) n.min = from; } else to = t.value;
      refreshRows();
    }
  });

  return { open() { view = 'list'; notice = ''; selected = null; resetFilters(); list(); }, render() { view === 'detail' ? detail() : list(); }, view: () => view };
}
