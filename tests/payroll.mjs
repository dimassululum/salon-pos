import assert from 'node:assert/strict';
import { createEmployeeStore } from '../services/employee-store.js';
import { createStockEngine } from '../services/stock-engine.js';
import { createPosStore } from '../services/pos-store.js';
import { createPayrollStore } from '../services/payroll-store.js';
import { catalogStore } from '../services/catalog-store.js';

const results = [];
const check = (name, fn) => { fn(); results.push(name); };
const now = () => new Date('2026-12-20T04:00:00Z');

function setup(seedDemo = false) {
  const employees = createEmployeeStore();
  const stock = createStockEngine(() => catalogStore.list('product'), now, false);
  const pos = createPosStore({ employees, stock, clock: now, seedDemo: true });
  const payroll = createPayrollStore({ employees, pos, stock, clock: now, seedDemo });
  return { employees, stock, pos, payroll };
}

check('hanya owner yang dapat mengakses dan mengelola penggajian', () => {
  const { payroll } = setup(true);
  assert.equal(payroll.list('cashier').length, 0);
  assert.equal(payroll.createDraft({ periodType: 'monthly', startDate: '2026-12-01', endDate: '2026-12-31' }, 'cashier').ok, false);
  assert.ok(payroll.list('owner').length >= 1);
});

check('buat draft menarik komisi & tips transaksi Tercatat dan cegah overlap', () => {
  const { payroll } = setup(true);
  const r = payroll.createDraft({ periodType: 'monthly', startDate: '2026-12-01', endDate: '2026-12-31' });
  assert.equal(r.ok, true, r.error);
  const andi = r.period.entries.find(e => e.employeeId === 1);
  assert.ok(andi, 'Andi harus masuk draft');
  assert.equal(andi.baseSalary, 2000000);
  assert.ok(andi.serviceCommission > 0, 'Andi harus punya komisi layanan dari transaksi Desember');
  assert.ok(andi.tips > 0, 'Andi harus punya tips dari transaksi Desember');
  assert.ok(andi.trxRefs.length > 0, 'Harus menyimpan referensi transaksi');
  // Tipe periode berbeda dari pengaturan usaha ditolak
  const wrongType = payroll.createDraft({ periodType: 'weekly', startDate: '2026-12-15', endDate: '2026-12-21' });
  assert.equal(wrongType.ok, false);
  // Overlap bulan yang sama ditolak
  const dup = payroll.createDraft({ month: '2026-12' });
  assert.equal(dup.ok, false);
});

check('pegawai nonaktif ikut masuk hanya jika punya komisi/tips di periode tersebut', () => {
  const { employees, pos, payroll } = setup(false);
  // Transaksi oleh Andi (id 1), lalu Andi dinonaktifkan
  const s = pos.commitSale({
    cart: [{ lineId: 1, kind: 'service', itemId: 1, qty: 1, employeeId: 1, price: 50000, masterPrice: 50000, discType: 'percent', discValue: 0, commissionRule: { type: 'percent', rate: 30 } }],
    paymentMethod: 'Tunai',
    cashReceived: 50000
  }, 'cashier');
  assert.equal(s.ok, true, s.error);
  employees.setActive(1, false, 'owner');
  const r = payroll.createDraft({ periodType: 'monthly', startDate: '2026-12-01', endDate: '2026-12-31' });
  assert.equal(r.ok, true, r.error);
  assert.ok(r.period.entries.some(e => e.employeeId === 1), 'Pegawai nonaktif berpenghasilan harus ikut');
  assert.ok(!r.period.entries.some(e => e.employeeId === 4), 'Pegawai nonaktif tanpa penghasilan tidak ikut');
});

check('edit hari kerja, bonus, potongan + validasi potongan tidak melebihi gross', () => {
  const { payroll } = setup(false);
  const d = payroll.createDraft({ periodType: 'monthly', startDate: '2026-12-01', endDate: '2026-12-31' });
  const bad = payroll.updateEntry(d.period.id, 1, { deduction: 99999999 });
  assert.equal(bad.ok, false);
  const ok = payroll.updateEntry(d.period.id, 1, { workDays: 10, bonus: 100000, bonusNote: 'Rajin', deduction: 50000, deductionNote: 'Kasbon' });
  assert.equal(ok.ok, true, ok.error);
  assert.equal(ok.entry.dailyTotal, 500000);
  assert.equal(ok.entry.takeHomePay, ok.entry.gross - 50000);
});

check('finalisasi mengunci void transaksi pada rentang periode; void periode final membuka kembali', () => {
  const { pos, payroll } = setup(false);
  const trx = pos.list().find(s => s.status === 'completed');
  assert.equal(pos.canVoid(trx.id, 'owner'), true);
  const d = payroll.createDraft({ periodType: 'monthly', startDate: '2026-12-01', endDate: '2026-12-31' });
  // Masih draft -> transaksi masih boleh void
  assert.equal(pos.canVoid(trx.id, 'owner'), true);
  const fin = payroll.finalize(d.period.id);
  assert.equal(fin.ok, true, fin.error);
  assert.equal(pos.canVoid(trx.id, 'owner'), false);
  assert.equal(pos.voidSale(trx.id, 'tes', 'owner').ok, false);
  // Void periode final (belum ada yang dibayar) -> membuka kunci lagi
  const v = payroll.voidPeriod(d.period.id, 'Salah hitung');
  assert.equal(v.ok, true, v.error);
  assert.equal(pos.canVoid(trx.id, 'owner'), true);
});

check('pembayaran per pegawai mengubah status Final -> Dibayar sebagian -> Lunas dan memblokir void periode', () => {
  const { payroll } = setup(false);
  const d = payroll.createDraft({ periodType: 'monthly', startDate: '2026-12-01', endDate: '2026-12-31' });
  payroll.finalize(d.period.id);
  const emps = payroll.find(d.period.id).entries;
  assert.ok(emps.length >= 2);
  const p1 = payroll.markPaid(d.period.id, emps[0].employeeId, { paymentMethod: 'Transfer', paidDate: '2026-12-20', proofDataUrl: 'data:image/png;base64,AA==', proofName: 'bukti.png' });
  assert.equal(p1.ok, true, p1.error);
  assert.equal(p1.period.status, 'partial');
  assert.equal(p1.period.entries[0].proof?.name, 'bukti.png');
  assert.equal(payroll.canVoid(d.period.id), false);
  assert.equal(payroll.voidPeriod(d.period.id, 'alasan').ok, false);
  for (let i = 1; i < emps.length; i++) {
    const r = payroll.markPaid(d.period.id, emps[i].employeeId, { paymentMethod: 'Tunai', paidDate: '2026-12-20' });
    assert.equal(r.ok, true, r.error);
  }
  assert.equal(payroll.find(d.period.id).status, 'paid');
});

console.log(results.map(r => 'PASS ' + r).join('\n'));
