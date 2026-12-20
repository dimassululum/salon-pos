import { employeeStore } from './employee-store.js';
import { posStore } from './pos-store.js';
import { stockEngine } from './stock-engine.js';
import { settingsStore } from './settings-store.js';

export function createPayrollStore({
  employees = employeeStore,
  pos = posStore,
  stock = stockEngine,
  settings = settingsStore,
  clock = () => new Date(),
  seedDemo = false,
  defaultPeriodType = null
} = {}) {
  const periods = [];
  let seq = 1;
  let customPeriodType = ['monthly', 'biweekly', 'weekly'].includes(defaultPeriodType) ? defaultPeriodType : null;
  const currentPeriodType = () => customPeriodType || (settings ? settings.getPayrollPeriodType() : 'monthly');

  const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
  const parseIntNonNeg = v => {
    if (v === '' || v == null) return 0;
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 ? n : null;
  };
  const denied = () => ({ ok: false, error: 'Akses hanya untuk owner.' });
  const findRaw = id => periods.find(p => p.id === id) || null;
  const clone = p => p ? { ...p, entries: p.entries.map(e => ({ ...e, trxRefs: e.trxRefs.map(r => ({ ...r })) })) } : null;

  function calcEntry(e) {
    const dailyTotal = (e.dailyWage || 0) * (e.workDays || 0);
    const gross = (e.baseSalary || 0) + dailyTotal + (e.serviceCommission || 0) + (e.productCommission || 0) + (e.tips || 0) + (e.bonus || 0);
    return { ...e, dailyTotal, gross, takeHomePay: Math.max(0, gross - (e.deduction || 0)) };
  }

  function sumPeriod(p) {
    const totalAmount = p.entries.reduce((s, e) => s + e.takeHomePay, 0);
    const paidCount = p.entries.filter(e => e.paid).length;
    const paidAmount = p.entries.filter(e => e.paid).reduce((s, e) => s + e.takeHomePay, 0);
    return { ...p, totalAmount, paidCount, employeeCount: p.entries.length, paidAmount };
  }

  function aggregateSales(startDate, endDate) {
    const map = new Map();
    const ensure = empId => {
      const k = Number(empId);
      if (!map.has(k)) map.set(k, { serviceCommission: 0, productCommission: 0, tips: 0, trxRefs: [] });
      return map.get(k);
    };
    const sales = pos.list().filter(s => s.status === 'completed' && s.date >= startDate && s.date <= endDate);
    for (const s of sales) {
      for (const item of s.items || []) {
        if (!item.employeeId || !item.commissionAmount) continue;
        const agg = ensure(item.employeeId);
        if (item.kind === 'product') agg.productCommission += item.commissionAmount;
        else agg.serviceCommission += item.commissionAmount;
        agg.trxRefs.push({ id: s.id, date: s.date, label: `${item.name} (${item.kind === 'product' ? 'Komisi produk' : 'Komisi layanan'})`, amount: item.commissionAmount });
      }
      for (const tip of s.tips || []) {
        if (!tip.employeeId || !tip.amount) continue;
        const agg = ensure(tip.employeeId);
        agg.tips += tip.amount;
        agg.trxRefs.push({ id: s.id, date: s.date, label: 'Tips', amount: tip.amount });
      }
    }
    return map;
  }

  function buildEntries(startDate, endDate, existing = []) {
    const prevMap = new Map(existing.map(e => [e.employeeId, e]));
    const salesMap = aggregateSales(startDate, endDate);
    const allEmps = employees.list('owner');
    const result = [];
    for (const emp of allEmps) {
      const agg = salesMap.get(emp.id) || { serviceCommission: 0, productCommission: 0, tips: 0, trxRefs: [] };
      const svcComm = emp.eligibleServiceComm ? agg.serviceCommission : 0;
      const prdComm = emp.eligibleProductComm ? agg.productCommission : 0;
      const tips = emp.eligibleTips ? agg.tips : 0;
      const hasEarned = (svcComm + prdComm + tips) > 0;
      if (!emp.active && !hasEarned) continue;
      const prev = prevMap.get(emp.id);
      const refs = agg.trxRefs.filter(r =>
        (r.label.includes('Komisi layanan') && emp.eligibleServiceComm) ||
        (r.label.includes('Komisi produk') && emp.eligibleProductComm) ||
        (r.label === 'Tips' && emp.eligibleTips)
      );
      result.push(calcEntry({
        employeeId: emp.id,
        employeeName: emp.name,
        position: emp.position || '',
        grade: emp.grade || '',
        activeAtDraft: emp.active,
        baseSalary: emp.salary || 0,
        dailyWage: emp.dailyWage || 0,
        workDays: prev ? prev.workDays : 0,
        eligibleServiceComm: Boolean(emp.eligibleServiceComm),
        eligibleProductComm: Boolean(emp.eligibleProductComm),
        eligibleTips: Boolean(emp.eligibleTips),
        serviceCommission: svcComm,
        productCommission: prdComm,
        tips,
        trxRefs: refs,
        bonus: prev ? prev.bonus : 0,
        bonusNote: prev ? prev.bonusNote : '',
        deduction: prev ? prev.deduction : 0,
        deductionNote: prev ? prev.deductionNote : '',
        paid: false,
        paymentMethod: null,
        paidAt: null,
        paymentNote: '',
        proof: null
      }));
    }
    result.sort((a, b) => a.employeeName.localeCompare(b.employeeName, 'id', { sensitivity: 'base' }));
    return result;
  }

  function hasOverlap(startDate, endDate, ignoreId = null) {
    return periods.find(p => p.id !== ignoreId && p.status !== 'voided' && p.startDate <= endDate && p.endDate >= startDate) || null;
  }

  function isDateLocked(dateISO) {
    const locked = periods.find(p => ['final', 'partial', 'paid'].includes(p.status) && dateISO >= p.startDate && dateISO <= p.endDate);
    return locked ? { locked: true, periodId: locked.id } : { locked: false, periodId: null };
  }

  function suggestRange(periodType = 'monthly') {
    const today = stock.dateKey(clock());
    const [y, m, d] = today.split('-').map(Number);
    const pad = n => String(n).padStart(2, '0');
    if (periodType === 'monthly') {
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return { startDate: `${y}-${pad(m)}-01`, endDate: `${y}-${pad(m)}-${pad(last)}` };
    }
    if (periodType === 'biweekly') {
      if (d <= 15) return { startDate: `${y}-${pad(m)}-01`, endDate: `${y}-${pad(m)}-15` };
      const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return { startDate: `${y}-${pad(m)}-16`, endDate: `${y}-${pad(m)}-${pad(last)}` };
    }
    // weekly (Mon - Sun)
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dow = (dt.getUTCDay() + 6) % 7; // Mon=0
    const mon = new Date(dt.getTime() - dow * 86400000);
    const sun = new Date(mon.getTime() + 6 * 86400000);
    return { startDate: mon.toISOString().slice(0, 10), endDate: sun.toISOString().slice(0, 10) };
  }

  function rangeForMonth(ym) {
    if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) return null;
    const [y, m] = ym.split('-').map(Number);
    if (m < 1 || m > 12) return null;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const pad = n => String(n).padStart(2, '0');
    return { startDate: `${y}-${pad(m)}-01`, endDate: `${y}-${pad(m)}-${pad(last)}` };
  }

  function createDraft({ periodType, month, startDate, endDate, note = '' } = {}, role = 'owner') {
    if (role !== 'owner') return denied();
    const effectiveType = currentPeriodType();
    if (periodType && periodType !== effectiveType) return { ok: false, error: 'Tipe periode harus mengikuti pengaturan usaha.' };
    if (effectiveType === 'monthly' && month && !startDate && !endDate) {
      const r = rangeForMonth(month);
      if (!r) return { ok: false, error: 'Bulan periode tidak valid.' };
      ({ startDate, endDate } = r);
    }
    if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) {
      return { ok: false, error: 'Rentang tanggal periode tidak valid.' };
    }
    const conflict = hasOverlap(startDate, endDate);
    if (conflict) {
      return { ok: false, error: `Rentang tanggal bertumpukan dengan periode ${conflict.id} (${conflict.startDate} s.d. ${conflict.endDate}).` };
    }
    const entries = buildEntries(startDate, endDate);
    if (!entries.length) return { ok: false, error: 'Tidak ada pegawai aktif atau pegawai berpenghasilan pada periode ini.' };
    const id = `PAY-${String(seq++).padStart(6, '0')}`;
    const period = sumPeriod({
      id,
      periodType: effectiveType,
      startDate,
      endDate,
      status: 'draft',
      createdAt: clock().toISOString(),
      finalizedAt: null,
      voidedAt: null,
      voidedBy: null,
      voidReason: '',
      note: String(note || '').trim(),
      entries
    });
    periods.unshift(period);
    return { ok: true, period: clone(period) };
  }

  function syncDraft(id, role = 'owner') {
    if (role !== 'owner') return denied();
    const p = findRaw(id);
    if (!p) return { ok: false, error: 'Periode penggajian tidak ditemukan.' };
    if (p.status !== 'draft') return { ok: false, error: 'Hanya periode Draft yang dapat disinkronkan.' };
    p.entries = buildEntries(p.startDate, p.endDate, p.entries);
    Object.assign(p, sumPeriod(p));
    return { ok: true, period: clone(p) };
  }

  function updateEntry(id, employeeId, patch = {}, role = 'owner') {
    if (role !== 'owner') return denied();
    const p = findRaw(id);
    if (!p) return { ok: false, error: 'Periode penggajian tidak ditemukan.' };
    if (p.status !== 'draft') return { ok: false, error: 'Periode sudah final dan tidak dapat diubah.' };
    const idx = p.entries.findIndex(e => e.employeeId === Number(employeeId));
    if (idx < 0) return { ok: false, error: 'Pegawai tidak ditemukan dalam periode.' };
    const cur = p.entries[idx];
    const workDays = patch.workDays !== undefined ? parseIntNonNeg(patch.workDays) : cur.workDays;
    const bonus = patch.bonus !== undefined ? parseIntNonNeg(patch.bonus) : cur.bonus;
    const deduction = patch.deduction !== undefined ? parseIntNonNeg(patch.deduction) : cur.deduction;
    if (workDays === null) return { ok: false, error: 'Jumlah hari kerja harus bilangan bulat minimal 0.' };
    if (bonus === null) return { ok: false, error: 'Bonus harus bilangan bulat minimal 0.' };
    if (deduction === null) return { ok: false, error: 'Potongan harus bilangan bulat minimal 0.' };
    const next = calcEntry({
      ...cur,
      workDays,
      bonus,
      bonusNote: patch.bonusNote !== undefined ? String(patch.bonusNote || '').trim() : cur.bonusNote,
      deduction,
      deductionNote: patch.deductionNote !== undefined ? String(patch.deductionNote || '').trim() : cur.deductionNote
    });
    if (deduction > next.gross) return { ok: false, error: 'Potongan tidak boleh melebihi total penghasilan kotor.' };
    p.entries[idx] = next;
    Object.assign(p, sumPeriod(p));
    return { ok: true, period: clone(p), entry: { ...next } };
  }

  function deleteDraft(id, role = 'owner') {
    if (role !== 'owner') return denied();
    const idx = periods.findIndex(p => p.id === id);
    if (idx < 0) return { ok: false, error: 'Periode penggajian tidak ditemukan.' };
    if (periods[idx].status !== 'draft') return { ok: false, error: 'Hanya periode Draft yang dapat dihapus.' };
    periods.splice(idx, 1);
    return { ok: true };
  }

  function finalize(id, role = 'owner') {
    if (role !== 'owner') return denied();
    const p = findRaw(id);
    if (!p) return { ok: false, error: 'Periode penggajian tidak ditemukan.' };
    if (p.status !== 'draft') return { ok: false, error: 'Periode sudah difinalisasi atau dibatalkan.' };
    p.entries = buildEntries(p.startDate, p.endDate, p.entries);
    for (const e of p.entries) {
      if (e.deduction > e.gross) {
        return { ok: false, error: `Potongan ${e.employeeName} melebihi penghasilan kotor setelah sinkronisasi.` };
      }
    }
    p.status = 'final';
    p.finalizedAt = clock().toISOString();
    Object.assign(p, sumPeriod(p));
    return { ok: true, period: clone(p) };
  }

  function markPaid(id, employeeId, { paymentMethod = 'Transfer', paidDate, note = '', proofDataUrl = '', proofName = '' } = {}, role = 'owner') {
    if (role !== 'owner') return denied();
    const p = findRaw(id);
    if (!p) return { ok: false, error: 'Periode penggajian tidak ditemukan.' };
    if (!['final', 'partial'].includes(p.status)) return { ok: false, error: 'Pembayaran hanya dapat dicatat pada periode Final.' };
    if (!['Tunai', 'Transfer'].includes(paymentMethod)) return { ok: false, error: 'Metode pembayaran tidak valid.' };
    const date = paidDate || stock.dateKey(clock());
    if (!validDate(date)) return { ok: false, error: 'Tanggal pembayaran tidak valid.' };
    const entry = p.entries.find(e => e.employeeId === Number(employeeId));
    if (!entry) return { ok: false, error: 'Pegawai tidak ditemukan dalam periode.' };
    if (entry.paid) return { ok: false, error: 'Gaji pegawai ini sudah ditandai dibayar.' };
    const proof = proofDataUrl ? { name: proofName || 'lampiran', dataUrl: proofDataUrl } : null;
    Object.assign(entry, { paid: true, paymentMethod, paidAt: date, paymentNote: String(note || '').trim(), proof });
    const allPaid = p.entries.every(e => e.paid);
    p.status = allPaid ? 'paid' : 'partial';
    Object.assign(p, sumPeriod(p));
    return { ok: true, period: clone(p) };
  }

  function canVoid(id, role = 'owner') {
    const p = findRaw(id);
    return Boolean(role === 'owner' && p && p.status === 'final' && p.entries.every(e => !e.paid));
  }

  function voidPeriod(id, reason, role = 'owner') {
    if (role !== 'owner') return denied();
    const p = findRaw(id);
    if (!p) return { ok: false, error: 'Periode penggajian tidak ditemukan.' };
    if (p.status !== 'final' || p.entries.some(e => e.paid)) {
      return { ok: false, error: 'Periode tidak dapat dibatalkan karena sudah ada pembayaran atau bukan berstatus Final.' };
    }
    const text = String(reason ?? '').trim();
    if (!text) return { ok: false, error: 'Alasan pembatalan wajib diisi.' };
    Object.assign(p, { status: 'voided', voidReason: text, voidedAt: clock().toISOString(), voidedBy: 'Owner' });
    return { ok: true, period: clone(p) };
  }

  // Seed 1 historical Lunas period (November 2026) so the list is not empty while December 2026 stays open for live Draft testing.
  function seed() {
    const novEntries = [
      { id: 1, workDays: 24, svc: 450000, prd: 35000, tips: 75000, bonus: 100000, ded: 0, method: 'Transfer' },
      { id: 2, workDays: 22, svc: 280000, prd: 15000, tips: 40000, bonus: 0, ded: 50000, dedNote: 'Kasbon', method: 'Tunai' },
      { id: 3, workDays: 0, svc: 620000, prd: 45000, tips: 90000, bonus: 150000, ded: 0, method: 'Transfer' },
      { id: 5, workDays: 0, svc: 0, prd: 20000, tips: 0, bonus: 0, ded: 0, method: 'Transfer' },
      { id: 7, workDays: 0, svc: 0, prd: 0, tips: 0, bonus: 250000, bonusNote: 'Target omzet Nov', ded: 0, method: 'Transfer' }
    ].map(r => {
      const emp = employees.find(r.id, 'owner');
      if (!emp) return null;
      return calcEntry({
        employeeId: emp.id,
        employeeName: emp.name,
        position: emp.position || '',
        grade: emp.grade || '',
        activeAtDraft: true,
        baseSalary: emp.salary || 0,
        dailyWage: emp.dailyWage || 0,
        workDays: r.workDays,
        eligibleServiceComm: Boolean(emp.eligibleServiceComm),
        eligibleProductComm: Boolean(emp.eligibleProductComm),
        eligibleTips: Boolean(emp.eligibleTips),
        serviceCommission: r.svc,
        productCommission: r.prd,
        tips: r.tips,
        trxRefs: [],
        bonus: r.bonus,
        bonusNote: r.bonusNote || '',
        deduction: r.ded,
        deductionNote: r.dedNote || '',
        paid: true,
        paymentMethod: r.method,
        paidAt: '2026-12-01',
        paymentNote: '',
        proof: null
      });
    }).filter(Boolean);
    const id = `PAY-${String(seq++).padStart(6, '0')}`;
    periods.push(sumPeriod({
      id,
      periodType: 'monthly',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      status: 'paid',
      createdAt: '2026-11-30T10:00:00.000Z',
      finalizedAt: '2026-11-30T11:30:00.000Z',
      voidedAt: null,
      voidedBy: null,
      voidReason: '',
      note: 'Penggajian November 2026',
      entries: novEntries
    }));
  }
  if (seedDemo) seed();

  if (pos && typeof pos.setDateLockCheck === 'function') {
    pos.setDateLockCheck(dateISO => isDateLocked(dateISO));
  }
  if (settings && typeof settings.setDraftCheck === 'function' && !customPeriodType) {
    settings.setDraftCheck(() => periods.some(p => p.status === 'draft'));
  }

  return {
    list: (role = 'owner') => role === 'owner' ? periods.map(clone) : [],
    find: (id, role = 'owner') => role === 'owner' ? clone(findRaw(id)) : null,
    periodType: () => currentPeriodType(),
    setPeriodType: (t, role = 'owner') => {
      if (role !== 'owner' || !['monthly', 'biweekly', 'weekly'].includes(t)) return false;
      if (customPeriodType) { customPeriodType = t; return true; }
      return settings ? settings.savePayrollPeriodType(t, role).ok : false;
    },
    isDateLocked,
    suggestRange,
    rangeForMonth,
    createDraft,
    syncDraft,
    updateEntry,
    deleteDraft,
    finalize,
    markPaid,
    canVoid,
    voidPeriod
  };
}

export const payrollStore = createPayrollStore({ seedDemo: true });
