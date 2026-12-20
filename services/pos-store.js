import { catalogStore } from './catalog-store.js';
import { employeeStore } from './employee-store.js';
import { stockEngine } from './stock-engine.js';

export function createPosStore({
  catalog = catalogStore,
  employees = employeeStore,
  stock = stockEngine,
  clock = () => new Date(),
  seedDemo = false
} = {}) {
  const sales = [];
  const seqByDate = new Map();

  const num = v => Math.max(0, Number(v) || 0);

  function nextId(dateKey) {
    const n = (seqByDate.get(dateKey) || 0) + 1;
    seqByDate.set(dateKey, n);
    return `TRX-${dateKey.replaceAll('-', '')}-${String(n).padStart(3, '0')}`;
  }

  function resolveCommissionRule(kind, item) {
    if (item && item.custom) {
      return {
        type: item.ctype === 'fixed' ? 'fixed' : 'percent',
        rate: num(item.rate),
        source: 'override'
      };
    }
    const def = catalog.defaultCommission(kind);
    return { type: def.type, rate: num(def.rate), source: 'default' };
  }

  function calculate({ cart = [], discountMode = 'none', trxDiscount = { type: 'percent', value: 0 }, tips = [] }) {
    let grossSubtotal = 0;

    const lineDetails = cart.map(line => {
      const qty = Math.max(1, Math.round(num(line.qty)));
      const unitPrice = Math.round(num(line.price));
      const gross = unitPrice * qty;
      grossSubtotal += gross;

      const discValue = num(line.discValue);
      const itemDiscount = discountMode === 'item'
        ? (line.discType === 'percent'
          ? Math.round(gross * Math.min(100, discValue) / 100)
          : Math.min(gross, Math.round(discValue)))
        : 0;

      return { line, qty, unitPrice, gross, itemDiscount, allocatedTrxDiscount: 0 };
    });

    const totalItemDiscount = lineDetails.reduce((s, d) => s + d.itemDiscount, 0);
    let totalTrxDiscount = 0;

    if (discountMode === 'trx') {
      const val = num(trxDiscount.value);
      totalTrxDiscount = trxDiscount.type === 'percent'
        ? Math.round(grossSubtotal * Math.min(100, val) / 100)
        : Math.min(grossSubtotal, Math.round(val));

      let allocated = 0;
      lineDetails.forEach((d, idx) => {
        if (grossSubtotal === 0) d.allocatedTrxDiscount = 0;
        else if (idx === lineDetails.length - 1) d.allocatedTrxDiscount = Math.max(0, totalTrxDiscount - allocated);
        else {
          d.allocatedTrxDiscount = Math.round(totalTrxDiscount * (d.gross / grossSubtotal));
          allocated += d.allocatedTrxDiscount;
        }
      });
    }

    let totalCommission = 0;
    const computedLines = lineDetails.map(d => {
      const discount = d.itemDiscount + d.allocatedTrxDiscount;
      const net = Math.max(0, d.gross - discount);
      const rule = d.line.commissionRule || { type: 'percent', rate: 0, source: 'default' };
      const commissionAmount = rule.type === 'percent'
        ? Math.round(net * rule.rate / 100)
        : Math.round(rule.rate) * d.qty;

      totalCommission += commissionAmount;
      return {
        ...d.line,
        qty: d.qty,
        price: d.unitPrice,
        gross: d.gross,
        itemDiscount: d.itemDiscount,
        allocatedTrxDiscount: d.allocatedTrxDiscount,
        net,
        commissionRule: rule,
        commissionAmount
      };
    });

    const totalDiscount = totalItemDiscount + totalTrxDiscount;
    const salesTotal = Math.max(0, grossSubtotal - totalDiscount);
    const cleanTips = tips
      .map(t => ({ employeeId: t.employeeId, amount: Math.round(num(t.amount)) }))
      .filter(t => t.employeeId && t.amount > 0);
    const totalTips = cleanTips.reduce((s, t) => s + t.amount, 0);
    const grandTotal = salesTotal + totalTips;
    const missingEmployee = cart.some(l => l.kind === 'service' && !l.employeeId);

    return {
      lines: computedLines,
      grossSubtotal,
      totalDiscount,
      salesTotal,
      tips: cleanTips,
      totalTips,
      grandTotal,
      totalCommission,
      missingEmployee
    };
  }

  function commitSale(payload, role = 'cashier') {
    const {
      cart = [],
      discountMode = 'none',
      trxDiscount = { type: 'percent', value: 0 },
      customer = { name: '', phone: '' },
      tips = [],
      paymentMethod = 'Tunai',
      cashReceived = 0,
      proofDataUrl = '',
      proofName = '',
      note = ''
    } = payload || {};

    if (!cart.length) return { ok: false, error: 'Keranjang masih kosong.' };

    const totals = calculate({ cart, discountMode, trxDiscount, tips });
    if (totals.missingEmployee) return { ok: false, error: 'Lengkapi pegawai untuk semua layanan.' };
    if (!['Tunai', 'QRIS', 'Transfer'].includes(paymentMethod)) return { ok: false, error: 'Metode pembayaran tidak valid.' };

    const received = paymentMethod === 'Tunai' ? Math.round(num(cashReceived)) : totals.grandTotal;
    if (paymentMethod === 'Tunai' && received < totals.grandTotal) {
      return { ok: false, error: 'Uang diterima kurang dari total bayar.' };
    }

    const activeEmployees = employees.activeForCheckout();
    const empMap = new Map(activeEmployees.map(e => [String(e.id), e]));

    // Validate services & build product stock deduction lines
    const productQtyMap = new Map();
    for (const line of totals.lines) {
      const master = catalog.find(line.kind, line.itemId);
      if (!master || !master.active) {
        return { ok: false, error: `${line.name} sudah tidak aktif.` };
      }
      if (line.kind === 'product') {
        productQtyMap.set(line.itemId, (productQtyMap.get(line.itemId) || 0) + line.qty);
      }
    }

    let stockTx = null;
    if (productQtyMap.size > 0) {
      const stockLines = [...productQtyMap.entries()].map(([pid, qty]) => ({ pid, qty }));
      const res = stock.post('sale', { date: stock.dateKey(), lines: stockLines, note }, role);
      if (!res.ok) {
        const firstErr = res.errors?.global || Object.values(res.errors || {})[0] || 'Stok produk tidak mencukupi.';
        return { ok: false, error: firstErr };
      }
      stockTx = res.tx;
    }

    const costMap = new Map();
    if (stockTx) {
      stockTx.lines.forEach(sl => costMap.set(sl.pid, { costMicros: sl.cost, valueMicros: sl.value }));
    }

    const now = clock();
    const id = nextId(stock.dateKey());

    const sale = {
      id,
      date: stock.dateKey(),
      postedAt: now.toISOString(),
      actor: role === 'owner' ? 'Owner' : 'Kasir',
      status: 'completed',
      stockRef: stockTx ? stockTx.id : null,
      customer: {
        name: String(customer.name || '').trim(),
        phone: String(customer.phone || '').trim()
      },
      discountMode,
      trxDiscount: discountMode === 'trx' ? { ...trxDiscount } : null,
      grossSubtotal: totals.grossSubtotal,
      totalDiscount: totals.totalDiscount,
      salesTotal: totals.salesTotal,
      tips: totals.tips.map(t => ({
        employeeId: t.employeeId,
        employeeName: empMap.get(String(t.employeeId))?.name || '',
        amount: t.amount
      })),
      totalTips: totals.totalTips,
      grandTotal: totals.grandTotal,
      totalCommission: totals.totalCommission,
      paymentMethod,
      cashReceived: paymentMethod === 'Tunai' ? received : null,
      change: paymentMethod === 'Tunai' ? received - totals.grandTotal : 0,
      proof: (paymentMethod === 'QRIS' || paymentMethod === 'Transfer') && proofDataUrl
        ? { name: proofName || 'bukti-pembayaran', dataUrl: proofDataUrl }
        : null,
      items: totals.lines.map(l => ({
        itemId: l.itemId,
        kind: l.kind,
        name: l.name,
        masterPrice: l.masterPrice,
        price: l.price,
        qty: l.qty,
        gross: l.gross,
        discType: l.discValue > 0 && discountMode === 'item' ? l.discType : null,
        discValue: l.discValue > 0 && discountMode === 'item' ? l.discValue : 0,
        itemDiscount: l.itemDiscount,
        allocatedTrxDiscount: l.allocatedTrxDiscount,
        net: l.net,
        employeeId: l.employeeId || null,
        employeeName: l.employeeId ? (empMap.get(String(l.employeeId))?.name || '') : '',
        commissionRule: l.commissionRule,
        commissionAmount: l.commissionAmount,
        costSnapshot: l.kind === 'product' ? (costMap.get(l.itemId) || null) : null
      })),
      note: String(note || '').trim()
    };

    sales.unshift(sale);
    return { ok: true, sale };
  }

  const findSale = id => sales.find(s => s.id === id) || null;
  let dateLockCheck = null;

  function voidBlockReason(id, role = 'owner') {
    const s = findSale(id);
    if (!s) return 'Transaksi tidak ditemukan.';
    if (role !== 'owner') return 'Akses tidak diizinkan.';
    if (s.status !== 'completed') return 'Transaksi sudah dibatalkan.';
    if (dateLockCheck) {
      const lock = dateLockCheck(s.date);
      if (lock?.locked) {
        return `Transaksi tidak dapat dibatalkan karena sudah masuk periode penggajian final${lock.periodId ? ' (' + lock.periodId + ')' : ''}.`;
      }
    }
    if (s.stockRef && !stock.canVoid(s.stockRef, role)) {
      return 'Transaksi tidak dapat dibatalkan karena sudah terdapat pergerakan stok berikutnya pada produk dalam transaksi ini.';
    }
    return null;
  }

  function canVoid(id, role = 'owner') {
    return voidBlockReason(id, role) === null;
  }

  function voidSale(id, reason, role = 'owner') {
    const err = voidBlockReason(id, role);
    if (err) return { ok: false, error: err };
    const s = findSale(id);
    const text = String(reason ?? '').trim();
    if (!text) return { ok: false, error: 'Alasan pembatalan wajib diisi.' };
    if (s.stockRef) {
      const res = stock.voidTransaction(s.stockRef, text, role);
      if (!res.ok) return { ok: false, error: res.error };
    }
    Object.assign(s, { status: 'voided', voidReason: text, voidedAt: clock().toISOString(), voidedBy: 'Owner' });
    return { ok: true, sale: s };
  }

  // Demo history (service-only, no stock effect) so the Transaksi list is not empty.
  function seed() {
    const mk = (ago, n, time, items, opt = {}) => {
      const { method = 'Tunai', cash = null, customer = { name: '', phone: '' }, tips = [], discount = 0, voided = false, actor = 'Kasir' } = opt;
      const date = stock.dateKey(new Date(clock().getTime() - ago * 86400000));
      const empName = id => employees.list ? (employees.list().find(e => e.id === id)?.name || '') : '';
      const gross = items.reduce((s, [, , price]) => s + price, 0);
      let allocated = 0;
      const lines = items.map(([itemId, employeeId, price], i) => {
        const item = catalog.find('service', itemId);
        const alloc = i === items.length - 1 ? discount - allocated : Math.round(discount * price / gross);
        allocated += alloc;
        const net = price - alloc;
        const rule = resolveCommissionRule('service', item);
        return {
          itemId, kind: 'service', name: item.name, masterPrice: item.price, price, qty: 1, gross: price,
          discType: null, discValue: 0, itemDiscount: 0, allocatedTrxDiscount: alloc, net,
          employeeId, employeeName: empName(employeeId), commissionRule: rule,
          commissionAmount: rule.type === 'fixed' ? rule.rate : Math.round(net * rule.rate / 100),
          costSnapshot: null
        };
      });
      const salesTotal = gross - discount;
      const totalTips = tips.reduce((s, t) => s + t.amount, 0);
      const grandTotal = salesTotal + totalTips;
      const received = method === 'Tunai' ? (cash ?? grandTotal) : null;
      const sale = {
        id: `TRX-${date.replaceAll('-', '')}-${String(n).padStart(3, '0')}`,
        date, postedAt: new Date(`${date}T${time}:00+07:00`).toISOString(), actor, status: 'completed', stockRef: null,
        customer, discountMode: discount ? 'trx' : 'none', trxDiscount: discount ? { type: 'fixed', value: discount } : null,
        grossSubtotal: gross, totalDiscount: discount, salesTotal,
        tips: tips.map(t => ({ ...t, employeeName: empName(t.employeeId) })), totalTips, grandTotal,
        totalCommission: lines.reduce((s, l) => s + l.commissionAmount, 0),
        paymentMethod: method, cashReceived: received, change: received === null ? 0 : received - grandTotal,
        proof: null, items: lines, note: ''
      };
      if (voided) Object.assign(sale, { status: 'voided', voidReason: 'Salah input layanan', voidedAt: new Date(`${date}T18:00:00+07:00`).toISOString(), voidedBy: 'Owner' });
      seqByDate.set(date, Math.max(seqByDate.get(date) || 0, n));
      sales.push(sale);
    };
    mk(3, 1, '10:15', [[1, 1, 50000]], { cash: 50000 });
    mk(3, 2, '13:40', [[3, 3, 150000]], { method: 'QRIS', customer: { name: 'Rizky', phone: '081300000001' } });
    mk(2, 1, '09:30', [[1, 2, 50000], [4, 3, 100000]], { method: 'Transfer', discount: 15000, tips: [{ employeeId: 3, amount: 10000 }] });
    mk(1, 1, '11:05', [[2, 1, 35000]], { cash: 50000, customer: { name: 'Bu Sari', phone: '' } });
    mk(1, 2, '15:20', [[1, 1, 50000]], { voided: true });
    mk(0, 1, '10:00', [[1, 1, 50000], [2, 2, 35000]], { cash: 100000, tips: [{ employeeId: 1, amount: 5000 }], actor: 'Owner' });
    sales.sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  }
  if (seedDemo) seed();

  return {
    resolveCommissionRule,
    calculate,
    commitSale,
    canVoid,
    voidBlockReason,
    voidSale,
    setDateLockCheck: fn => { dateLockCheck = fn; },
    list: () => [...sales],
    find: findSale
  };
}

export const posStore = createPosStore({ seedDemo: true });
