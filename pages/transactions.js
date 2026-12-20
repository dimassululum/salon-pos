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
  let view = 'list', query = '', period = 'month', statusFilter = 'recorded', methodFilter = 'all', from = '', to = '', selected = null, notice = '';
  const todayISO = () => stockEngine.dateKey();
  const fmtDate = s => stockEngine.formatDate(s);
  const timeLabel = s => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(s));
  const option = (v, l, s) => `<option value="${E(v)}" ${v === s ? 'selected' : ''}>${E(l)}</option>`;
  const isVoid = t => t.status === 'voided';
  const statusMark = t => statusLabel(isVoid(t) ? 'Dibatalkan' : 'Tercatat', isVoid(t) ? 'error' : 'success', isVoid(t) ? '' : 'check');
  const kindLabel = k => (k === 'product' ? 'Produk' : 'Layanan');
  const shell = html => { root.innerHTML = `${notice ? toast(notice) : ''}${html}`; onView(view); };

  function resetFilters() { query = ''; period = 'month'; statusFilter = 'recorded'; methodFilter = 'all'; from = todayISO().slice(0, 7) + '-01'; to = todayISO(); }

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

  const PERIODS = [['month', 'Bulan ini'], ['today', 'Hari ini'], ['all', 'Semua tanggal'], ['custom', 'Rentang tanggal']];
  const STATUSES = [['recorded', 'Tercatat'], ['all', 'Semua status'], ['void', 'Dibatalkan']];
  const METHODS = [['all', 'Semua metode'], ['Tunai', 'Tunai'], ['QRIS', 'QRIS'], ['Transfer', 'Transfer']];
  const label = (arr, v) => arr.find(x => x[0] === v)?.[1] || '';
  const shortTime = s => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(s));
  const activeCount = () => (period !== 'month' ? 1 : 0) + (statusFilter !== 'recorded' ? 1 : 0) + (methodFilter !== 'all' ? 1 : 0);

  function heroMarkup() {
    if (rangeInvalid()) return '';
    const rows = filtered();
    if (statusFilter === 'void') {
      return `<section class="trx-hero void"><span class="trx-hero-label">Transaksi dibatalkan</span><strong class="trx-hero-total">${rows.length}</strong><span class="trx-hero-sub">transaksi · ${E(label(PERIODS, period).toLowerCase())}</span></section>`;
    }
    const ok = rows.filter(t => !isVoid(t));
    const total = ok.reduce((s, t) => s + t.grandTotal, 0);
    const by = m => ok.filter(t => t.paymentMethod === m).reduce((s, t) => s + t.grandTotal, 0);
    const mini = m => `<div class="trx-mini"><span>${m}</span><strong>${rp(by(m))}</strong><i style="width:${total ? Math.round(by(m) / total * 100) : 0}%"></i></div>`;
    return `<section class="trx-hero"><span class="trx-hero-label">Total penjualan · ${E(label(PERIODS, period).toLowerCase())}</span><strong class="trx-hero-total">${rp(total)}</strong><span class="trx-hero-sub">${ok.length} transaksi</span><div class="trx-minis">${['Tunai', 'QRIS', 'Transfer'].map(mini).join('')}</div></section>`;
  }

  const action = t => iconButton('trx-detail', 'eye', 'Detail ' + t.id, `data-id="${t.id}"`);

  function listBody() {
    if (rangeInvalid()) return `<div class="stock-list-error">${notification('error', 'Pilih tanggal awal dan akhir yang valid.', 'Rentang tanggal tidak valid')}</div>`;
    const rows = filtered();
    if (!rows.length) return emptyState('Tidak ada transaksi.', B('trx-reset', 'Reset filter')) + '<div class="foot">0 transaksi</div>';
    return `<div class="desktop-data tablewrap"><table class="stock-table"><thead><tr><th>Transaksi</th><th>Pelanggan</th><th>Total bayar</th><th>Metode</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${rows.map(t => `<tr><td><button class="namebutton" type="button" data-a="trx-detail" data-id="${t.id}">${t.id}</button><div class="muted">${E(timeLabel(t.postedAt))}</div></td><td>${t.customer.name ? E(t.customer.name) : '-'}</td><td><strong>${rp(t.grandTotal)}</strong></td><td>${E(t.paymentMethod)}</td><td>${statusMark(t)}</td><td>${action(t)}</td></tr>`).join('')}</tbody></table></div><div class="mobile-data trx-cards">${rows.map(t => `<button type="button" class="trx-item ${isVoid(t) ? 'is-void' : ''}" data-a="trx-detail" data-id="${t.id}"><span class="trx-item-top"><strong>${t.id}</strong><strong class="trx-amt">${rp(t.grandTotal)}</strong></span><span class="trx-item-sub"><span>${E([shortTime(t.postedAt), t.paymentMethod, t.customer.name].filter(Boolean).join(' · '))}</span>${isVoid(t) ? statusMark(t) : ''}</span></button>`).join('')}</div><div class="foot">${rows.length} transaksi</div>`;
  }

  const selectField = (id, aria, opts, cur) => `<div class="filter stock-status"><select id="${id}" aria-label="${aria}">${opts.map(([v, l]) => option(v, l, cur)).join('')}</select></div>`;
  const dateRange = () => period === 'custom' ? `<div class="two stock-date-range">${F('Dari', 'trx-from', from, 'date', `max="${todayISO()}"`)}${F('Sampai', 'trx-to', to, 'date', `min="${E(from)}" max="${todayISO()}"`)}</div>` : '';

  function chipsMarkup() {
    const chips = [];
    if (period !== 'month') chips.push(['period', label(PERIODS, period)]);
    if (statusFilter !== 'recorded') chips.push(['status', label(STATUSES, statusFilter)]);
    if (methodFilter !== 'all') chips.push(['method', methodFilter]);
    return chips.length ? `<div class="trx-chips">${chips.map(([k, l]) => `<button type="button" class="trx-chip" data-a="trx-chip-remove" data-k="${k}" aria-label="Hapus filter ${E(l)}">${E(l)} ${I('close', 12)}</button>`).join('')}</div>` : '';
  }

  function list() {
    const n = activeCount();
    shell(`<h1 class="route-title">Transaksi</h1><div id="trx-hero">${heroMarkup()}</div><section class="panel"><div class="toolbar trx-toolbar"><div class="search">${I('search', 18)}<input id="trx-search" type="search" value="${E(query)}" placeholder="Cari transaksi..." aria-label="Cari transaksi"></div><button type="button" class="btn trx-filter-btn" data-a="trx-filter">${I('menu', 16)} Filter${n ? ` <span class="trx-badge">${n}</span>` : ''}</button><div class="trx-inline-filters">${selectField('trx-period', 'Filter tanggal', PERIODS, period)}${selectField('trx-status', 'Filter status', STATUSES, statusFilter)}${selectField('trx-method', 'Filter metode bayar', METHODS, methodFilter)}</div></div><div class="trx-inline-filters">${dateRange()}</div><div id="trx-chips" class="trx-chips-wrap">${chipsMarkup()}</div><div id="trx-rows">${listBody()}</div></section>`);
  }

  function openSheet() {
    const draft = { period, statusFilter, methodFilter, from, to };
    const dialog = document.createElement('dialog');
    dialog.className = 'trx-sheet';
    dialog.setAttribute('aria-label', 'Filter transaksi');
    const group = (title, key, opts) => `<div class="trx-group"><h3>${title}</h3><div class="trx-opts">${opts.map(([v, l]) => `<button type="button" class="trx-opt ${draft[key] === v ? 'on' : ''}" data-k="${key}" data-v="${E(v)}" aria-pressed="${draft[key] === v}">${E(l)}</button>`).join('')}</div></div>`;
    const render = () => {
      dialog.innerHTML = `<div class="trx-sheet-head"><h2>Filter</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="trx-sheet-body">${group('Tanggal', 'period', PERIODS)}${draft.period === 'custom' ? `<div class="two">${F('Dari', 'sheet-from', draft.from, 'date', `max="${todayISO()}"`)}${F('Sampai', 'sheet-to', draft.to, 'date', `min="${E(draft.from)}" max="${todayISO()}"`)}</div>` : ''}${group('Status', 'statusFilter', STATUSES)}${group('Metode bayar', 'methodFilter', METHODS)}</div><div class="formfoot"><button type="button" class="btn" data-x="reset">Reset</button><button type="button" class="btn primary" data-x="apply">Terapkan</button></div>`;
    };
    render();
    dialog.addEventListener('click', ev => {
      const opt = ev.target.closest('[data-k]');
      if (opt) { draft[opt.dataset.k] = opt.dataset.v; render(); return; }
      const x = ev.target.closest('[data-x]')?.dataset.x;
      if (x === 'close') dialog.close();
      if (x === 'reset') { Object.assign(draft, { period: 'month', statusFilter: 'recorded', methodFilter: 'all' }); render(); }
      if (x === 'apply') {
        if (draft.period === 'custom' && (!draft.from || !draft.to || draft.from > draft.to)) return;
        ({ period, statusFilter, methodFilter, from, to } = draft);
        dialog.close(); list();
      }
    });
    dialog.addEventListener('change', ev => { if (ev.target.name === 'sheet-from') draft.from = ev.target.value; if (ev.target.name === 'sheet-to') draft.to = ev.target.value; });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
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

  const kv = (l, v) => `<div class="trx-kv"><span>${l}</span><strong>${v}</strong></div>`;

  function paymentMarkup(t) {
    const cash = t.paymentMethod === 'Tunai';
    const proof = t.proof ? `<div class="trx-proof"><div class="muted">Bukti pembayaran</div><img src="${E(t.proof.dataUrl)}" alt="Bukti pembayaran ${E(t.id)}"></div>` : '';
    return `${kv('Metode bayar', E(t.paymentMethod))}${cash ? kv('Uang diterima', rp(t.cashReceived)) + kv('Kembalian', rp(t.change)) : ''}${proof}`;
  }

  function detail() {
    const t = posStore.find(selected);
    if (!t) { toList(); return; }
    const owner = getRole() === 'owner';
    const who = [t.actor, t.customer.name, t.customer.phone].filter(Boolean).map(E).join(' · ');
    shell(`<div class="formtop">${back()}<h1>Detail Transaksi</h1></div><section class="trx-dhero ${isVoid(t) ? 'void' : ''}"><div class="trx-dhero-top"><span>${t.id}</span>${statusMark(t)}</div><strong class="trx-dhero-total">${rp(t.grandTotal)}</strong><span class="trx-dhero-sub">${E(timeLabel(t.postedAt))} · ${who}</span></section><section class="formpanel stock-detail trx-detail">${isVoid(t) ? `<div class="section">${notification('error', 'Alasan: ' + t.voidReason, 'Transaksi dibatalkan')}<div class="muted stock-void-meta">${E(t.voidedBy)} · ${E(timeLabel(t.voidedAt))}</div></div>` : ''}<div class="section stock-detail-lines"><h3>Daftar item</h3>${itemsMarkup(t)}</div><div class="section">${totalsMarkup(t)}</div><div class="section"><h3>Pembayaran</h3>${paymentMarkup(t)}</div>${t.note ? `<div class="section">${D('Catatan', E(t.note))}</div>` : ''}</section><div class="trx-bar">${B('trx-print', I('receipt', 16) + ' Cetak / Simpan PDF', 'primary')}${owner && !isVoid(t) ? B('trx-void', 'Batalkan Transaksi', 'trx-void-btn') : ''}</div>`);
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
  const refreshRows = () => { const n = root.querySelector('#trx-rows'); if (n) n.innerHTML = listBody(); const h = root.querySelector('#trx-hero'); if (h) h.innerHTML = heroMarkup(); const c = root.querySelector('#trx-chips'); if (c) c.innerHTML = chipsMarkup(); const f = root.querySelector('.trx-filter-btn'); if (f) f.innerHTML = `${I('menu', 16)} Filter${activeCount() ? ` <span class="trx-badge">${activeCount()}</span>` : ''}`; };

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
