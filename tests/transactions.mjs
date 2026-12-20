import assert from 'node:assert/strict';
import { createPosStore } from '../services/pos-store.js';
import { createStockEngine } from '../services/stock-engine.js';
import { catalogStore } from '../services/catalog-store.js';
import { employeeStore } from '../services/employee-store.js';

const results = [];
const check = (name, fn) => { fn(); results.push(name); };
const now = () => new Date('2026-12-20T04:00:00Z');
const make = () => {
  const stock = createStockEngine(() => catalogStore.list('product'), now, false);
  const store = createPosStore({ stock, clock: now, seedDemo: true });
  return { stock, store };
};
const cartService = { kind: 'service', itemId: 1, qty: 1, employeeId: 1, price: 50000, masterPrice: 50000, discType: 'percent', discValue: 0, commissionRule: { type: 'percent', rate: 30 } };

check('seed data tidak kosong dan terurut terbaru', () => {
  const { store } = make(); const l = store.list();
  assert.ok(l.length >= 5);
  for (let i = 1; i < l.length; i++) assert.ok(l[i - 1].postedAt >= l[i].postedAt);
  assert.ok(l.some(s => s.status === 'voided'));
});
check('nomor transaksi harian 3 digit melanjutkan seed', () => {
  const { store } = make();
  const r = store.commitSale({ cart: [{ ...cartService, lineId: 1 }], paymentMethod: 'Tunai', cashReceived: 50000 }, 'cashier');
  assert.equal(r.ok, true, r.error);
  assert.equal(r.sale.id, 'TRX-20261220-002');
});
check('void: hanya owner, alasan wajib, tidak bisa dua kali', () => {
  const { store } = make();
  const id = store.list().find(s => s.status === 'completed').id;
  assert.equal(store.voidSale(id, 'x', 'cashier').ok, false);
  assert.equal(store.voidSale(id, '  ', 'owner').ok, false);
  assert.equal(store.voidSale(id, 'salah', 'owner').ok, true);
  assert.equal(store.find(id).status, 'voided');
  assert.equal(store.find(id).voidReason, 'salah');
  assert.equal(store.voidSale(id, 'lagi', 'owner').ok, false);
  assert.equal(store.canVoid(id), false);
});
check('void transaksi produk mengembalikan stok; diblokir jika ada pergerakan berikutnya', () => {
  const { store, stock } = make();
  const p = catalogStore.find('product', 13), before = p.stock;
  const item = { kind: 'product', itemId: 13, qty: 2, employeeId: null, price: 35000, masterPrice: 35000, discType: 'percent', discValue: 0, commissionRule: { type: 'percent', rate: 5 } };
  const a = store.commitSale({ cart: [{ ...item, lineId: 1 }], paymentMethod: 'QRIS' }, 'cashier');
  assert.equal(a.ok, true, a.error);
  assert.equal(p.stock, before - 2);
  const b = store.commitSale({ cart: [{ ...item, lineId: 1 }], paymentMethod: 'QRIS' }, 'cashier');
  assert.equal(b.ok, true, b.error);
  assert.equal(store.canVoid(a.sale.id), false);
  assert.equal(store.voidSale(a.sale.id, 'salah', 'owner').ok, false);
  assert.equal(store.find(a.sale.id).status, 'completed');
  assert.equal(store.voidSale(b.sale.id, 'salah', 'owner').ok, true);
  assert.equal(p.stock, before - 2);
  assert.ok(p.history.some(h => h.type.startsWith('Pembatalan')));
  const c = store.commitSale({ cart: [{ ...item, lineId: 1 }], paymentMethod: 'Transfer' }, 'cashier');
  assert.equal(store.voidSale(c.sale.id, 'salah', 'owner').ok, true);
  assert.equal(p.stock, before - 2);
});
console.log(results.map(r => 'PASS ' + r).join('\n'));
