import assert from 'node:assert/strict';
import { computeDashboardMetrics } from '../pages/dashboard.js';
import { createEmployeeStore } from '../services/employee-store.js';
import { createStockEngine } from '../services/stock-engine.js';
import { createPosStore } from '../services/pos-store.js';
import { catalogStore } from '../services/catalog-store.js';

const results = [];
const check = (name, fn) => { fn(); results.push(name); };
const now = () => new Date('2026-12-20T04:00:00Z');

function setup() {
  const employees = createEmployeeStore();
  const stock = createStockEngine(() => catalogStore.list('product'), now, true);
  const pos = createPosStore({ employees, stock, clock: now, seedDemo: true });
  return { employees, stock, pos };
}

check('hari ini: total penjualan identik dengan Tunai+QRIS+Transfer dan memakai slot 2 jam (09-21)', () => {
  const { pos, stock } = setup();
  const m = computeDashboardMetrics({ pos, stock, period: 'today', today: '2026-12-20' });
  assert.equal(m.rangeValid, true);
  assert.equal(m.trxCount, 1);
  assert.equal(m.totalSales, 90000);
  assert.equal(m.byMethod.Tunai + m.byMethod.QRIS + m.byMethod.Transfer, m.totalSales);
  assert.equal(m.totalTips, 5000);
  assert.equal(m.serviceSales, 85000);
  assert.equal(m.productSales, 0);
  assert.equal(m.buckets.length, 6);
  assert.equal(m.buckets[0].shortLabel, '09–11');
  assert.equal(m.buckets[0].total, 90000); // 10:00 WIB -> slot 09–11
});

check('bulan ini: mengecualikan transaksi Dibatalkan dan mengurutkan top item & pegawai', () => {
  const { pos, stock } = setup();
  const m = computeDashboardMetrics({ pos, stock, period: 'month', today: '2026-12-20' });
  assert.equal(m.trxCount, 5); // 6 seed - 1 voided
  assert.equal(m.byMethod.Tunai + m.byMethod.QRIS + m.byMethod.Transfer, m.totalSales);
  assert.ok(m.topItems.length > 0 && m.topItems.length <= 5);
  assert.ok(m.topEmployees.length > 0 && m.topEmployees.length <= 5);
  assert.ok(m.topItems[0].total >= m.topItems[m.topItems.length - 1].total);
});

check('rentang tanggal tidak valid terdeteksi dengan aman', () => {
  const { pos, stock } = setup();
  const m = computeDashboardMetrics({ pos, stock, period: 'custom', from: '2026-12-20', to: '2026-12-10', today: '2026-12-20' });
  assert.equal(m.rangeValid, false);
});

console.log(results.map(r => 'PASS ' + r).join('\n'));
