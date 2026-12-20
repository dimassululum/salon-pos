import { E, rp } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { B } from '../components/actions.js';
import { F } from '../components/forms.js';
import { notification } from '../components/feedback.js';
import { heroStat, cardSection } from '../components/list-kit.js';
import { posStore } from '../services/pos-store.js';
import { stockEngine } from '../services/stock-engine.js';
import { payrollStore } from '../services/payroll-store.js';
import { settingsStore } from '../services/settings-store.js';

export function computeDashboardMetrics({
  pos = posStore,
  stock = stockEngine,
  payroll = payrollStore,
  period = 'today',
  from = '',
  to = '',
  today = stockEngine.dateKey()
} = {}) {
  const shiftDays = (iso, delta) => {
    const dt = new Date(iso + 'T00:00:00Z');
    dt.setUTCDate(dt.getUTCDate() + delta);
    return dt.toISOString().slice(0, 10);
  };

  let start = today, end = today;
  if (period === '7d') { start = shiftDays(today, -6); end = today; }
  else if (period === 'month') { start = today.slice(0, 7) + '-01'; end = today; }
  else if (period === 'custom') { start = from; end = to; }

  const rangeValid = Boolean(start && end && start <= end);
  if (!rangeValid) return { rangeValid: false, start, end };

  const sales = pos.list().filter(s => s.status === 'completed' && s.date >= start && s.date <= end);
  const revenue = sales.reduce((sum, s) => sum + (s.salesTotal ?? s.grandTotal ?? 0), 0);
  const totalTips = sales.reduce((sum, s) => sum + (s.totalTips || 0), 0);
  const totalCommission = sales.reduce((sum, s) => sum + (s.totalCommission || 0), 0);
  const trxCount = sales.length;
  const avgTrx = trxCount ? Math.round(revenue / trxCount) : 0;

  const byMethod = { Tunai: 0, QRIS: 0, Transfer: 0 };
  let totalReceived = 0;
  for (const s of sales) {
    const amt = s.grandTotal ?? s.salesTotal ?? 0;
    if (Object.prototype.hasOwnProperty.call(byMethod, s.paymentMethod)) byMethod[s.paymentMethod] += amt;
    totalReceived += amt;
  }

  let cogsMicros = 0n;
  let serviceSales = 0;
  let productSales = 0;
  let serviceQty = 0;
  let productQty = 0;
  const itemMap = new Map();
  const empMap = new Map();

  for (const s of sales) {
    for (const item of s.items || []) {
      const qty = item.qty || 1;
      const net = item.net || 0;
      if (item.kind === 'product') {
        productSales += net;
        productQty += qty;
        if (item.costSnapshot && typeof item.costSnapshot.valueMicros === 'bigint') {
          cogsMicros += item.costSnapshot.valueMicros;
        }
      } else {
        serviceSales += net;
        serviceQty += qty;
      }

      const iKey = `${item.kind}:${item.itemId}:${item.name}`;
      const curI = itemMap.get(iKey) || { name: item.name, kind: item.kind, qty: 0, total: 0 };
      curI.qty += qty;
      curI.total += net;
      itemMap.set(iKey, curI);

      if (item.employeeId && item.employeeName) {
        const curE = empMap.get(item.employeeId) || { id: item.employeeId, name: item.employeeName, count: 0, total: 0 };
        curE.count += qty;
        curE.total += net;
        empMap.set(item.employeeId, curE);
      }
    }
  }

  const usages = stock.list('usage').filter(u => !u.voided && u.date >= start && u.date <= end);
  let usageMicros = 0n;
  for (const u of usages) {
    for (const l of u.lines || []) usageMicros += typeof l.value === 'bigint' ? l.value : 0n;
  }

  const cogs = Math.round(Number(cogsMicros) / 1e6);
  const usageCost = Math.round(Number(usageMicros) / 1e6);
  const grossProfit = revenue - cogs - usageCost - totalCommission;

  const unpaidPeriods = payroll.list('owner').filter(p => ['final', 'partial'].includes(p.status));
  const unpaidPayroll = unpaidPeriods.reduce((sum, p) => sum + Math.max(0, p.totalAmount - p.paidAmount), 0);
  const unpaidEmployees = unpaidPeriods.reduce((sum, p) => sum + Math.max(0, p.employeeCount - p.paidCount), 0);

  // Trend buckets (covers full selected range without 45-day truncation)
  let buckets = [];
  if (period === 'today') {
    const slots = [
      { key: 'pagi', label: 'Pagi', shortLabel: 'Pagi', total: 0 },
      { key: 'siang', label: 'Siang', shortLabel: 'Siang', total: 0 },
      { key: 'sore', label: 'Sore', shortLabel: 'Sore', total: 0 },
      { key: 'malam', label: 'Malam', shortLabel: 'Malam', total: 0 }
    ];
    for (const s of sales) {
      const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(new Date(s.postedAt)));
      const idx = hour < 12 ? 0 : hour < 15 ? 1 : hour < 18 ? 2 : 3;
      slots[idx].total += s.salesTotal ?? s.grandTotal ?? 0;
    }
    buckets = slots;
  } else {
    const dayTotals = new Map();
    for (const s of sales) {
      dayTotals.set(s.date, (dayTotals.get(s.date) || 0) + (s.salesTotal ?? s.grandTotal ?? 0));
    }
    const days = [];
    let cur = start;
    while (cur <= end && days.length < 3660) {
      days.push(cur);
      cur = shiftDays(cur, 1);
    }
    if (days.length <= 10) {
      buckets = days.map(d => ({
        key: d,
        label: stock.formatDate(d),
        shortLabel: d.slice(8, 10),
        total: dayTotals.get(d) || 0
      }));
    } else if (days.length <= 90) {
      const step = Math.ceil(days.length / 7);
      for (let i = 0; i < days.length; i += step) {
        const slice = days.slice(i, i + step);
        const sum = slice.reduce((acc, d) => acc + (dayTotals.get(d) || 0), 0);
        const lbl = slice.length === 1 ? slice[0].slice(8, 10) : `${slice[0].slice(8, 10)}–${slice[slice.length - 1].slice(8, 10)}`;
        buckets.push({ key: slice[0], label: `${stock.formatDate(slice[0])} – ${stock.formatDate(slice[slice.length - 1])}`, shortLabel: lbl, total: sum });
      }
    } else {
      // Group by YYYY-MM for multi-month ranges
      const monthMap = new Map();
      for (const d of days) {
        const ym = d.slice(0, 7);
        monthMap.set(ym, (monthMap.get(ym) || 0) + (dayTotals.get(d) || 0));
      }
      const mFmt = new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' });
      for (const [ym, sum] of monthMap.entries()) {
        const lbl = mFmt.format(new Date(ym + '-01T00:00:00Z'));
        buckets.push({ key: ym, label: ym, shortLabel: lbl, total: sum });
      }
    }
  }

  const topItems = [...itemMap.values()].sort((a, b) => b.total - a.total || b.qty - a.qty).slice(0, 5);
  const topEmployees = [...empMap.values()].sort((a, b) => b.total - a.total || b.count - a.count).slice(0, 5);

  return {
    rangeValid: true,
    start,
    end,
    revenue,
    totalTips,
    totalCommission,
    trxCount,
    avgTrx,
    byMethod,
    totalReceived,
    serviceSales,
    productSales,
    serviceQty,
    productQty,
    cogs,
    usageCost,
    grossProfit,
    unpaidPayroll,
    unpaidEmployees,
    buckets,
    topItems,
    topEmployees
  };
}

