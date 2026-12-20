import { E, rp } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { B, iconButton } from '../components/actions.js';
import { F } from '../components/forms.js';
import { statusLabel, emptyState } from '../components/data-display.js';
import { notification, toast } from '../components/feedback.js';
import { showDialog, showReasonDialog } from '../components/overlays.js';
import { heroStat, filterButton, filterChips, listCard, backNav, detailHead, cardSection, summaryRows, infoBlock, actionBar, openFilterSheet } from '../components/list-kit.js';
import { payrollStore } from '../services/payroll-store.js';
import { stockEngine } from '../services/stock-engine.js';
import { settingsStore } from '../services/settings-store.js';

export function createPayrollPage(root, onView, isActive, getRole = () => 'owner') {
  let view = 'list', query = '', statusFilter = 'active', selected = null, notice = '';
  const todayISO = () => stockEngine.dateKey();
  const fmtDate = s => stockEngine.formatDate(s);
  const timeLabel = s => new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(s));
  const rangeLabel = p => `${fmtDate(p.startDate)} – ${fmtDate(p.endDate)}`;
  const option = (v, l, s) => `<option value="${E(v)}" ${v === s ? 'selected' : ''}>${E(l)}</option>`;

  const STATUS_OPTS = [
    ['active', 'Aktif (non-void)'],
    ['all', 'Semua status'],
    ['draft', 'Draft'],
    ['final', 'Final'],
    ['partial', 'Dibayar sebagian'],
    ['paid', 'Lunas'],
    ['voided', 'Dibatalkan']
  ];
  const TYPE_LABELS = { monthly: 'Bulanan', biweekly: '2 Mingguan', weekly: 'Mingguan' };
  const STATUS_META = {
    draft: ['Draft', 'info', ''],
    final: ['Final', 'warning', ''],
    partial: ['Dibayar sebagian', 'warning', ''],
    paid: ['Lunas', 'success', 'check'],
    voided: ['Dibatalkan', 'error', '']
  };
  const statusMark = st => { const m = STATUS_META[st] || ['Draft', 'off', '']; return statusLabel(m[0], m[1], m[2]); };
  const DEFAULTS = { statusFilter: 'active' };
  const activeCount = () => (statusFilter !== 'active' ? 1 : 0);
  const shell = html => { root.innerHTML = `${notice ? toast(notice) : ''}${html}`; onView(view); };

  function resetFilters() { query = ''; statusFilter = 'active'; }

  function filtered() {
    const q = query.trim().toLowerCase();
    return payrollStore.list(getRole()).filter(p =>
      (statusFilter === 'all' || (statusFilter === 'active' ? p.status !== 'voided' : p.status === statusFilter)) &&
      (!q || `${p.id} ${rangeLabel(p)} ${p.note} ${p.entries.map(e => e.employeeName).join(' ')}`.toLowerCase().includes(q))
    );
  }

  function heroMarkup() {
    const rows = filtered();
    if (statusFilter === 'voided') {
      return heroStat({ label: 'Periode dibatalkan', total: String(rows.length), sub: 'periode penggajian', tone: 'void' });
    }
    const ok = rows.filter(p => p.status !== 'voided');
    const total = ok.reduce((s, p) => s + p.totalAmount, 0);
    const paid = ok.reduce((s, p) => s + p.paidAmount, 0);
    const unpaid = Math.max(0, total - paid);
    return heroStat({
      label: 'Total beban penggajian',
      total: rp(total),
      sub: `${ok.length} periode`,
      minis: [
        { label: 'Sudah dibayar', value: rp(paid), pct: total ? Math.round(paid / total * 100) : 0 },
        { label: 'Belum dibayar', value: rp(unpaid), pct: total ? Math.round(unpaid / total * 100) : 0 }
      ]
    });
  }

  function chipsMarkup() {
    const chips = [];
    if (statusFilter !== 'active') chips.push({ key: 'status', label: STATUS_OPTS.find(x => x[0] === statusFilter)?.[1] || statusFilter });
    return filterChips('pay-chip-remove', chips);
  }

  function listBody() {
    const rows = filtered();
    if (!rows.length) {
      return emptyState('Belum ada periode penggajian.', B('pay-reset', 'Reset filter')) + '<div class="foot">0 periode</div>';
    }
    const action = p => iconButton('pay-detail', 'eye', 'Detail ' + p.id, `data-id="${p.id}"`);
    const empMeta = p => p.status === 'draft' || p.status === 'voided' ? `${p.employeeCount} pegawai` : `${p.paidCount}/${p.employeeCount} dibayar`;
    return `<div class="desktop-data tablewrap"><table class="stock-table"><thead><tr><th>Periode</th><th>Pegawai</th><th>Total gaji</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${rows.map(p => `<tr><td><button class="namebutton" type="button" data-a="pay-detail" data-id="${p.id}">${E(rangeLabel(p))}</button><div class="muted">${E(p.id)} · ${E(TYPE_LABELS[p.periodType] || p.periodType)}</div></td><td>${E(empMeta(p))}</td><td><strong>${rp(p.totalAmount)}</strong></td><td>${statusMark(p.status)}</td><td>${action(p)}</td></tr>`).join('')}</tbody></table></div><div class="mobile-data">${rows.map(p => listCard({ action: 'pay-detail', id: p.id, title: rangeLabel(p), amount: rp(p.totalAmount), sub: `${p.id} · ${empMeta(p)}`, badge: statusMark(p.status), muted: p.status === 'voided' })).join('')}</div><div class="foot">${rows.length} periode</div>`;
  }

  function list() {
    if (getRole() !== 'owner') {
      shell(`<h1 class="route-title">Penggajian</h1><section class="panel">${emptyState('Halaman Penggajian hanya dapat diakses oleh Owner.')}</section>`);
      return;
    }
    const select = (id, aria, opts, cur) => `<div class="filter stock-status"><select id="${id}" aria-label="${aria}">${opts.map(([v, l]) => option(v, l, cur)).join('')}</select></div>`;
    shell(`<h1 class="route-title">Penggajian</h1><div id="pay-hero">${heroMarkup()}</div><section class="panel"><div class="toolbar lk-toolbar"><div class="search">${I('search', 18)}<input id="pay-search" type="search" value="${E(query)}" placeholder="Cari periode..." aria-label="Cari penggajian"></div>${filterButton('pay-filter', activeCount())}<div class="lk-inline-filters">${select('pay-status', 'Filter status', STATUS_OPTS, statusFilter)}</div>${B('pay-add', I('plus', 16) + '<span class="lk-cta-label"> Buat Periode</span>', 'primary lk-cta', 'aria-label="Buat Periode"')}</div><div id="pay-chips">${chipsMarkup()}</div><div id="pay-rows">${listBody()}</div></section>`);
  }

  function refreshRows() {
    const set = (sel, h) => { const n = root.querySelector(sel); if (n) n.innerHTML = h; };
    set('#pay-rows', listBody());
    set('#pay-hero', heroMarkup());
    set('#pay-chips', chipsMarkup());
    const f = root.querySelector('.lk-filter-btn');
    if (f) f.outerHTML = filterButton('pay-filter', activeCount());
  }

  function openSheet() {
    openFilterSheet({
      groups: [{ key: 'statusFilter', title: 'Status', options: STATUS_OPTS }],
      values: { statusFilter },
      defaults: DEFAULTS,
      onApply: v => { ({ statusFilter } = v); list(); }
    });
  }

  function openCreateDialog() {
    const pType = payrollStore.periodType();
    const init = payrollStore.suggestRange(pType);
    const draft = { month: init.startDate.slice(0, 7), startDate: init.startDate, endDate: init.endDate, note: '', error: '' };
    const dialog = document.createElement('dialog');
    dialog.className = 'lk-sheet pay-dialog';
    dialog.setAttribute('aria-label', 'Buat Periode Penggajian');
    const render = () => {
      const rangePreview = draft.startDate && draft.endDate ? `${fmtDate(draft.startDate)} – ${fmtDate(draft.endDate)}` : '—';
      const periodField = pType === 'monthly'
        ? `<label class="field"><span>Bulan periode *</span><input type="month" name="pay-month" value="${E(draft.month)}" required></label><div class="muted pay-range-hint">Rentang otomatis: <strong>${E(rangePreview)}</strong> (tipe ${E(TYPE_LABELS[pType])} sesuai Pengaturan)</div>`
        : `<div class="muted pay-range-hint">Periode ${E(TYPE_LABELS[pType])}: <strong>${E(rangePreview)}</strong></div>`;
      dialog.innerHTML = `<div class="lk-sheet-head"><h2>Buat Periode Penggajian</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${draft.error ? `<div class="pay-err">${notification('error', draft.error, 'Tidak dapat membuat periode')}</div>` : ''}<div class="pay-create-fields">${periodField}<label class="field"><span>Catatan <span class="optional">(opsional)</span></span><input type="text" name="pay-note" value="${E(draft.note)}" placeholder="Contoh: Gaji bulan Desember"></label></div></div><div class="formfoot"><button type="button" class="btn" data-x="close">Batal</button><button type="button" class="btn primary" data-x="create">Buat Draft</button></div>`;
    };
    render();
    dialog.addEventListener('click', ev => {
      const x = ev.target.closest('[data-x]')?.dataset.x;
      if (x === 'close') { dialog.close(); return; }
      if (x === 'create') {
        const payload = pType === 'monthly' ? { month: draft.month, note: draft.note } : { startDate: draft.startDate, endDate: draft.endDate, note: draft.note };
        const r = payrollStore.createDraft(payload, getRole());
        if (!r.ok) { draft.error = r.error; render(); return; }
        dialog.close();
        selected = r.period.id;
        view = 'detail';
        notice = 'Draft penggajian berhasil dibuat.';
        detail();
        window.scrollTo(0, 0);
      }
    });
    dialog.addEventListener('change', ev => {
      if (ev.target.name === 'pay-month') {
        draft.month = ev.target.value;
        const r = payrollStore.rangeForMonth(draft.month);
        draft.startDate = r?.startDate || '';
        draft.endDate = r?.endDate || '';
        draft.error = '';
        render();
      }
    });
    dialog.addEventListener('input', ev => {
      if (ev.target.name === 'pay-note') draft.note = ev.target.value;
    });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  function employeeBadge(e, isDraft, isVoid) {
    if (isDraft) return '<span class="pay-edit-hint">Atur</span>';
    if (isVoid) return '';
    return e.paid ? statusLabel('Dibayar', 'success', 'check') : statusLabel('Belum bayar', 'warning');
  }

  function detail() {
    const p = payrollStore.find(selected, getRole());
    if (!p) { toList(); return; }
    const isDraft = p.status === 'draft', isVoid = p.status === 'voided';
    const topRows = [{ label: 'Total beban gaji', value: rp(p.totalAmount), grand: true }];
    const metaInfo = [
      { label: 'Jumlah pegawai', value: `${p.employeeCount} pegawai` },
      { label: 'Progres pembayaran', value: isDraft ? 'Menunggu finalisasi' : `${p.paidCount} / ${p.employeeCount} dibayar (${rp(p.paidAmount)})` }
    ];
    if (p.finalizedAt) metaInfo.push({ label: 'Difinalisasi', value: timeLabel(p.finalizedAt) });
    if (p.note) metaInfo.push({ label: 'Catatan', value: p.note });

    const tableRows = p.entries.map(e => {
      const roleMeta = [e.position, e.grade, !e.activeAtDraft ? 'Nonaktif' : ''].filter(Boolean).join(' · ');
      const fixed = (e.baseSalary || 0) + (e.dailyTotal || 0);
      const commTips = (e.serviceCommission || 0) + (e.productCommission || 0) + (e.tips || 0);
      const adj = (e.bonus || 0) - (e.deduction || 0);
      const adjText = adj === 0 ? '—' : (adj > 0 ? `+${rp(adj)}` : `−${rp(-adj)}`);
      const actionBtn = isDraft
        ? `<button type="button" class="btn sm" data-a="pay-emp" data-emp="${e.employeeId}">Atur</button>`
        : iconButton('pay-emp', 'eye', 'Rincian ' + E(e.employeeName), `data-emp="${e.employeeId}"`);
      return `<tr><td><button class="namebutton" type="button" data-a="pay-emp" data-emp="${e.employeeId}">${E(e.employeeName)}</button>${roleMeta ? `<div class="muted">${E(roleMeta)}</div>` : ''}</td><td>${rp(fixed)}${e.dailyTotal > 0 ? `<div class="muted">${e.workDays} hari</div>` : ''}</td><td>${rp(commTips)}</td><td class="${adj > 0 ? 'green' : adj < 0 ? 'red' : 'muted'}">${adjText}</td><td><strong>${rp(e.takeHomePay)}</strong></td>${isDraft || isVoid ? '' : `<td>${employeeBadge(e, false, false)}</td>`}<td>${actionBtn}</td></tr>`;
    }).join('');

    const desktopTable = `<div class="desktop-data tablewrap"><table class="stock-table pay-emp-table"><thead><tr><th>Pegawai</th><th>Gaji &amp; Harian</th><th>Komisi &amp; Tips</th><th>Bonus / Pot.</th><th>Total Diterima</th>${isDraft || isVoid ? '' : '<th>Status</th>'}<th>Aksi</th></tr></thead><tbody>${tableRows}</tbody></table></div>`;

    const mobileCards = `<div class="mobile-data pay-mobile-cards">${p.entries.map(e => {
      const roleMeta = [e.position, e.grade, !e.activeAtDraft ? 'Nonaktif' : ''].filter(Boolean).join(' · ') || 'Pegawai';
      return listCard({
        action: 'pay-emp',
        id: e.employeeId,
        title: e.employeeName,
        amount: rp(e.takeHomePay),
        sub: roleMeta,
        badge: employeeBadge(e, isDraft, isVoid),
        muted: isVoid
      });
    }).join('')}</div>`;

    const syncBar = isDraft ? `<div class="pay-sec-head"><h3 class="lk-label">Daftar Pegawai</h3>${B('pay-sync', 'Sinkronkan Transaksi', 'sm')}</div>` : '<h3 class="lk-label">Daftar Pegawai</h3>';

    let actions = '';
    if (isDraft) {
      actions = actionBar(B('pay-delete', 'Hapus Draft', 'danger-outline') + B('pay-finalize', 'Finalisasi Penggajian', 'primary'));
    } else if (payrollStore.canVoid(p.id, getRole())) {
      actions = actionBar(B('pay-void', 'Batalkan Periode', 'danger-outline'));
    }

    shell(`${backNav('pay-back', 'Penggajian')}${isVoid ? `<div class="lk-void-note">${notification('error', `Alasan: ${p.voidReason} — ${p.voidedBy} · ${timeLabel(p.voidedAt)}`, 'Periode dibatalkan')}</div>` : ''}${cardSection('', detailHead({ title: rangeLabel(p), meta: `${E(p.id)} · ${E(TYPE_LABELS[p.periodType] || p.periodType)}`, badge: statusMark(p.status) }) + summaryRows(topRows) + infoBlock(metaInfo))}${cardSection('', syncBar + desktopTable + mobileCards, 'pay-emp-card')}${actions}`);
  }

  function payslipHtml(p, e) {
    const prof = settingsStore.getProfile();
    const logo = prof.logoDataUrl ? `<img class="r-logo" src="${E(prof.logoDataUrl)}" alt="">` : '';
    const line = (l, v, b = false) => `<div class="r-line${b ? ' r-bold' : ''}"><span>${E(l)}</span><span>${E(v)}</span></div>`;
    const rows = [];
    if (e.baseSalary > 0) rows.push(line('Gaji Pokok', rp(e.baseSalary)));
    if (e.dailyTotal > 0) rows.push(line(`Upah Harian (${e.workDays} × ${rp(e.dailyWage)})`, rp(e.dailyTotal)));
    if (e.serviceCommission > 0) rows.push(line('Komisi Layanan', rp(e.serviceCommission)));
    if (e.productCommission > 0) rows.push(line('Komisi Produk', rp(e.productCommission)));
    if (e.tips > 0) rows.push(line('Tips', rp(e.tips)));
    if (e.bonus > 0) rows.push(line('Bonus' + (e.bonusNote ? ` (${e.bonusNote})` : ''), rp(e.bonus)));
    if (e.deduction > 0) rows.push(line('Potongan' + (e.deductionNote ? ` (${e.deductionNote})` : ''), '−' + rp(e.deduction)));
    const roleStr = [e.position, e.grade].filter(Boolean).join(' · ');
    return `<div class="payslip"><div class="r-center">${logo}<strong>SLIP GAJI</strong><div>${E(prof.name)}</div>${prof.address ? `<div>${E(prof.address)}</div>` : ''}${prof.phone ? `<div>${E(prof.phone)}</div>` : ''}</div>${p.status === 'voided' ? '<div class="r-void">DIBATALKAN</div>' : ''}<hr><div>Periode: ${E(rangeLabel(p))} (${E(p.id)})</div><div>Pegawai: <strong>${E(e.employeeName)}</strong>${roleStr ? ` (${E(roleStr)})` : ''}</div><hr>${rows.join('') || '<div>Tidak ada komponen</div>'}<hr>${line('TOTAL DITERIMA', rp(e.takeHomePay), true)}<hr>${e.paid ? `<div>Status: Dibayar (${E(e.paymentMethod)} · ${E(fmtDate(e.paidAt))})</div>${e.paymentNote ? `<div>Catatan: ${E(e.paymentNote)}</div>` : ''}` : '<div>Status: Belum dibayar</div>'}<hr><div class="r-center">Dicetak dari SalonPOS</div></div>`;
  }

  function printPayslip(p, e) {
    const node = document.createElement('div');
    node.id = 'payslip-print';
    node.innerHTML = payslipHtml(p, e);
    document.body.append(node);
    document.body.classList.add('printing-payslip');
    const done = () => { document.body.classList.remove('printing-payslip'); node.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }

  function openEmployeeDialog(empId) {
    const p = payrollStore.find(selected, getRole());
    const e = p?.entries.find(x => x.employeeId === Number(empId));
    if (!p || !e) return;
    const isDraft = p.status === 'draft';
    const dialog = document.createElement('dialog');
    dialog.className = 'lk-sheet pay-dialog';
    dialog.setAttribute('aria-label', 'Rincian Gaji ' + e.employeeName);

    const refsHtml = e.trxRefs.length
      ? `<details class="pay-refs"><summary>Lihat referensi transaksi (${e.trxRefs.length})</summary><div class="pay-ref-list">${e.trxRefs.map(r => `<div class="pay-ref-row"><span>${E(r.id)} · ${E(r.label)}</span><strong>${rp(r.amount)}</strong></div>`).join('')}</div></details>`
      : '';

    if (isDraft) {
      const state = { workDays: String(e.workDays), bonus: String(e.bonus), bonusNote: e.bonusNote, deduction: String(e.deduction), deductionNote: e.deductionNote, error: '' };
      const previewTotal = () => {
        const wd = Math.max(0, Number(state.workDays) || 0);
        const bn = Math.max(0, Number(state.bonus) || 0);
        const dd = Math.max(0, Number(state.deduction) || 0);
        const gross = e.baseSalary + e.dailyWage * wd + e.serviceCommission + e.productCommission + e.tips + bn;
        return { daily: e.dailyWage * wd, gross, net: gross - dd };
      };
      const render = () => {
        const pr = previewTotal();
        const autoRows = [];
        if (e.baseSalary > 0) autoRows.push({ label: 'Gaji pokok', value: rp(e.baseSalary) });
        if (e.dailyWage > 0) autoRows.push({ label: 'Upah harian / hari', value: rp(e.dailyWage) });
        if (e.serviceCommission > 0) autoRows.push({ label: 'Komisi layanan', value: rp(e.serviceCommission) });
        if (e.productCommission > 0) autoRows.push({ label: 'Komisi produk', value: rp(e.productCommission) });
        if (e.tips > 0) autoRows.push({ label: 'Tips', value: rp(e.tips) });
        dialog.innerHTML = `<div class="lk-sheet-head"><h2>${E(e.employeeName)}</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${state.error ? `<div class="pay-err">${notification('error', state.error)}</div>` : ''}${autoRows.length ? infoBlock(autoRows) : ''}<div class="pay-edit-fields">${e.dailyWage > 0 ? F('Jumlah hari kerja', 'workDays', state.workDays, 'number', 'min="0" step="1" inputmode="numeric"') : ''}<div class="two">${F('Bonus (Rp)', 'bonus', state.bonus, 'number', 'min="0" step="1" inputmode="numeric"')}${F('Catatan bonus', 'bonusNote', state.bonusNote, 'text', '', 'Opsional')}</div><div class="two">${F('Potongan (Rp)', 'deduction', state.deduction, 'number', 'min="0" step="1" inputmode="numeric"')}${F('Catatan potongan', 'deductionNote', state.deductionNote, 'text', '', 'Opsional')}</div></div><div class="pay-live-total"><span>Total Diterima</span><strong id="pay-live-val">${rp(Math.max(0, pr.net))}</strong></div>${refsHtml}</div><div class="formfoot"><button type="button" class="btn" data-x="close">Batal</button><button type="button" class="btn primary" data-x="save">Simpan</button></div>`;
      };
      render();
      dialog.addEventListener('input', ev => {
        if (Object.prototype.hasOwnProperty.call(state, ev.target.name)) {
          state[ev.target.name] = ev.target.value;
          state.error = '';
          const v = dialog.querySelector('#pay-live-val');
          if (v) v.textContent = rp(Math.max(0, previewTotal().net));
        }
      });
      dialog.addEventListener('click', ev => {
        const x = ev.target.closest('[data-x]')?.dataset.x;
        if (x === 'close') { dialog.close(); return; }
        if (x === 'save') {
          const r = payrollStore.updateEntry(p.id, e.employeeId, state, getRole());
          if (!r.ok) { state.error = r.error; render(); return; }
          dialog.close();
          notice = `Rincian ${e.employeeName} diperbarui.`;
          detail();
        }
      });
    } else {
      const payState = { method: 'Transfer', date: todayISO(), note: '', proofDataUrl: '', proofName: '', error: '' };
      const rows = [];
      if (e.baseSalary > 0) rows.push({ label: 'Gaji pokok', value: rp(e.baseSalary) });
      if (e.dailyTotal > 0) rows.push({ label: `Upah harian (${e.workDays} × ${rp(e.dailyWage)})`, value: rp(e.dailyTotal) });
      if (e.serviceCommission > 0) rows.push({ label: 'Komisi layanan', value: rp(e.serviceCommission) });
      if (e.productCommission > 0) rows.push({ label: 'Komisi produk', value: rp(e.productCommission) });
      if (e.tips > 0) rows.push({ label: 'Tips', value: rp(e.tips) });
      if (e.bonus > 0) rows.push({ label: 'Bonus' + (e.bonusNote ? ` · ${e.bonusNote}` : ''), value: rp(e.bonus) });
      if (e.deduction > 0) rows.push({ label: 'Potongan' + (e.deductionNote ? ` · ${e.deductionNote}` : ''), value: '−' + rp(e.deduction) });
      rows.push({ label: 'Total Diterima', value: rp(e.takeHomePay), grand: true });

      const canPay = ['final', 'partial'].includes(p.status) && !e.paid;
      const render = () => {
        const paidProof = e.proof ? `<div class="pay-proof"><div class="muted">Lampiran</div><img src="${E(e.proof.dataUrl)}" alt="Lampiran pembayaran ${E(e.employeeName)}"></div>` : '';
        const uploadBox = `<div class="pay-upload"><label class="field"><span>Lampiran <span class="optional">(opsional)</span></span></label>${payState.proofDataUrl ? `<div class="pay-proof-preview"><img src="${E(payState.proofDataUrl)}" alt="Preview lampiran"><div class="pay-proof-actions"><button type="button" class="btn sm" data-x="pick-proof">Ganti</button><button type="button" class="btn sm ghost" data-x="rm-proof">Hapus</button></div></div>` : `<button type="button" class="btn sm" data-x="pick-proof">${I('image', 16)} Pilih gambar</button>`}<input type="file" id="pay-proof-input" accept="image/jpeg,image/png,image/webp" hidden></div>`;
        const payBlock = e.paid
          ? infoBlock([{ label: 'Status pembayaran', value: 'Dibayar' }, { label: 'Metode', value: e.paymentMethod }, { label: 'Tanggal bayar', value: fmtDate(e.paidAt) }, ...(e.paymentNote ? [{ label: 'Catatan', value: e.paymentNote }] : [])], paidProof)
          : canPay
            ? `<div class="pay-mark-box"><h3 class="lk-label">Catat Pembayaran</h3>${payState.error ? `<div class="pay-err">${notification('error', payState.error)}</div>` : ''}<div class="lk-opts">${['Transfer', 'Tunai'].map(m => `<button type="button" class="lk-opt ${payState.method === m ? 'on' : ''}" data-pm="${m}">${m}</button>`).join('')}</div><div class="two pay-dates">${F('Tanggal bayar', 'paidDate', payState.date, 'date', `max="${todayISO()}"`)}${F('Catatan', 'paidNote', payState.note, 'text', '', 'Opsional')}</div>${uploadBox}</div>`
            : '';
        dialog.innerHTML = `<div class="lk-sheet-head"><h2>${E(e.employeeName)}</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${summaryRows(rows)}${payBlock}${refsHtml}</div><div class="formfoot">${p.status !== 'voided' ? `<button type="button" class="btn" data-x="print">${I('receipt', 16)} Slip Gaji</button>` : ''}${canPay ? '<button type="button" class="btn primary" data-x="pay">Tandai Dibayar</button>' : '<button type="button" class="btn" data-x="close">Tutup</button>'}</div>`;
      };
      render();
      dialog.addEventListener('input', ev => {
        if (ev.target.name === 'paidDate') payState.date = ev.target.value;
        if (ev.target.name === 'paidNote') payState.note = ev.target.value;
      });
      dialog.addEventListener('change', ev => {
        if (ev.target.id !== 'pay-proof-input') return;
        const file = ev.target.files?.[0];
        if (!file) return;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
          payState.error = 'Gunakan gambar JPG, PNG, atau WebP maksimal 5 MB.';
          render();
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          payState.proofDataUrl = reader.result;
          payState.proofName = file.name;
          payState.error = '';
          render();
        };
        reader.readAsDataURL(file);
      });
      dialog.addEventListener('click', ev => {
        const pm = ev.target.closest('[data-pm]')?.dataset.pm;
        if (pm) { payState.method = pm; render(); return; }
        const x = ev.target.closest('[data-x]')?.dataset.x;
        if (x === 'close') { dialog.close(); return; }
        if (x === 'pick-proof') { dialog.querySelector('#pay-proof-input')?.click(); return; }
        if (x === 'rm-proof') { payState.proofDataUrl = ''; payState.proofName = ''; render(); return; }
        if (x === 'print') { printPayslip(p, e); return; }
        if (x === 'pay') {
          const r = payrollStore.markPaid(p.id, e.employeeId, {
            paymentMethod: payState.method,
            paidDate: payState.date,
            note: payState.note,
            proofDataUrl: payState.proofDataUrl,
            proofName: payState.proofName
          }, getRole());
          if (!r.ok) { payState.error = r.error; render(); return; }
          dialog.close();
          notice = `Pembayaran ${e.employeeName} berhasil dicatat.`;
          detail();
        }
      });
    }

    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  function toList() { notice = ''; view = 'list'; list(); window.scrollTo(0, 0); }

  root.addEventListener('click', ev => {
    if (!isActive()) return;
    const b = ev.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'dismiss-toast') { notice = ''; b.closest('.toast')?.remove(); return; }
    if (!a.startsWith('pay-')) return;
    if (a === 'pay-reset') { resetFilters(); statusFilter = 'all'; list(); return; }
    if (a === 'pay-filter') { openSheet(); return; }
    if (a === 'pay-chip-remove') {
      if (b.dataset.k === 'status') statusFilter = 'active';
      list();
      return;
    }
    if (a === 'pay-add') { openCreateDialog(); return; }
    if (a === 'pay-detail') { selected = b.dataset.id; view = 'detail'; notice = ''; detail(); window.scrollTo(0, 0); return; }
    if (a === 'pay-back') { toList(); return; }
    if (a === 'pay-emp') { openEmployeeDialog(b.dataset.emp || b.dataset.id); return; }
    if (a === 'pay-sync') {
      const r = payrollStore.syncDraft(selected, getRole());
      notice = r.ok ? 'Komisi & tips berhasil disinkronkan dari transaksi terbaru.' : r.error;
      detail();
      return;
    }
    if (a === 'pay-delete') {
      showDialog({
        title: 'Hapus draft penggajian?',
        content: '<p>Draft penggajian ini akan dihapus permanen. Transaksi penjualan tidak terpengaruh.</p>',
        confirmLabel: 'Hapus Draft',
        destructive: true,
        onConfirm: () => {
          const r = payrollStore.deleteDraft(selected, getRole());
          if (!r.ok) { notice = r.error; detail(); return; }
          notice = 'Draft penggajian dihapus.';
          view = 'list';
          selected = null;
          list();
        }
      });
      return;
    }
    if (a === 'pay-finalize') {
      showDialog({
        title: 'Finalisasi penggajian?',
        content: '<p>Angka seluruh pegawai akan dikunci menjadi snapshot, dan transaksi dalam rentang periode ini tidak dapat dibatalkan lagi.</p>',
        confirmLabel: 'Finalisasi',
        onConfirm: () => {
          const r = payrollStore.finalize(selected, getRole());
          if (!r.ok) {
            showDialog({ title: 'Gagal finalisasi', content: `<p>${E(r.error)}</p>`, confirmLabel: 'Tutup', onlyConfirm: true });
            return;
          }
          notice = 'Penggajian berhasil difinalisasi.';
          detail();
        }
      });
      return;
    }
    if (a === 'pay-void') {
      showReasonDialog({
        title: 'Batalkan periode penggajian?',
        content: '<p>Periode ini akan berstatus Dibatalkan dan rentang tanggalnya dapat dibuat ulang.</p>',
        onConfirm: reason => {
          const r = payrollStore.voidPeriod(selected, reason, getRole());
          if (!r.ok) {
            showDialog({ title: 'Tidak dapat dibatalkan', content: `<p>${E(r.error)}</p>`, confirmLabel: 'Tutup', onlyConfirm: true });
            return;
          }
          notice = 'Periode penggajian dibatalkan.';
          detail();
        }
      });
    }
  });

  root.addEventListener('input', ev => {
    if (!isActive() || view !== 'list') return;
    if (ev.target.id === 'pay-search') { query = ev.target.value; refreshRows(); }
  });

  root.addEventListener('change', ev => {
    if (!isActive() || view !== 'list') return;
    if (ev.target.id === 'pay-status') { statusFilter = ev.target.value; refreshRows(); }
  });

  return {
    open() { view = 'list'; notice = ''; selected = null; resetFilters(); list(); },
    render() { view === 'detail' ? detail() : list(); },
    view: () => view
  };
}
