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

export function createPayrollPage(root, onView, isActive, getRole = () => 'owner') {
  let view = 'list', query = '', statusFilter = 'active', typeFilter = 'all', selected = null, notice = '';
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
  const TYPE_OPTS = [
    ['all', 'Semua tipe'],
    ['monthly', 'Bulanan'],
    ['biweekly', '2 Mingguan'],
    ['weekly', 'Mingguan']
  ];
  const PERIOD_TYPES = TYPE_OPTS.slice(1);
  const TYPE_LABELS = { monthly: 'Bulanan', biweekly: '2 Mingguan', weekly: 'Mingguan' };
  const STATUS_META = {
    draft: ['Draft', 'info', ''],
    final: ['Final', 'warning', ''],
    partial: ['Dibayar sebagian', 'warning', ''],
    paid: ['Lunas', 'success', 'check'],
    voided: ['Dibatalkan', 'error', '']
  };
  const statusMark = st => { const m = STATUS_META[st] || ['Draft', 'off', '']; return statusLabel(m[0], m[1], m[2]); };
  const DEFAULTS = { statusFilter: 'active', typeFilter: 'all' };
  const activeCount = () => (statusFilter !== 'active' ? 1 : 0) + (typeFilter !== 'all' ? 1 : 0);
  const shell = html => { root.innerHTML = `${notice ? toast(notice) : ''}${html}`; onView(view); };

  function resetFilters() { query = ''; statusFilter = 'active'; typeFilter = 'all'; }

  function filtered() {
    const q = query.trim().toLowerCase();
    return payrollStore.list(getRole()).filter(p =>
      (statusFilter === 'all' || (statusFilter === 'active' ? p.status !== 'voided' : p.status === statusFilter)) &&
      (typeFilter === 'all' || p.periodType === typeFilter) &&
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
    if (typeFilter !== 'all') chips.push({ key: 'type', label: TYPE_LABELS[typeFilter] || typeFilter });
    return filterChips('pay-chip-remove', chips);
  }

  function listBody() {
    const rows = filtered();
    if (!rows.length) {
      return emptyState('Belum ada periode penggajian.', B('pay-reset', 'Reset filter')) + '<div class="foot">0 periode</div>';
    }
    const action = p => iconButton('pay-detail', 'eye', 'Detail ' + p.id, `data-id="${p.id}"`);
    const empMeta = p => p.status === 'draft' || p.status === 'voided' ? `${p.employeeCount} pegawai` : `${p.paidCount}/${p.employeeCount} dibayar`;
    return `<div class="desktop-data tablewrap"><table class="stock-table"><thead><tr><th>Periode</th><th>Tipe</th><th>Pegawai</th><th>Total gaji</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${rows.map(p => `<tr><td><button class="namebutton" type="button" data-a="pay-detail" data-id="${p.id}">${E(rangeLabel(p))}</button><div class="muted">${E(p.id)}</div></td><td>${E(TYPE_LABELS[p.periodType] || p.periodType)}</td><td>${E(empMeta(p))}</td><td><strong>${rp(p.totalAmount)}</strong></td><td>${statusMark(p.status)}</td><td>${action(p)}</td></tr>`).join('')}</tbody></table></div><div class="mobile-data">${rows.map(p => listCard({ action: 'pay-detail', id: p.id, title: rangeLabel(p), amount: rp(p.totalAmount), sub: `${p.id} · ${empMeta(p)}`, badge: statusMark(p.status), muted: p.status === 'voided' })).join('')}</div><div class="foot">${rows.length} periode</div>`;
  }

  function list() {
    if (getRole() !== 'owner') {
      shell(`<h1 class="route-title">Penggajian</h1><section class="panel">${emptyState('Halaman Penggajian hanya dapat diakses oleh Owner.')}</section>`);
      return;
    }
    const select = (id, aria, opts, cur) => `<div class="filter stock-status"><select id="${id}" aria-label="${aria}">${opts.map(([v, l]) => option(v, l, cur)).join('')}</select></div>`;
    shell(`<h1 class="route-title">Penggajian</h1><div id="pay-hero">${heroMarkup()}</div><section class="panel"><div class="toolbar lk-toolbar"><div class="search">${I('search', 18)}<input id="pay-search" type="search" value="${E(query)}" placeholder="Cari periode..." aria-label="Cari penggajian"></div>${filterButton('pay-filter', activeCount())}<div class="lk-inline-filters">${select('pay-status', 'Filter status', STATUS_OPTS, statusFilter)}${select('pay-type', 'Filter tipe periode', TYPE_OPTS, typeFilter)}</div>${B('pay-add', I('plus', 16) + '<span class="lk-cta-label"> Buat Periode</span>', 'primary lk-cta', 'aria-label="Buat Periode"')}</div><div id="pay-chips">${chipsMarkup()}</div><div id="pay-rows">${listBody()}</div></section>`);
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
      groups: [
        { key: 'statusFilter', title: 'Status', options: STATUS_OPTS },
        { key: 'typeFilter', title: 'Tipe periode', options: TYPE_OPTS }
      ],
      values: { statusFilter, typeFilter },
      defaults: DEFAULTS,
      onApply: v => { ({ statusFilter, typeFilter } = v); list(); }
    });
  }

  function openCreateDialog() {
    const init = payrollStore.suggestRange('monthly');
    const draft = { periodType: 'monthly', startDate: init.startDate, endDate: init.endDate, note: '', error: '' };
    const dialog = document.createElement('dialog');
    dialog.className = 'lk-sheet pay-dialog';
    dialog.setAttribute('aria-label', 'Buat Periode Penggajian');
    const render = () => {
      dialog.innerHTML = `<div class="lk-sheet-head"><h2>Buat Periode Penggajian</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${draft.error ? `<div class="pay-err">${notification('error', draft.error, 'Tidak dapat membuat periode')}</div>` : ''}<div class="lk-group"><h3>Tipe periode</h3><div class="lk-opts">${PERIOD_TYPES.map(([v, l]) => `<button type="button" class="lk-opt ${draft.periodType === v ? 'on' : ''}" data-pt="${v}" aria-pressed="${draft.periodType === v}">${E(l)}</button>`).join('')}</div></div><div class="two pay-dates">${F('Tanggal mulai *', 'pay-start', draft.startDate, 'date')}${F('Tanggal selesai *', 'pay-end', draft.endDate, 'date', `min="${E(draft.startDate)}"`)}</div><label class="field pay-note-field"><span>Catatan <span class="optional">(opsional)</span></span><input type="text" name="pay-note" value="${E(draft.note)}" placeholder="Contoh: Gaji bulan Desember"></label></div><div class="formfoot"><button type="button" class="btn" data-x="close">Batal</button><button type="button" class="btn primary" data-x="create">Buat Draft</button></div>`;
    };
    render();
    dialog.addEventListener('click', ev => {
      const pt = ev.target.closest('[data-pt]')?.dataset.pt;
      if (pt) {
        draft.periodType = pt;
        const sug = payrollStore.suggestRange(pt);
        draft.startDate = sug.startDate;
        draft.endDate = sug.endDate;
        draft.error = '';
        render();
        return;
      }
      const x = ev.target.closest('[data-x]')?.dataset.x;
      if (x === 'close') { dialog.close(); return; }
      if (x === 'create') {
        const r = payrollStore.createDraft({ periodType: draft.periodType, startDate: draft.startDate, endDate: draft.endDate, note: draft.note }, getRole());
        if (!r.ok) { draft.error = r.error; render(); return; }
        dialog.close();
        selected = r.period.id;
        view = 'detail';
        notice = 'Draft penggajian berhasil dibuat.';
        detail();
        window.scrollTo(0, 0);
      }
    });
    dialog.addEventListener('input', ev => {
      if (ev.target.name === 'pay-start') { draft.startDate = ev.target.value; draft.error = ''; }
      if (ev.target.name === 'pay-end') { draft.endDate = ev.target.value; draft.error = ''; }
      if (ev.target.name === 'pay-note') draft.note = ev.target.value;
    });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  function entrySummarySub(e) {
    const parts = [];
    if (e.baseSalary > 0) parts.push('Pokok ' + rp(e.baseSalary));
    if (e.dailyTotal > 0) parts.push(`Harian ${rp(e.dailyTotal)} (${e.workDays}h)`);
    const comm = (e.serviceCommission || 0) + (e.productCommission || 0);
    if (comm > 0) parts.push('Komisi ' + rp(comm));
    if (e.tips > 0) parts.push('Tips ' + rp(e.tips));
    if (e.bonus > 0) parts.push('Bonus ' + rp(e.bonus));
    if (e.deduction > 0) parts.push('Potongan −' + rp(e.deduction));
    return parts.join(' · ') || 'Belum ada komponen';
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

    const empRows = p.entries.map(e => {
      const badge = isDraft
        ? '<span class="pay-edit-hint">Atur</span>'
        : isVoid
          ? ''
          : e.paid
            ? statusLabel('Dibayar', 'success', 'check')
            : statusLabel('Belum bayar', 'warning');
      const roleMeta = [e.position, e.grade, !e.activeAtDraft ? 'Nonaktif' : ''].filter(Boolean).join(' · ');
      return `<button type="button" class="pay-emp-row" data-a="pay-emp" data-emp="${e.employeeId}"><div class="grow"><div class="pay-emp-top"><span class="itemname">${E(e.employeeName)}</span><strong>${rp(e.takeHomePay)}</strong></div>${roleMeta ? `<div class="muted pay-emp-role">${E(roleMeta)}</div>` : ''}<div class="pay-emp-sub"><span class="muted">${E(entrySummarySub(e))}</span>${badge}</div></div></button>`;
    }).join('');

    const syncBar = isDraft ? `<div class="pay-sec-head"><h3 class="lk-label">Daftar Pegawai</h3>${B('pay-sync', 'Sinkronkan Transaksi', 'sm')}</div>` : '<h3 class="lk-label">Daftar Pegawai</h3>';

    let actions = '';
    if (isDraft) {
      actions = actionBar(B('pay-delete', 'Hapus Draft', 'danger-outline') + B('pay-finalize', 'Finalisasi Penggajian', 'primary'));
    } else if (payrollStore.canVoid(p.id, getRole())) {
      actions = actionBar(B('pay-void', 'Batalkan Periode', 'danger-outline'));
    }

    shell(`${backNav('pay-back', 'Penggajian')}${isVoid ? `<div class="lk-void-note">${notification('error', `Alasan: ${p.voidReason} — ${p.voidedBy} · ${timeLabel(p.voidedAt)}`, 'Periode dibatalkan')}</div>` : ''}${cardSection('', detailHead({ title: rangeLabel(p), meta: `${E(p.id)} · ${E(TYPE_LABELS[p.periodType] || p.periodType)}`, badge: statusMark(p.status) }) + summaryRows(topRows) + infoBlock(metaInfo))}${cardSection('', syncBar + `<div class="pay-emp-list">${empRows}</div>`)}${actions}`);
  }

  function payslipHtml(p, e) {
    const line = (l, v, b = false) => `<div class="r-line${b ? ' r-bold' : ''}"><span>${E(l)}</span><span>${E(v)}</span></div>`;
    const rows = [];
    if (e.baseSalary > 0) rows.push(line('Gaji Pokok', rp(e.baseSalary)));
    if (e.dailyWage > 0 || e.workDays > 0) rows.push(line(`Upah Harian (${e.workDays} × ${rp(e.dailyWage)})`, rp(e.dailyTotal)));
    if (e.serviceCommission > 0) rows.push(line('Komisi Layanan', rp(e.serviceCommission)));
    if (e.productCommission > 0) rows.push(line('Komisi Produk', rp(e.productCommission)));
    if (e.tips > 0) rows.push(line('Tips', rp(e.tips)));
    if (e.bonus > 0) rows.push(line('Bonus' + (e.bonusNote ? ` (${e.bonusNote})` : ''), rp(e.bonus)));
    if (e.deduction > 0) rows.push(line('Potongan' + (e.deductionNote ? ` (${e.deductionNote})` : ''), '−' + rp(e.deduction)));
    const roleStr = [e.position, e.grade].filter(Boolean).join(' · ');
    return `<div class="payslip"><div class="r-center"><strong>SLIP GAJI</strong><div>SalonPOS · Studio Barbershop</div></div>${p.status === 'voided' ? '<div class="r-void">DIBATALKAN</div>' : ''}<hr><div>Periode: ${E(rangeLabel(p))} (${E(p.id)})</div><div>Pegawai: <strong>${E(e.employeeName)}</strong>${roleStr ? ` (${E(roleStr)})` : ''}</div><hr>${rows.join('') || '<div>Tidak ada komponen</div>'}<hr>${line('TOTAL DITERIMA', rp(e.takeHomePay), true)}<hr>${e.paid ? `<div>Status: Dibayar (${E(e.paymentMethod)} · ${E(fmtDate(e.paidAt))})</div>${e.paymentNote ? `<div>Catatan: ${E(e.paymentNote)}</div>` : ''}` : '<div>Status: Belum dibayar</div>'}<hr><div class="r-center">Dicetak dari SalonPOS</div></div>`;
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
      ? `<div class="pay-refs"><h3 class="lk-label">Referensi Transaksi (${e.trxRefs.length})</h3>${e.trxRefs.map(r => `<div class="pay-ref-row"><span>${E(r.id)} · ${E(r.label)}</span><strong>${rp(r.amount)}</strong></div>`).join('')}</div>`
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
        const autoRows = [
          { label: 'Gaji pokok', value: rp(e.baseSalary) },
          { label: 'Upah harian / hari', value: rp(e.dailyWage) },
          { label: 'Komisi layanan', value: rp(e.serviceCommission) },
          { label: 'Komisi produk', value: rp(e.productCommission) },
          { label: 'Tips', value: rp(e.tips) }
        ];
        dialog.innerHTML = `<div class="lk-sheet-head"><h2>${E(e.employeeName)}</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${state.error ? `<div class="pay-err">${notification('error', state.error)}</div>` : ''}${infoBlock(autoRows)}<div class="pay-edit-fields">${e.dailyWage > 0 ? F('Jumlah hari kerja', 'workDays', state.workDays, 'number', 'min="0" step="1" inputmode="numeric"') : ''}<div class="two">${F('Bonus (Rp)', 'bonus', state.bonus, 'number', 'min="0" step="1" inputmode="numeric"')}${F('Catatan bonus', 'bonusNote', state.bonusNote, 'text', '', 'Opsional')}</div><div class="two">${F('Potongan (Rp)', 'deduction', state.deduction, 'number', 'min="0" step="1" inputmode="numeric"')}${F('Catatan potongan', 'deductionNote', state.deductionNote, 'text', '', 'Opsional')}</div></div><div class="pay-live-total"><span>Total Diterima</span><strong id="pay-live-val">${rp(Math.max(0, pr.net))}</strong></div>${refsHtml}</div><div class="formfoot"><button type="button" class="btn" data-x="close">Batal</button><button type="button" class="btn primary" data-x="save">Simpan</button></div>`;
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
      const payState = { method: 'Transfer', date: todayISO(), note: '', error: '' };
      const rows = [];
      if (e.baseSalary > 0) rows.push({ label: 'Gaji pokok', value: rp(e.baseSalary) });
      if (e.dailyWage > 0 || e.workDays > 0) rows.push({ label: `Upah harian (${e.workDays} × ${rp(e.dailyWage)})`, value: rp(e.dailyTotal) });
      if (e.serviceCommission > 0) rows.push({ label: 'Komisi layanan', value: rp(e.serviceCommission) });
      if (e.productCommission > 0) rows.push({ label: 'Komisi produk', value: rp(e.productCommission) });
      if (e.tips > 0) rows.push({ label: 'Tips', value: rp(e.tips) });
      if (e.bonus > 0) rows.push({ label: 'Bonus' + (e.bonusNote ? ` · ${e.bonusNote}` : ''), value: rp(e.bonus) });
      if (e.deduction > 0) rows.push({ label: 'Potongan' + (e.deductionNote ? ` · ${e.deductionNote}` : ''), value: '−' + rp(e.deduction) });
      rows.push({ label: 'Total Diterima', value: rp(e.takeHomePay), grand: true });

      const canPay = ['final', 'partial'].includes(p.status) && !e.paid;
      const render = () => {
        const payBlock = e.paid
          ? infoBlock([{ label: 'Status pembayaran', value: 'Dibayar' }, { label: 'Metode', value: e.paymentMethod }, { label: 'Tanggal bayar', value: fmtDate(e.paidAt) }, ...(e.paymentNote ? [{ label: 'Catatan', value: e.paymentNote }] : [])])
          : canPay
            ? `<div class="pay-mark-box"><h3 class="lk-label">Catat Pembayaran</h3>${payState.error ? `<div class="pay-err">${notification('error', payState.error)}</div>` : ''}<div class="lk-opts">${['Transfer', 'Tunai'].map(m => `<button type="button" class="lk-opt ${payState.method === m ? 'on' : ''}" data-pm="${m}">${m}</button>`).join('')}</div><div class="two pay-dates">${F('Tanggal bayar', 'paidDate', payState.date, 'date', `max="${todayISO()}"`)}${F('Catatan', 'paidNote', payState.note, 'text', '', 'Opsional')}</div></div>`
            : '';
        dialog.innerHTML = `<div class="lk-sheet-head"><h2>${E(e.employeeName)}</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${summaryRows(rows)}${payBlock}${refsHtml}</div><div class="formfoot">${p.status !== 'voided' ? `<button type="button" class="btn" data-x="print">${I('receipt', 16)} Slip Gaji</button>` : ''}${canPay ? '<button type="button" class="btn primary" data-x="pay">Tandai Dibayar</button>' : '<button type="button" class="btn" data-x="close">Tutup</button>'}</div>`;
      };
      render();
      dialog.addEventListener('input', ev => {
        if (ev.target.name === 'paidDate') payState.date = ev.target.value;
        if (ev.target.name === 'paidNote') payState.note = ev.target.value;
      });
      dialog.addEventListener('click', ev => {
        const pm = ev.target.closest('[data-pm]')?.dataset.pm;
        if (pm) { payState.method = pm; render(); return; }
        const x = ev.target.closest('[data-x]')?.dataset.x;
        if (x === 'close') { dialog.close(); return; }
        if (x === 'print') { printPayslip(p, e); return; }
        if (x === 'pay') {
          const r = payrollStore.markPaid(p.id, e.employeeId, { paymentMethod: payState.method, paidDate: payState.date, note: payState.note }, getRole());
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
      if (b.dataset.k === 'type') typeFilter = 'all';
      list();
      return;
    }
    if (a === 'pay-add') { openCreateDialog(); return; }
    if (a === 'pay-detail') { selected = b.dataset.id; view = 'detail'; notice = ''; detail(); window.scrollTo(0, 0); return; }
    if (a === 'pay-back') { toList(); return; }
    if (a === 'pay-emp') { openEmployeeDialog(b.dataset.emp); return; }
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
    const t = ev.target;
    if (t.id === 'pay-status') { statusFilter = t.value; refreshRows(); }
    if (t.id === 'pay-type') { typeFilter = t.value; refreshRows(); }
  });

  return {
    open() { view = 'list'; notice = ''; selected = null; resetFilters(); list(); },
    render() { view === 'detail' ? detail() : list(); },
    view: () => view
  };
}
