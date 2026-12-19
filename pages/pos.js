import { catalogStore } from '../services/catalog-store.js';
import { employeeStore } from '../services/employee-store.js';
import { posStore } from '../services/pos-store.js';
import { E, rp } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { toast } from '../components/feedback.js';

export function createPosPage(root, onViewChange, isActive) {
  let view = 'list'; // 'list' | 'payment' | 'success'
  let tab = 'service';
  let category = 'Semua';
  let query = '';
  let cart = [];
  let discMode = 'none'; // 'none' | 'item' | 'trx'
  let trxDisc = { type: 'percent', value: 0 };
  let showCustomer = false;
  let customer = { name: '', phone: '' };
  let tips = [];
  let payMethod = 'Tunai';
  let cashReceived = 0;
  let proofDataUrl = '';
  let proofName = '';
  let lastSale = null;
  let lineSeq = 1;
  let toastTimer = null;

  const notify = msg => {
    const old = root.querySelector('.toast-host');
    if (old) old.remove();
    const host = document.createElement('div');
    host.className = 'toast-host';
    host.innerHTML = toast(msg);
    root.append(host);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => host.remove(), 2200);
  };

  const activeEmployees = () => employeeStore.activeForCheckout();
  const empName = id => activeEmployees().find(e => String(e.id) === String(id))?.name || '';
  const activeItems = kind => catalogStore.list(kind).filter(x => x.active);
  const qtyInCart = (kind, itemId) => cart.filter(l => l.kind === kind && l.itemId === itemId).reduce((s, l) => s + l.qty, 0);

  function syncDiscMode() {
    if (cart.some(l => (Number(l.discValue) || 0) > 0)) discMode = 'item';
    else if ((Number(trxDisc.value) || 0) > 0) discMode = 'trx';
    else discMode = 'none';
  }

  function totals() {
    return posStore.calculate({ cart, discountMode: discMode, trxDiscount: trxDisc, tips });
  }

  function openConfirmDialog(title, text, confirmLabel, onYes, onCancel) {
    const d = document.createElement('dialog');
    d.className = 'dialog';
    d.innerHTML = `<h2>${E(title)}</h2><div class="dialog-content"><p>${E(text)}</p></div><form method="dialog" class="formfoot"><button class="btn" value="cancel">Batal</button><button class="btn primary" value="confirm">${E(confirmLabel)}</button></form>`;
    document.body.append(d);
    d.addEventListener('close', () => { const ok = d.returnValue === 'confirm'; d.remove(); if (ok) onYes(); else onCancel?.(); }, { once: true });
    d.showModal();
  }

  function openEditLineDialog(lineId, reopenCart = false) {
    const line = cart.find(l => l.lineId === lineId);
    if (!line) return;
    const emps = activeEmployees();
    const isService = line.kind === 'service';
    const master = catalogStore.find(line.kind, line.itemId);
    const canEditPrice = isService && Boolean(master?.editablePrice);
    let draftDiscType = line.discType || 'percent';

    const d = document.createElement('dialog');
    d.className = 'dialog pos-edit-dialog';
    d.innerHTML = `
      <div class="selection-head"><h2>${E(line.name)}</h2><button type="button" class="icon-action ghost" data-close aria-label="Tutup">${I('close', 18)}</button></div>
      <div class="dialog-content" style="display:flex;flex-direction:column;gap:12px">
        <div class="field">
          <label for="pos-edit-emp">${isService ? 'Pegawai (wajib)' : 'Pegawai (opsional)'}</label>
          <select id="pos-edit-emp">
            <option value="">${isService ? '— Pilih pegawai —' : '— Tanpa pegawai —'}</option>
            ${emps.map(e => `<option value="${E(e.id)}" ${String(line.employeeId) === String(e.id) ? 'selected' : ''}>${E(e.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="pos-edit-price">Harga satuan (Rp)</label>
          <input id="pos-edit-price" type="number" min="0" value="${line.price}" ${canEditPrice ? '' : 'disabled'} />
          ${canEditPrice ? '' : '<div class="pos-readonly-hint">Harga mengikuti master</div>'}
        </div>
        <div class="field">
          <label for="pos-edit-disc">Diskon item</label>
          <div class="pos-disc-group">
            <div class="pos-seg">
              <button type="button" data-dt="percent" class="${draftDiscType === 'percent' ? 'active' : ''}">%</button>
              <button type="button" data-dt="fixed" class="${draftDiscType === 'fixed' ? 'active' : ''}">Rp</button>
            </div>
            <input id="pos-edit-disc" type="number" min="0" placeholder="0" value="${line.discValue || ''}" />
          </div>
        </div>
      </div>
      <div class="formfoot">
        <button type="button" class="btn danger" data-act="del">Hapus</button>
        <button type="button" class="btn primary" data-act="save">Simpan</button>
      </div>
    `;
    document.body.append(d);

    d.querySelector('[data-close]').addEventListener('click', () => { d.close(); if (reopenCart) openCartDialog(); });

    d.querySelectorAll('[data-dt]').forEach(btn => btn.addEventListener('click', () => {
      draftDiscType = btn.dataset.dt;
      d.querySelectorAll('[data-dt]').forEach(b => b.classList.toggle('active', b === btn));
    }));

    d.querySelector('[data-act="del"]').addEventListener('click', () => {
      cart = cart.filter(l => l.lineId !== lineId);
      syncDiscMode();
      d.close();
      render();
      if (reopenCart) openCartDialog();
    });

    d.querySelector('[data-act="save"]').addEventListener('click', () => {
      const empId = d.querySelector('#pos-edit-emp').value;
      const nextPrice = canEditPrice ? Math.max(0, Math.round(Number(d.querySelector('#pos-edit-price').value) || 0)) : line.price;
      const rawDisc = Math.max(0, Number(d.querySelector('#pos-edit-disc').value) || 0);
      const nextDisc = draftDiscType === 'percent' ? Math.min(100, rawDisc) : Math.round(rawDisc);

      const apply = () => {
        line.employeeId = empId ? Number(empId) : '';
        line.price = nextPrice;
        line.discType = draftDiscType;
        line.discValue = nextDisc;
        syncDiscMode();
        render();
        if (reopenCart) openCartDialog();
      };

      d.close();
      if (nextDisc > 0 && discMode === 'trx') {
        openConfirmDialog('Ganti mode diskon?', 'Diskon transaksi akan dihapus jika memakai diskon per item.', 'Ganti', () => {
          trxDisc = { type: 'percent', value: 0 };
          apply();
        }, () => { if (reopenCart) openCartDialog(); });
      } else {
        apply();
      }
    });

    d.addEventListener('close', () => d.remove(), { once: true });
    d.showModal();
  }

  function openTrxDiscDialog(reopenCart = false) {
    let draftType = trxDisc.type || 'percent';
    const d = document.createElement('dialog');
    d.className = 'dialog';
    d.innerHTML = `
      <h2>Diskon Transaksi</h2>
      <div class="dialog-content">
        <div class="pos-disc-group">
          <div class="pos-seg">
            <button type="button" data-dt="percent" class="${draftType === 'percent' ? 'active' : ''}">%</button>
            <button type="button" data-dt="fixed" class="${draftType === 'fixed' ? 'active' : ''}">Rp</button>
          </div>
          <input id="pos-trx-disc" type="number" min="0" placeholder="0" value="${trxDisc.value || ''}" />
        </div>
      </div>
      <div class="formfoot">
        <button type="button" class="btn" data-act="clear">Hapus</button>
        <button type="button" class="btn primary" data-act="apply">Terapkan</button>
      </div>
    `;
    document.body.append(d);

    d.querySelectorAll('[data-dt]').forEach(btn => btn.addEventListener('click', () => {
      draftType = btn.dataset.dt;
      d.querySelectorAll('[data-dt]').forEach(b => b.classList.toggle('active', b === btn));
    }));

    d.querySelector('[data-act="clear"]').addEventListener('click', () => {
      trxDisc = { type: 'percent', value: 0 };
      syncDiscMode();
      d.close();
      render();
      if (reopenCart) openCartDialog();
    });

    d.querySelector('[data-act="apply"]').addEventListener('click', () => {
      const raw = Math.max(0, Number(d.querySelector('#pos-trx-disc').value) || 0);
      const val = draftType === 'percent' ? Math.min(100, raw) : Math.round(raw);
      const apply = () => {
        trxDisc = { type: draftType, value: val };
        syncDiscMode();
        render();
        if (reopenCart) openCartDialog();
      };
      d.close();
      if (val > 0 && discMode === 'item') {
        openConfirmDialog('Ganti mode diskon?', 'Semua diskon per item akan dihapus jika memakai diskon transaksi.', 'Ganti', () => {
          cart.forEach(l => { l.discValue = 0; });
          apply();
        });
      } else {
        apply();
      }
    });

    d.addEventListener('close', () => d.remove(), { once: true });
    d.showModal();
  }

  function cartLinesHtml(t) {
    if (!cart.length) return '<div class="pos-cart-empty">Belum ada item</div>';
    return t.lines.map(l => {
      const missing = l.kind === 'service' && !l.employeeId;
      const sub = missing ? 'Pilih pegawai' : (l.employeeId ? empName(l.employeeId) : (l.kind === 'product' ? 'Tanpa pegawai' : ''));
      const dAmt = l.itemDiscount || 0;
      const discPill = dAmt > 0 ? `<span class="pos-disc-pill">−${l.discType === 'percent' ? l.discValue + '%' : rp(dAmt)}</span>` : '';
      return `
        <div class="pos-line" data-edit-line="${l.lineId}">
          <div class="pos-line-left">
            <div class="pos-line-name">${E(l.name)}</div>
            <div class="pos-line-sub ${missing ? 'missing' : ''}"><span>${E(sub)}</span>${discPill}</div>
          </div>
          <div class="pos-line-right">
            ${l.kind === 'product' ? `
              <div class="pos-qty">
                <button type="button" data-qty-line="${l.lineId}" data-delta="-1" aria-label="Kurangi">−</button>
                <span>${l.qty}</span>
                <button type="button" data-qty-line="${l.lineId}" data-delta="1" aria-label="Tambah">+</button>
              </div>
            ` : ''}
            <div class="pos-line-price">${rp(l.net)}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  function cartFootHtml(t) {
    const canPay = cart.length > 0 && !t.missingEmployee;
    const discLabel = discMode === 'trx'
      ? `Ubah (${trxDisc.type === 'percent' ? trxDisc.value + '%' : rp(trxDisc.value)})`
      : '+ Diskon transaksi';
    return `
      <div class="pos-sum-row"><span>Subtotal</span><span>${rp(t.grossSubtotal)}</span></div>
      ${t.totalDiscount > 0 ? `<div class="pos-sum-row"><span>Diskon</span><span class="disc-val">−${rp(t.totalDiscount)}</span></div>` : ''}
      <div class="pos-sum-row" style="justify-content:flex-end"><button type="button" class="pos-link" data-act="trx-disc">${discLabel}</button></div>
      <div class="pos-sum-row total"><span>Total</span><span>${rp(t.salesTotal)}</span></div>
      <button type="button" class="btn primary" data-act="go-pay" ${canPay ? '' : 'disabled'}>Bayar</button>
    `;
  }

  function openCartDialog() {
    const t = totals();
    const d = document.createElement('dialog');
    d.className = 'dialog sheet pos-sheet';
    d.innerHTML = `
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="selection-head"><h2>Keranjang</h2><button type="button" class="icon-action ghost" data-close aria-label="Tutup">${I('close', 18)}</button></div>
      <div class="pos-cart-list" style="max-height:50vh">${cartLinesHtml(t)}</div>
      <div class="pos-cart-foot">${cartFootHtml(t)}</div>
    `;
    document.body.append(d);

    d.querySelector('[data-close]').addEventListener('click', () => d.close());
    d.addEventListener('click', e => {
      const qtyBtn = e.target.closest('[data-qty-line]');
      if (qtyBtn) {
        e.stopPropagation();
        adjustQty(Number(qtyBtn.dataset.qtyLine), Number(qtyBtn.dataset.delta));
        d.close();
        openCartDialog();
        return;
      }
      const lineEl = e.target.closest('[data-edit-line]');
      if (lineEl) {
        d.close();
        openEditLineDialog(Number(lineEl.dataset.editLine), true);
        return;
      }
      if (e.target.closest('[data-act="trx-disc"]')) { d.close(); openTrxDiscDialog(true); return; }
      if (e.target.closest('[data-act="go-pay"]')) {
        d.close();
        view = 'payment';
        onViewChange?.(view);
        render();
      }
    });
    d.addEventListener('close', () => d.remove(), { once: true });
    d.showModal();
  }

  function addItem(kind, itemId) {
    const item = catalogStore.find(kind, itemId);
    if (!item || !item.active) return;
    if (kind === 'product') {
      if (item.stock <= 0) return;
      const existing = cart.find(l => l.kind === 'product' && l.itemId === itemId);
      if (existing) {
        if (qtyInCart('product', itemId) >= item.stock) { notify(`Stok sisa ${item.stock} unit`); return; }
        existing.qty += 1;
      } else {
        cart.push({
          lineId: lineSeq++, itemId: item.id, kind: 'product', name: item.name,
          masterPrice: item.price, price: item.price, qty: 1, employeeId: '',
          discType: 'percent', discValue: 0,
          commissionRule: posStore.resolveCommissionRule('product', item)
        });
      }
    } else {
      cart.push({
        lineId: lineSeq++, itemId: item.id, kind: 'service', name: item.name,
        masterPrice: item.price, price: item.price, qty: 1, employeeId: '',
        discType: 'percent', discValue: 0,
        commissionRule: posStore.resolveCommissionRule('service', item)
      });
    }
    render();
  }

  function adjustQty(lineId, delta) {
    const line = cart.find(l => l.lineId === lineId);
    if (!line) return;
    const next = line.qty + delta;
    if (next < 1) {
      cart = cart.filter(l => l.lineId !== lineId);
      syncDiscMode();
    } else {
      const p = catalogStore.find('product', line.itemId);
      if (line.kind === 'product' && next > p.stock) { notify(`Stok sisa ${p.stock} unit`); return; }
      line.qty = next;
    }
    render();
  }

  function renderList() {
    const items = activeItems(tab);
    const cats = ['Semua', ...new Set(items.map(i => i.cat).filter(Boolean))];
    if (!cats.includes(category)) category = 'Semua';
    const filtered = items.filter(i =>
      (category === 'Semua' || i.cat === category) &&
      (!query || i.name.toLowerCase().includes(query))
    );
    const t = totals();
    const count = cart.reduce((s, l) => s + l.qty, 0);

    root.innerHTML = `
      <h1 class="route-title">Kasir</h1>
      <div class="pos-shell">
        <section class="pos-catalog">
          <div class="search">${I('search', 18)}<input id="pos-search" type="search" placeholder="Cari layanan atau produk" value="${E(query)}" aria-label="Cari layanan atau produk" /></div>
          <div class="pos-tabs">
            <button type="button" class="pos-tab ${tab === 'service' ? 'active' : ''}" data-tab="service">Layanan</button>
            <button type="button" class="pos-tab ${tab === 'product' ? 'active' : ''}" data-tab="product">Produk</button>
          </div>
          <div class="pos-chips">
            ${cats.map(c => `<button type="button" class="pos-chip ${c === category ? 'active' : ''}" data-cat="${E(c)}">${E(c)}</button>`).join('')}
          </div>
          <div class="pos-grid">
            ${filtered.length ? filtered.map(i => {
              const isProd = tab === 'product';
              const out = isProd && i.stock <= 0;
              const low = isProd && i.stock > 0 && i.stock <= 5;
              return `
                <button type="button" class="pos-card" data-add-kind="${tab}" data-add-id="${i.id}" ${out ? 'disabled' : ''}>
                  ${isProd ? `<div class="pos-thumb">${i.image ? `<img src="${E(i.image)}" alt="${E(i.name)}" />` : I('package', 24)}</div>` : ''}
                  <div class="pos-card-info">
                    <div class="pos-card-name">${E(i.name)}</div>
                    <div class="pos-card-price">${rp(i.price)}</div>
                    ${out ? '<span class="pos-stock out">Habis</span>' : low ? `<span class="pos-stock low">Sisa ${i.stock}</span>` : ''}
                  </div>
                </button>
              `;
            }).join('') : '<div class="pos-cart-empty" style="grid-column:1/-1">Tidak ditemukan</div>'}
          </div>
        </section>

        <aside class="pos-cart">
          <div class="pos-cart-head">
            <h2>Keranjang</h2>
            ${cart.length ? '<button type="button" class="pos-link danger" data-act="clear">Kosongkan</button>' : ''}
          </div>
          <div class="pos-cart-list">${cartLinesHtml(t)}</div>
          <div class="pos-cart-foot">${cartFootHtml(t)}</div>
        </aside>
      </div>

      <button type="button" class="pos-float-bar" data-act="open-cart">
        <span>${count} item</span>
        <span>${rp(t.salesTotal)} · Lihat →</span>
      </button>
    `;

    root.querySelector('#pos-search').addEventListener('input', e => {
      query = e.target.value.trim().toLowerCase();
      const pos = e.target.selectionStart;
      renderList();
      const inp = root.querySelector('#pos-search');
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    });
    root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => { tab = b.dataset.tab; category = 'Semua'; renderList(); }));
    root.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => { category = b.dataset.cat; renderList(); }));
    root.querySelectorAll('[data-add-id]').forEach(b => b.addEventListener('click', () => addItem(b.dataset.addKind, Number(b.dataset.addId))));
    root.querySelector('[data-act="clear"]')?.addEventListener('click', () => { cart = []; discMode = 'none'; trxDisc = { type: 'percent', value: 0 }; render(); });
    root.querySelector('[data-act="open-cart"]')?.addEventListener('click', openCartDialog);
    root.querySelectorAll('[data-qty-line]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); adjustQty(Number(b.dataset.qtyLine), Number(b.dataset.delta)); }));
    root.querySelectorAll('[data-edit-line]').forEach(el => el.addEventListener('click', () => openEditLineDialog(Number(el.dataset.editLine))));
    root.querySelector('[data-act="trx-disc"]')?.addEventListener('click', openTrxDiscDialog);
    root.querySelector('[data-act="go-pay"]')?.addEventListener('click', () => { view = 'payment'; onViewChange?.(view); render(); });
  }

  function renderPayment() {
    const t = totals();
    const emps = activeEmployees();
    const change = cashReceived - t.grandTotal;
    const canSubmit = payMethod !== 'Tunai' || cashReceived >= t.grandTotal;

    root.innerHTML = `
      <div class="formtop"><button type="button" class="back" data-act="back-list" aria-label="Kembali">${I('back')}</button><h1>Pembayaran</h1></div>
      <div class="pos-pay-wrap">
        <div class="pos-receipt">
          <div class="pos-sum-row"><span>Subtotal</span><span>${rp(t.grossSubtotal)}</span></div>
          ${t.totalDiscount > 0 ? `<div class="pos-sum-row"><span>Diskon</span><span class="disc-val">−${rp(t.totalDiscount)}</span></div>` : ''}
          ${t.totalTips > 0 ? `<div class="pos-sum-row"><span>Tips</span><span>${rp(t.totalTips)}</span></div>` : ''}
          <div class="pos-sum-row total"><span>Total Bayar</span><span>${rp(t.grandTotal)}</span></div>
        </div>

        <div class="pos-pay-card">
          <div class="pos-sum-row"><strong style="color:var(--text,#242429)">Pelanggan</strong><button type="button" class="pos-link" data-act="toggle-cust">${showCustomer ? 'Tutup' : '+ Tambah'}</button></div>
          ${showCustomer ? `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              <div class="field"><input id="pos-cust-name" type="text" placeholder="Nama" value="${E(customer.name)}" /></div>
              <div class="field"><input id="pos-cust-phone" type="text" placeholder="No. HP" value="${E(customer.phone)}" /></div>
            </div>
          ` : ''}
        </div>

        <div class="pos-pay-card">
          <div class="pos-sum-row"><strong style="color:var(--text,#242429)">Tips</strong><button type="button" class="pos-link" data-act="add-tip">+ Tambah</button></div>
          ${tips.map((tip, i) => `
            <div class="pos-tip-row">
              <select data-tip-emp="${i}">
                ${emps.map(e => `<option value="${e.id}" ${String(tip.employeeId) === String(e.id) ? 'selected' : ''}>${E(e.name)}</option>`).join('')}
              </select>
              <input type="number" min="0" placeholder="Rp" data-tip-amt="${i}" value="${tip.amount || ''}" />
              <button type="button" class="icon-action ghost" data-tip-del="${i}" aria-label="Hapus tips">${I('close', 16)}</button>
            </div>
          `).join('')}
        </div>

        <div class="pos-pay-card">
          <strong style="font-size:13px">Metode pembayaran</strong>
          <div class="pos-pay-methods">
            ${['Tunai', 'QRIS', 'Transfer'].map(m => `<button type="button" class="pos-pay-opt ${payMethod === m ? 'active' : ''}" data-pay="${m}">${m}</button>`).join('')}
          </div>

          ${payMethod === 'Tunai' ? `
            <div class="field">
              <label for="pos-cash-input">Uang diterima</label>
              <input id="pos-cash-input" type="number" min="0" value="${cashReceived || ''}" placeholder="0" style="font-size:16px;font-weight:700" />
            </div>
            <div class="pos-quick-row">
              <button type="button" class="pos-q-btn" data-cash="${t.grandTotal}">Pas</button>
              <button type="button" class="pos-q-btn" data-cash="50000">50rb</button>
              <button type="button" class="pos-q-btn" data-cash="100000">100rb</button>
              <button type="button" class="pos-q-btn" data-cash="200000">200rb</button>
              <button type="button" class="pos-q-btn" data-cash="500000">500rb</button>
            </div>
            <div class="pos-sum-row" style="font-weight:700;color:${change >= 0 ? '#39734D' : '#A33F35'}">
              <span>${change >= 0 ? 'Kembalian' : 'Kurang'}</span>
              <span>${rp(Math.abs(change))}</span>
            </div>
          ` : `
            <div class="field">
              <label>Bukti pembayaran (opsional)</label>
              <div class="pos-proof-box">
                ${proofDataUrl ? `
                  <img class="pos-proof-preview" src="${E(proofDataUrl)}" alt="Bukti pembayaran" />
                  <div style="flex:1;min-width:120px;font-size:12px;color:var(--text-secondary,#66716A)">${E(proofName)}</div>
                  <button type="button" class="pos-link danger" data-act="clear-proof">Hapus</button>
                ` : `
                  <label class="btn" style="cursor:pointer">
                    ${I('image', 16)} Pilih foto bukti
                    <input id="pos-proof-file" type="file" accept="image/*" style="display:none" />
                  </label>
                `}
              </div>
            </div>
          `}
        </div>

        <button type="button" class="btn primary" data-act="submit-pay" ${canSubmit ? '' : 'disabled'}>Selesaikan Transaksi</button>
      </div>
    `;

    root.querySelector('[data-act="back-list"]').addEventListener('click', () => { view = 'list'; onViewChange?.(view); render(); });
    root.querySelector('[data-act="toggle-cust"]').addEventListener('click', () => { showCustomer = !showCustomer; renderPayment(); });
    root.querySelector('#pos-cust-name')?.addEventListener('input', e => { customer.name = e.target.value; });
    root.querySelector('#pos-cust-phone')?.addEventListener('input', e => { customer.phone = e.target.value; });
    root.querySelector('[data-act="add-tip"]').addEventListener('click', () => {
      if (!emps.length) { notify('Belum ada pegawai aktif.'); return; }
      tips.push({ employeeId: emps[0].id, amount: '' });
      renderPayment();
    });
    root.querySelectorAll('[data-tip-emp]').forEach(s => s.addEventListener('change', e => { tips[Number(s.dataset.tipEmp)].employeeId = Number(e.target.value); }));
    root.querySelectorAll('[data-tip-amt]').forEach(inp => inp.addEventListener('input', e => { tips[Number(inp.dataset.tipAmt)].amount = Math.max(0, Number(e.target.value) || 0); }));
    root.querySelectorAll('[data-tip-amt]').forEach(inp => inp.addEventListener('blur', () => renderPayment()));
    root.querySelectorAll('[data-tip-del]').forEach(b => b.addEventListener('click', () => { tips.splice(Number(b.dataset.tipDel), 1); renderPayment(); }));
    root.querySelectorAll('[data-pay]').forEach(b => b.addEventListener('click', () => { payMethod = b.dataset.pay; renderPayment(); }));
    root.querySelectorAll('[data-cash]').forEach(b => b.addEventListener('click', () => { cashReceived = Number(b.dataset.cash); renderPayment(); }));
    root.querySelector('#pos-cash-input')?.addEventListener('input', e => {
      cashReceived = Math.max(0, Math.round(Number(e.target.value) || 0));
      const ch = cashReceived - totals().grandTotal;
      const submitBtn = root.querySelector('[data-act="submit-pay"]');
      if (submitBtn) submitBtn.disabled = cashReceived < totals().grandTotal;
      const row = e.target.closest('.pos-pay-card')?.querySelector('.pos-sum-row:last-child');
      if (row) {
        row.style.color = ch >= 0 ? '#39734D' : '#A33F35';
        row.innerHTML = `<span>${ch >= 0 ? 'Kembalian' : 'Kurang'}</span><span>${rp(Math.abs(ch))}</span>`;
      }
    });
    root.querySelector('#pos-proof-file')?.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { proofDataUrl = String(reader.result || ''); proofName = file.name; renderPayment(); };
      reader.readAsDataURL(file);
    });
    root.querySelector('[data-act="clear-proof"]')?.addEventListener('click', () => { proofDataUrl = ''; proofName = ''; renderPayment(); });

    root.querySelector('[data-act="submit-pay"]').addEventListener('click', () => {
      const res = posStore.commitSale({
        cart, discountMode: discMode, trxDiscount: trxDisc,
        customer, tips, paymentMethod: payMethod,
        cashReceived, proofDataUrl, proofName
      }, 'cashier');
      if (!res.ok) { notify(res.error); return; }
      lastSale = res.sale;
      view = 'success';
      onViewChange?.(view);
      render();
    });
  }

  function renderSuccess() {
    const s = lastSale;
    root.innerHTML = `
      <div class="pos-success-wrap">
        <div class="pos-success-icon">${I('check', 28)}</div>
        <h1 style="margin:0;font-size:20px">Transaksi Selesai</h1>
        <div class="pos-receipt">
          <div class="pos-sum-row"><span>No. Transaksi</span><strong>${E(s?.id || '')}</strong></div>
          <div class="pos-sum-row"><span>Metode</span><strong>${E(s?.paymentMethod || '')}</strong></div>
          <div class="pos-sum-row total"><span>Total Bayar</span><span>${rp(s?.grandTotal || 0)}</span></div>
          ${s?.paymentMethod === 'Tunai' ? `<div class="pos-sum-row"><span>Kembalian</span><strong style="color:#39734D">${rp(s?.change || 0)}</strong></div>` : ''}
        </div>
        <button type="button" class="btn primary" data-act="new-trx">Transaksi Baru</button>
      </div>
    `;
    root.querySelector('[data-act="new-trx"]').addEventListener('click', () => {
      cart = []; discMode = 'none'; trxDisc = { type: 'percent', value: 0 };
      showCustomer = false; customer = { name: '', phone: '' };
      tips = []; payMethod = 'Tunai'; cashReceived = 0;
      proofDataUrl = ''; proofName = ''; lastSale = null;
      view = 'list'; onViewChange?.(view); render();
    });
  }

  function render() {
    if (!isActive()) return;
    onViewChange?.(view);
    if (view === 'payment') renderPayment();
    else if (view === 'success') renderSuccess();
    else renderList();
  }

  return {
    render,
    leave: () => { if (view === 'success') { view = 'list'; } },
    view: () => view
  };
}
