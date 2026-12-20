import { E, rp } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { B, iconButton } from '../components/actions.js';
import { F } from '../components/forms.js';
import { statusLabel, D, emptyState } from '../components/data-display.js';
import { notification, toast } from '../components/feedback.js';
import { showDialog, showReasonDialog } from '../components/overlays.js';
import { posStore } from '../services/pos-store.js';
import { stockEngine } from '../services/stock-engine.js';

export function createTransactionsPage(root, onView, isActive, getRole = () => 'owner') {
  let view = 'list', query = '', period = 'month', statusFilter = 'all', methodFilter = 'all', from = '', to = '', selected = null, notice = '';
  const todayISO = () => stockEngine.dateKey();
  const fmtDate = s => stockEngine.formatDate(s);
  const timeLabel = s => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(s));
  const option = (v, l, s) => `<option value="${E(v)}" ${v === s ? 'selected' : ''}>${E(l)}</option>`;
  const isVoid = t => t.status === 'voided';
  const statusMark = t => statusLabel(isVoid(t) ? 'Dibatalkan' : 'Tercatat', isVoid(t) ? 'error' : 'success', isVoid(t) ? '' : 'check');
  const kindLabel = k => (k === 'product' ? 'Produk' : 'Layanan');
  const shell = html => { root.innerHTML = `${notice ? toast(notice) : ''}${html}`; onView(view); };

  function resetFilters() { query = ''; period = 'month'; statusFilter = 'all'; methodFilter = 'all'; from = todayISO().slice(0, 7) + '-01'; to = todayISO(); }

  function filtered() {
    const q = query.trim().toLowerCase(), today = todayISO();
    return posStore.list().filter(t =>
      (statusFilter === 'all' || (statusFilter === 'void' ? isVoid(t) : !isVoid(t))) &&
      (methodFilter === 'all' || t.paymentMethod === methodFilter) &&
      (period === 'all' || (period === 'today' && t.date === today) || (period === 'month' && t.date.slice(0, 7) === today.slice(0, 7)) ||
        (period === 'custom' && from && to && from <= to && t.date >= from && t.date <= to)) &&
      (!q || `${t.id} ${t.customer.name} ${t.items.map(i => i.name).join(' ')}`.toLowerCase().includes(q)));
  }

  const rangeInvalid = () => period === 'custom' && (!from || !to || from > to);

  function summaryMarkup(rows) {
    const ok = rows.filter(t => !isVoid(t));
    const by = m => ok.filter(t => t.paymentMethod === m).reduce((s, t) => s + t.grandTotal, 0);
    const card = (l, v, sub = '') => `<div class="trx-card"><span class="muted">${E(l)}</span><strong>${v}</strong>${sub ? `<span class="muted">${sub}</span>` : ''}</div>`;
    return `<div class="trx-summary">${card('Total penjualan', rp(ok.reduce((s, t) => s + t.grandTotal, 0)), `${ok.length} transaksi`)}${card('Tunai', rp(by('Tunai')))}${card('QRIS', rp(by('QRIS')))}${card('Transfer', rp(by('Transfer')))}</div>`;
  }

  const action = t => iconButton('trx-detail', 'eye', 'Detail ' + t.id, `data-id="${t.id}"`);

  function listBody() {
    if (rangeInvalid()) return `<div class="stock-list-error">${notification('error', 'Pilih tanggal awal dan akhir yang valid.', 'Rentang tanggal tidak valid')}</div>`;
    const rows = filtered();
    if (!rows.length) return emptyState('Tidak ada transaksi.', B('trx-reset', 'Reset filter')) + '<div class="foot">0 transaksi</div>';
    return `${summaryMarkup(rows)}<div class="desktop-data tablewrap"><table class="stock-table"><thead><tr><th>Transaksi</th><th>Pelanggan</th><th>Total bayar</th><th>Metode</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${rows.map(t => `<tr><td><button class="namebutton" type="button" data-a="trx-detail" data-id="${t.id}">${t.id}</button><div class="muted">${E(timeLabel(t.postedAt))}</div></td><td>${t.customer.name ? E(t.customer.name) : '-'}</td><td><strong>${rp(t.grandTotal)}</strong></td><td>${E(t.paymentMethod)}</td><td>${statusMark(t)}</td><td>${action(t)}</td></tr>`).join('')}</tbody></table></div><div class="mobile-data">${rows.map(t => `<div class="compact-item"><div class="grow"><div class="itemname">${t.id}</div><div class="muted">${E(timeLabel(t.postedAt))}${t.customer.name ? ' · ' + E(t.customer.name) : ''}</div><div class="compact-meta"><strong>${rp(t.grandTotal)}</strong><span class="muted">${E(t.paymentMethod)}</span>${statusMark(t)}</div></div>${action(t)}</div>`).join('')}</div><div class="foot">${rows.length} transaksi</div>`;
  }

  function list() {
    shell(`<h1 class="route-title">Transaksi</h1><section class="panel"><div class="toolbar stock-toolbar"><div class="search">${I('search', 18)}<input id="trx-search" type="search" value="${E(query)}" placeholder="Cari nomor, pelanggan, atau item..." aria-label="Cari transaksi"></div><div class="filter stock-period"><select id="trx-period" aria-label="Filter tanggal">${[['month', 'Bulan ini'], ['today', 'Hari ini'], ['all', 'Semua tanggal'], ['custom', 'Rentang tanggal']].map(([v, l]) => option(v, l, period)).join('')}</select></div><div class="filter stock-status"><select id="trx-status" aria-label="Filter status">${[['all', 'Semua status'], ['recorded', 'Tercatat'], ['void', 'Dibatalkan']].map(([v, l]) => option(v, l, statusFilter)).join('')}</select></div><div class="filter stock-status"><select id="trx-method" aria-label="Filter metode bayar">${[['all', 'Semua metode'], ['Tunai', 'Tunai'], ['QRIS', 'QRIS'], ['Transfer', 'Transfer']].map(([v, l]) => option(v, l, methodFilter)).join('')}</select></div></div>${period === 'custom' ? `<div class="two stock-date-range">${F('Dari', 'trx-from', from, 'date', `max="${todayISO()}"`)}${F('Sampai', 'trx-to', to, 'date', `min="${E(from)}" max="${todayISO()}"`)}</div>` : ''}<div id="trx-rows">${listBody()}</div></section>`);
  }

  const back = () => `<button type="button" class="back" data-a="trx-back" aria-label="Kembali">${I('back')}</button>`;

  function itemsMarkup(t) {
    const line = i => {
      const disc = (i.itemDiscount || 0) + (i.allocatedTrxDiscount || 0);
      return { name: i.name, meta: `${kindLabel(i.kind)}${i.employeeName ? ' · ' + E(i.employeeName) : ''}`, qty: i.qty, price: i.price, master: i.masterPrice !== i.price ? ` <span class="muted">(master ${rp(i.masterPrice)})</span>` : '', disc, net: i.net };
    };
    const ls = t.items.map(line);
    return `<div class="desktop-data tablewrap"><table class="stock-detail-table"><thead><tr><th>Item</th><th>Jumlah</th><th>Harga</th><th>Diskon</th><th>Subtotal</th></tr></thead><tbody>${ls.map(l => `<tr><td><div class="itemname">${E(l.name)}</div><div class="muted">${l.meta}</div></td><td>${l.qty}</td><td>${rp(l.price)}${l.master}</td><td>${l.disc ? '−' + rp(l.disc) : '-'}</td><td><strong>${rp(l.net)}</strong></td></tr>`).join('')}</tbody></table></div><div class="mobile-data">${ls.map(l => `<div class="compact-item stock-detail-item"><div class="grow"><div class="itemname">${E(l.name)}</div><div class="muted">${l.meta}</div><div class="muted">${l.qty} × ${rp(l.price)}${l.master}${l.disc ? ' · diskon −' + rp(l.disc) : ''}</div></div><div class="stock-detail-amount"><strong>${rp(l.net)}</strong></div></div>`).join('')}</div>`;
  }

  const sumRow = (l, v, cls = '') => `<div class="trx-sum-row ${cls}"><span>${l}</span><strong>${v}</strong></div>`;

  function totalsMarkup(t) {
    const modeLabel = t.discountMode === 'trx' ? 'Diskon transaksi' : t.discountMode === 'item' ? 'Diskon item' : 'Diskon';
    return `<div class="trx-totals">${sumRow('Subtotal', rp(t.grossSubtotal))}${t.totalDiscount > 0 ? sumRow(modeLabel, '−' + rp(t.totalDiscount)) : ''}${t.tips.map(x => sumRow('Tips · ' + E(x.employeeName), rp(x.amount))).join('')}${sumRow('Total bayar', rp(t.grandTotal), 'grand')}</div>`;
  }

  function paymentMarkup(t) {
    const cash = t.paymentMethod === 'Tunai';
    const proof = t.proof ? `<div class="trx-proof"><div class="muted">Bukti pembayaran</div><img src="${E(t.proof.dataUrl)}" alt="Bukti pembayaran ${E(t.id)}"></div>` : '';
    return `<div class="detailgrid">${D('Metode bayar', E(t.paymentMethod))}${cash ? D('Uang diterima', rp(t.cashReceived)) + D('Kembalian', rp(t.change)) : ''}</div>${proof}`;
  }

  function detail() {
    const t = posStore.find(selected);
    if (!t) { toList(); return; }
    const owner = getRole() === 'owner';
    shell(`<div class="formtop">${back()}<h1>Detail Transaksi</h1></div><section class="formpanel stock-detail"><div class="detailhead stock-detail-head"><div><h2>${t.id}</h2><div class="muted">${E(timeLabel(t.postedAt))}</div></div>${statusMark(t)}</div><div class="detailgrid stock-meta">${D('Dicatat oleh', E(t.actor))}${t.customer.name || t.customer.phone ? D('Pelanggan', E([t.customer.name, t.customer.phone].filter(Boolean).join(' · '))) : ''}</div><div class="section stock-detail-lines"><h3>Daftar item</h3>${itemsMarkup(t)}</div><div class="section">${totalsMarkup(t)}</div><div class="section"><h3>Pembayaran</h3>${paymentMarkup(t)}</div>${t.note ? `<div class="section">${D('Catatan', E(t.note))}</div>` : ''}${isVoid(t) ? `<div class="section">${notification('error', 'Alasan: ' + t.voidReason, 'Transaksi dibatalkan')}<div class="muted stock-void-meta">${E(t.voidedBy)} · ${E(timeLabel(t.voidedAt))}</div></div>` : ''}<div class="section trx-actions">${B('trx-print', I('receipt', 16) + ' Cetak / Simpan PDF')}${owner && !isVoid(t) ? B('trx-void', 'Batalkan Transaksi', 'danger-outline') : ''}</div></section>`);
  }

  function receiptHtml(t) {
    const rows = t.items.map(i => `<div class="r-item"><div>${E(i.name)}${i.employeeName ? ` <small>(${E(i.employeeName)})</small>` : ''}</div><div class="r-line"><span>${i.qty} × ${rp(i.price)}</span><span>${rp(i.gross)}</span></div>${(i.itemDiscount + i.allocatedTrxDiscount) > 0 ? `<div class="r-line"><span>Diskon</span><span>−${rp(i.itemDiscount + i.allocatedTrxDiscount)}</span></div>` : ''}</div>`).join('');
    const line = (l, v, b = false) => `<div class="r-line${b ? ' r-bold' : ''}"><span>${l}</span><span>${v}</span></div>`;
    return `<div class="receipt"><div class="r-center"><strong>SalonPOS</strong><div>Studio Barbershop</div></div>${isVoid(t) ? '<div class="r-void">DIBATALKAN</div>' : ''}<hr><div>${t.id}</div><div>${E(timeLabel(t.postedAt))}</div><div>Kasir: ${E(t.actor)}</div>${t.customer.name ? `<div>Pelanggan: ${E(t.customer.name)}</div>` : ''}<hr>${rows}<hr>${line('Subtotal', rp(t.grossSubtotal))}${t.totalDiscount > 0 ? line('Diskon', '−' + rp(t.totalDiscount)) : ''}${t.tips.map(x => line('Tips ' + E(x.employeeName), rp(x.amount))).join('')}${line('TOTAL', rp(t.grandTotal), true)}<hr>${line('Metode', E(t.paymentMethod))}${t.paymentMethod === 'Tunai' ? line('Diterima', rp(t.cashReceived)) + line('Kembalian', rp(t.change)) : ''}<hr><div class="r-center">Terima kasih</div></div>`;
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
    if (!posStore.canVoid(selected, role)) { blocked('Transaksi tidak dapat dibatalkan karena sudah terdapat pergerakan stok berikutnya pada produk dalam transaksi ini.'); return; }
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
  const refreshRows = () => { const n = root.querySelector('#trx-rows'); if (n) n.innerHTML = listBody(); };

  root.addEventListener('click', ev => {
    if (!isActive()) return;
    const b = ev.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'dismiss-toast') { notice = ''; b.closest('.toast')?.remove(); return; }
    if (!a.startsWith('trx-')) return;
    if (a === 'trx-reset') { resetFilters(); period = 'all'; list(); return; }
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
