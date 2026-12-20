import assert from 'node:assert/strict';
import { computeDashboardMetrics } from '../pages/dashboard.js';
import { createEmployeeStore } from '../services/employee-store.js';
import { createStockEngine } from '../services/stock-engine.js';
import { createPosStore } from '../services/pos-store.js';
import { createPayrollStore } from '../services/payroll-store.js';
import { createSettingsStore } from '../services/settings-store.js';
import { catalogStore } from '../services/catalog-store.js';

const results = [];
const check = (name, fn) => { fn(); results.push(name); };
const now = () => new Date('2026-12-20T04:00:00Z');

function setup() {
  const settings = createSettingsStore();
  const employees = createEmployeeStore();
  const stock = createStockEngine(() => catalogStore.list('product'), now, true);
  const pos = createPosStore({ employees, stock, clock: now, seedDemo: true });
  const payroll = createPayrollStore({ employees, pos, stock, settings, clock: now, seedDemo: true });
  return { settings, employees, stock, pos, payroll };
}

check('hari ini: hanya menghitung transaksi Tercatat hari ini dan blok waktu', () => {
  const { pos, stock, payroll } = setup();
  const m = computeDashboardMetrics({ pos, stock, payroll, period: 'today', today: '2026-12-20' });
  assert.equal(m.rangeValid, true);
  assert.equal(m.trxCount, 1);
  assert.equal(m.revenue, 85000); // Haircut 50k + Kids Haircut 35k (tips 5k excluded from salesTotal)
  assert.equal(m.totalTips, 5000);
  assert.equal(m.totalCommission, 25500);
  assert.equal(m.serviceSales, 85000);
  assert.equal(m.productSales, 0);
  assert.equal(m.byMethod.Tunai, 90000); // grandTotal includes tips
  assert.equal(m.buckets.length, 4);
  assert.equal(m.buckets[0].total, 85000); // 10:00 WIB -> Pagi
});

check('bulan ini: mengecualikan transaksi Dibatalkan, menghitung laba kotor (incl. komisi) & top items/pegawai', () => {
  const { pos, stock, payroll } = setup();
  const m = computeDashboardMetrics({ pos, stock, payroll, period: 'month', today: '2026-12-20' });
  assert.equal(m.trxCount, 5); // 6 seed - 1 voided
  assert.equal(m.usageCost, 28000); // 1 seeded usage OPS-000001 on 2026-12-12
  assert.equal(m.grossProfit, m.revenue - m.cogs - m.usageCost - m.totalCommission);
  assert.ok(m.topItems.length > 0 && m.topItems.length <= 5);
  assert.ok(m.topEmployees.length > 0 && m.topEmployees.length <= 5);
  assert.ok(m.topItems[0].total >= m.topItems[m.topItems.length - 1].total);
});

check('penggajian belum dibayar mengikuti periode Final / Dibayar sebagian', () => {
  const { pos, stock, payroll } = setup();
  const m0 = computeDashboardMetrics({ pos, stock, payroll, period: 'month', today: '2026-12-20' });
  assert.equal(m0.unpaidPayroll, 0); // November seed is Lunas
  const d = payroll.createDraft({ month: '2026-12' });
  assert.equal(d.ok, true);
  payroll.finalize(d.period.id);
  const m1 = computeDashboardMetrics({ pos, stock, payroll, period: 'month', today: '2026-12-20' });
  assert.ok(m1.unpaidPayroll > 0);
  assert.equal(m1.unpaidEmployees, d.period.employeeCount);
});

check('rentang tanggal tidak valid terdeteksi dengan aman', () => {
  const { pos, stock, payroll } = setup();
  const m = computeDashboardMetrics({ pos, stock, payroll, period: 'custom', from: '2026-12-20', to: '2026-12-10', today: '2026-12-20' });
  assert.equal(m.rangeValid, false);
});

console.log(results.map(r => 'PASS ' + r).join('\n'));