export function createDashboardPage(root, onView, isActive, onNavigate = () => {}) {
  const todayISO = () => stockEngine.dateKey();
  const fmtDate = s => stockEngine.formatDate(s);
  let period = 'today'; // 'today' | '7d' | 'month' | 'custom'
  let from = todayISO().slice(0, 7) + '-01';
  let to = todayISO();

  const PERIODS = [
    ['today', 'Hari ini'],
    ['7d', '7 Hari'],
    ['month', 'Bulan ini'],
    ['custom', 'Rentang']
  ];
  const periodLabel = () => PERIODS.find(p => p[0] === period)?.[1]?.toLowerCase() || '';

  const shell = html => {
    root.innerHTML = html;
    onView('list');
  };

  function compactRp(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '').replace('.', ',') + 'jt';
    if (n >= 1000) return Math.round(n / 1000) + 'rb';
    return String(n);
  }

  function chartCard(m) {
    const max = Math.max(0, ...m.buckets.map(b => b.total));
    if (max === 0) {
      return cardSection('Tren Penjualan', `<div class="dash-empty-inline muted">Belum ada penjualan pada periode ini.</div>`, 'dash-card');
    }
    const bars = m.buckets.map(b => {
      const pct = b.total > 0 ? Math.max(8, Math.round((b.total / max) * 100)) : 0;
      const tip = `${b.label}: ${rp(b.total)}`;
      return `<div class="dash-bar-col" title="${E(tip)}"><div class="dash-bar-val">${b.total > 0 ? E(compactRp(b.total)) : ''}</div><div class="dash-bar-track"><div class="dash-bar-fill ${b.total > 0 ? '' : 'is-zero'}" style="height:${b.total > 0 ? pct + '%' : '4px'}"></div></div><div class="dash-bar-lbl">${E(b.shortLabel || b.label)}</div></div>`;
    }).join('');
    return cardSection('Tren Penjualan', `<div class="dash-chart">${bars}</div>`, 'dash-card');
  }

  function mixCard(m) {
    const total = m.serviceSales + m.productSales;
    if (total === 0) {
      return cardSection('Komposisi Penjualan', `<div class="dash-empty-inline muted">Belum ada item terjual pada periode ini.</div>`, 'dash-card');
    }
    const svcPct = Math.round((m.serviceSales / total) * 100);
    const prdPct = 100 - svcPct;
    const bar = `<div class="dash-mix-bar"><i class="svc" style="width:${svcPct}%"></i><i class="prd" style="width:${prdPct}%"></i></div>`;
    const rows = `<div class="dash-mix-rows"><div class="dash-mix-row"><div class="dash-mix-lbl"><span class="dash-dot svc"></span><div><strong>Layanan</strong><div class="muted">${m.serviceQty} item · ${svcPct}%</div></div></div><strong>${rp(m.serviceSales)}</strong></div><div class="dash-mix-row"><div class="dash-mix-lbl"><span class="dash-dot prd"></span><div><strong>Produk</strong><div class="muted">${m.productQty} item · ${prdPct}%</div></div></div><strong>${rp(m.productSales)}</strong></div></div>`;
    return cardSection('Komposisi Penjualan', bar + rows, 'dash-card');
  }

  function rankCard(title, items, subFn, emptyMsg) {
    if (!items.length) return cardSection(title, `<div class="dash-empty-inline muted">${E(emptyMsg)}</div>`, 'dash-card');
    const max = Math.max(1, items[0].total);
    const rows = items.map((x, idx) => `<div class="dash-rank-row"><div class="dash-rank-head"><span class="dash-rank-name"><span class="dash-rank-num">${idx + 1}</span>${E(x.name)}</span><strong>${rp(x.total)}</strong></div><div class="dash-rank-meta"><span class="muted">${E(subFn(x))}</span></div><div class="dash-rank-bar"><i style="width:${Math.max(6, Math.round(x.total / max * 100))}%"></i></div></div>`).join('');
    return cardSection(title, `<div class="dash-rank-list">${rows}</div>`, 'dash-card');
  }

  function render() {
    const role = settingsStore.getRole();
    const isOwner = role === 'owner';
    const m = computeDashboardMetrics({ period, from, to, today: todayISO() });

    const periodChips = `<div class="dash-periods" role="group" aria-label="Filter periode">${PERIODS.map(([v, l]) => `<button type="button" class="lk-opt ${period === v ? 'on' : ''}" data-a="dash-period" data-v="${v}" aria-pressed="${period === v}">${E(l)}</button>`).join('')}</div>`;
    const rangeRow = period === 'custom' ? `<div class="two dash-range">${F('Dari', 'dash-from', from, 'date', `max="${todayISO()}"`)}${F('Sampai', 'dash-to', to, 'date', `min="${E(from)}" max="${todayISO()}"`)}</div>` : '';
    const dateSub = m.rangeValid
      ? (m.start === m.end ? fmtDate(m.start) : `${fmtDate(m.start)} – ${fmtDate(m.end)}`)
      : 'Pilih rentang tanggal';

    if (!m.rangeValid) {
      shell(`<div class="dash-wrap"><div class="dash-head"><div><h1 class="route-title dash-title">Beranda</h1><div class="muted">${E(dateSub)}</div></div>${periodChips}</div>${rangeRow}${notification('error', 'Pilih tanggal awal dan akhir yang valid.', 'Rentang tanggal tidak valid')}</div>`);
      return;
    }

    const minis = ['Tunai', 'QRIS', 'Transfer'].map(k => ({
      label: k,
      value: rp(m.byMethod[k]),
      pct: m.totalReceived ? Math.round((m.byMethod[k] / m.totalReceived) * 100) : 0
    }));
    const subParts = m.trxCount
      ? [`${m.trxCount} transaksi`, `Rata-rata ${rp(m.avgTrx)}`, ...(m.totalTips > 0 ? [`Tips ${rp(m.totalTips)}`] : [])]
      : ['Belum ada transaksi tercatat'];

    const hero = heroStat({
      label: `Total penjualan · ${periodLabel()}`,
      total: rp(m.revenue),
      sub: subParts.join(' · '),
      minis
    });

    if (!isOwner) {
      const quick = `<div class="dash-quick">${B('dash-go', I('plus', 16) + ' Buka Kasir', 'primary', 'data-to="cashier"')}${B('dash-go', I('receipt', 16) + ' Lihat Transaksi', '', 'data-to="transactions"')}</div>`;
      shell(`<div class="dash-wrap"><div class="dash-head"><div><h1 class="route-title dash-title">Beranda</h1><div class="muted">${E(dateSub)} · Mode Kasir</div></div>${periodChips}</div>${rangeRow}${hero}${quick}</div>`);
      return;
    }

    const profitSub = `HPP ${rp(m.cogs)} · Operasional ${rp(m.usageCost)} · Komisi ${rp(m.totalCommission)}`;
    const payrollSub = m.unpaidEmployees > 0 ? `Saat ini · ${m.unpaidEmployees} pegawai belum dibayar` : 'Saat ini · semua periode final lunas';
    const kpiStack = `<div class="dash-kpis"><div class="dash-kpi"><span class="muted">Estimasi laba kotor</span><strong class="${m.grossProfit < 0 ? 'red' : ''}">${rp(m.grossProfit)}</strong><span class="muted dash-kpi-sub">${E(profitSub)}</span></div><button type="button" class="dash-kpi is-link" data-a="dash-go" data-to="payroll"><span class="muted">Penggajian belum dibayar</span><strong>${rp(m.unpaidPayroll)}</strong><span class="muted dash-kpi-sub">${E(payrollSub)}</span></button></div>`;

    const emptyHint = m.trxCount === 0 && period === 'today'
      ? `<div class="dash-hint-row">${B('dash-period', 'Lihat Bulan Ini', 'sm', 'data-v="month"')}${B('dash-go', I('plus', 15) + ' Catat Transaksi', 'sm primary', 'data-to="cashier"')}</div>`
      : '';

    const topRow = `<div class="dash-top">${hero}${kpiStack}</div>`;
    const midRow = `<div class="dash-mid">${chartCard(m)}${mixCard(m)}</div>`;
    const perfGrid = `<div class="dash-perf">${rankCard('Layanan & Produk Terlaris', m.topItems, x => `${x.qty} terjual · ${x.kind === 'product' ? 'Produk' : 'Layanan'}`, 'Belum ada item terjual.')}${rankCard('Kontribusi Pegawai', m.topEmployees, x => `${x.count} item dikerjakan`, 'Belum ada kontribusi pegawai.')}</div>`;

    shell(`<div class="dash-wrap"><div class="dash-head"><div><h1 class="route-title dash-title">Beranda</h1><div class="muted">${E(dateSub)}</div></div>${periodChips}</div>${rangeRow}${topRow}${emptyHint}${midRow}${perfGrid}</div>`);
  }

  root.addEventListener('click', ev => {
    if (!isActive()) return;
    const b = ev.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'dash-period') { period = b.dataset.v; render(); return; }
    if (a === 'dash-go') { onNavigate(b.dataset.to); }
  });

  root.addEventListener('change', ev => {
    if (!isActive()) return;
    const t = ev.target;
    if (t.name === 'dash-from') { from = t.value; render(); }
    if (t.name === 'dash-to') { to = t.value; render(); }
  });

  return {
    open() { render(); },
    render,
    view: () => 'list'
  };
}
