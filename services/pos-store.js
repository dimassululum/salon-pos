import { catalogStore } from './catalog-store.js';
import { employeeStore } from './employee-store.js';
import { stockEngine } from './stock-engine.js';

export function createPosStore({
  catalog = catalogStore,
  employees = employeeStore,
  stock = stockEngine,
  clock = () => new Date()
} = {}) {
  const sales = [];
  let seq = 1;

  const num = v => Math.max(0, Number(v) || 0);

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
    const dateCompact = stock.dateKey().replaceAll('-', '');
    const id = `TRX-${dateCompact}-${String(seq++).padStart(4, '0')}`;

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

  return {
    resolveCommissionRule,
    calculate,
    commitSale,
    list: () => [...sales],
    find: id => sales.find(s => s.id === id) || null
  };
}

export const posStore = createPosStore();
