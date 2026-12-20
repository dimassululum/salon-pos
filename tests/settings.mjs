import assert from 'node:assert/strict';
import { createSettingsStore } from '../services/settings-store.js';
import { createEmployeeStore } from '../services/employee-store.js';
import { createStockEngine } from '../services/stock-engine.js';
import { createPosStore } from '../services/pos-store.js';
import { createPayrollStore } from '../services/payroll-store.js';
import { catalogStore } from '../services/catalog-store.js';

const results = [];
const check = (name, fn) => { fn(); results.push(name); };

check('profil usaha: nama wajib, simpan profil & logo, hanya owner', () => {
  const s = createSettingsStore();
  assert.equal(s.saveProfile({ name: '   ' }).ok, false);
  assert.equal(s.saveProfile({ name: 'Baru' }, 'cashier').ok, false);
  const r = s.saveProfile({ name: 'Barbershop Jaya', address: 'Jl. Merdeka', phone: '08111', receiptFooter: 'Sampai jumpa', logoDataUrl: 'data:image/png;base64,AA==', logoName: 'logo.png' });
  assert.equal(r.ok, true);
  assert.equal(s.getProfile().name, 'Barbershop Jaya');
  assert.equal(s.getProfile().logoName, 'logo.png');
});

check('komisi default: mendukung % dan Rp dengan validasi batas', () => {
  const s = createSettingsStore();
  assert.equal(s.saveCommissions({ service: { type: 'percent', rate: 120 }, product: { type: 'percent', rate: 5 } }).ok, false);
  assert.equal(s.saveCommissions({ service: { type: 'fixed', rate: 10.5 }, product: { type: 'percent', rate: 5 } }).ok, false);
  const r = s.saveCommissions({ service: { type: 'fixed', rate: 15000 }, product: { type: 'percent', rate: 10 } });
  assert.equal(r.ok, true);
  assert.deepEqual(s.defaultCommission('service'), { type: 'fixed', rate: 15000 });
  assert.deepEqual(s.defaultCommission('product'), { type: 'percent', rate: 10 });
});

check('periode penggajian: terkunci saat ada Draft aktif, terbuka setelah Draft dihapus', () => {
  const now = () => new Date('2026-12-20T04:00:00Z');
  const settings = createSettingsStore();
  const employees = createEmployeeStore();
  const stock = createStockEngine(() => catalogStore.list('product'), now, false);
  const pos = createPosStore({ employees, stock, clock: now, seedDemo: false });
  const payroll = createPayrollStore({ employees, pos, stock, settings, clock: now, seedDemo: false });

  assert.equal(settings.savePayrollPeriodType('weekly').ok, true);
  assert.equal(payroll.periodType(), 'weekly');
  assert.equal(settings.savePayrollPeriodType('monthly').ok, true);

  const d = payroll.createDraft({ month: '2026-12' });
  assert.equal(d.ok, true, d.error);
  assert.equal(settings.hasActiveDraft(), true);
  assert.equal(settings.savePayrollPeriodType('biweekly').ok, false);

  assert.equal(payroll.deleteDraft(d.period.id).ok, true);
  assert.equal(settings.savePayrollPeriodType('biweekly').ok, true);
  assert.equal(payroll.periodType(), 'biweekly');
});

check('pengguna & akses: tambah/edit kasir unik, owner tidak bisa dinonaktifkan, simulasi role', () => {
  const s = createSettingsStore();
  assert.equal(s.setUserActive(1, false).ok, false);
  assert.equal(s.saveUser(1, { name: 'X', username: 'x' }).ok, false);
  const dup = s.saveUser(null, { name: 'Duplikat', username: 'KASIR@studiobarbershop.id' });
  assert.equal(dup.ok, false);
  const add = s.saveUser(null, { name: 'Kasir 2', username: 'kasir2@studiobarbershop.id' });
  assert.equal(add.ok, true);
  assert.equal(s.setUserActive(add.user.id, false).ok, true);
  assert.equal(s.listUsers().find(u => u.id === add.user.id).active, false);
  assert.equal(s.setRole('cashier'), true);
  assert.equal(s.getRole(), 'cashier');
  assert.equal(s.setRole('owner'), true);
});

console.log(results.map(r => 'PASS ' + r).join('\n'));
