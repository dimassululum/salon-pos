export function createSettingsStore({ seedUsers = true } = {}) {
  const profile = {
    name: 'Studio Barbershop',
    address: 'Jl. Melati No. 12, Jakarta',
    phone: '0812-3456-7890',
    receiptFooter: 'Terima kasih atas kunjungan Anda',
    logoDataUrl: '',
    logoName: ''
  };

  const commissions = {
    service: { type: 'percent', rate: 30 },
    product: { type: 'percent', rate: 5 }
  };

  let payrollPeriodType = 'monthly';
  let activeRole = 'owner';
  let draftCheck = null;

  const users = seedUsers
    ? [
        { id: 1, name: 'Pemilik Usaha', username: 'owner@studiobarbershop.id', role: 'owner', active: true },
        { id: 2, name: 'Nadia Putri', username: 'kasir@studiobarbershop.id', role: 'cashier', active: true }
      ]
    : [{ id: 1, name: 'Pemilik Usaha', username: 'owner@studiobarbershop.id', role: 'owner', active: true }];
  let nextUserId = Math.max(0, ...users.map(u => u.id)) + 1;

  const clean = v => String(v ?? '').trim();
  const denied = () => ({ ok: false, error: 'Akses hanya untuk owner.' });

  function validateCommission(entry, label) {
    if (!entry || !['percent', 'fixed'].includes(entry.type)) {
      return { ok: false, error: `Tipe komisi ${label} tidak valid.` };
    }
    const raw = entry.rate;
    const n = Number(raw);
    if (raw === '' || raw == null || !Number.isFinite(n) || n < 0) {
      return { ok: false, error: `Nominal komisi ${label} tidak valid.` };
    }
    if (entry.type === 'percent' && n > 100) {
      return { ok: false, error: `Persentase komisi ${label} maksimal 100%.` };
    }
    if (entry.type === 'fixed' && !Number.isInteger(n)) {
      return { ok: false, error: `Komisi nominal ${label} harus bilangan bulat.` };
    }
    return { ok: true, value: { type: entry.type, rate: n } };
  }

  function saveProfile(input = {}, role = 'owner') {
    if (role !== 'owner') return denied();
    const name = clean(input.name);
    if (!name) return { ok: false, errors: { name: 'Nama usaha wajib diisi.' }, error: 'Nama usaha wajib diisi.' };
    profile.name = name;
    profile.address = clean(input.address);
    profile.phone = clean(input.phone);
    profile.receiptFooter = clean(input.receiptFooter);
    if (input.logoDataUrl !== undefined) {
      profile.logoDataUrl = String(input.logoDataUrl || '');
      profile.logoName = profile.logoDataUrl ? clean(input.logoName) || 'logo-usaha' : '';
    }
    return { ok: true, profile: { ...profile } };
  }

  function saveCommissions(input = {}, role = 'owner') {
    if (role !== 'owner') return denied();
    const svc = validateCommission(input.service, 'layanan');
    if (!svc.ok) return { ok: false, error: svc.error };
    const prd = validateCommission(input.product, 'produk');
    if (!prd.ok) return { ok: false, error: prd.error };
    commissions.service = svc.value;
    commissions.product = prd.value;
    return { ok: true, commissions: { service: { ...commissions.service }, product: { ...commissions.product } } };
  }

  function savePayrollPeriodType(type, role = 'owner') {
    if (role !== 'owner') return denied();
    if (!['monthly', 'biweekly', 'weekly'].includes(type)) {
      return { ok: false, error: 'Tipe periode penggajian tidak valid.' };
    }
    if (type !== payrollPeriodType && draftCheck && draftCheck()) {
      return { ok: false, error: 'Tipe periode tidak dapat diubah saat masih ada Draft penggajian aktif. Selesaikan atau hapus Draft terlebih dahulu.' };
    }
    payrollPeriodType = type;
    return { ok: true, periodType: payrollPeriodType };
  }

  function saveUser(id, input = {}, role = 'owner') {
    if (role !== 'owner') return denied();
    const existing = id == null ? null : users.find(u => u.id === Number(id));
    if (id != null && !existing) return { ok: false, error: 'Pengguna tidak ditemukan.' };
    if (existing && existing.role === 'owner') return { ok: false, error: 'Akun Owner tidak dapat diubah dari daftar Kasir.' };
    const name = clean(input.name);
    const username = clean(input.username);
    const errors = {};
    if (!name) errors.name = 'Nama wajib diisi.';
    if (!username) errors.username = 'Email / username wajib diisi.';
    else if (users.some(u => u.id !== existing?.id && u.username.toLowerCase() === username.toLowerCase())) {
      errors.username = 'Email / username sudah digunakan.';
    }
    if (Object.keys(errors).length) return { ok: false, errors, error: Object.values(errors)[0] };
    if (existing) {
      existing.name = name;
      existing.username = username;
      return { ok: true, user: { ...existing } };
    }
    const created = { id: nextUserId++, name, username, role: 'cashier', active: true };
    users.push(created);
    return { ok: true, user: { ...created } };
  }

  function setUserActive(id, active, role = 'owner') {
    if (role !== 'owner') return denied();
    const u = users.find(x => x.id === Number(id));
    if (!u) return { ok: false, error: 'Pengguna tidak ditemukan.' };
    if (u.role === 'owner') return { ok: false, error: 'Akun Owner tidak dapat dinonaktifkan.' };
    u.active = Boolean(active);
    return { ok: true, user: { ...u } };
  }

  function setRole(nextRole) {
    if (!['owner', 'cashier'].includes(nextRole)) return false;
    activeRole = nextRole;
    return true;
  }

  return {
    getProfile: () => ({ ...profile }),
    getCommissions: () => ({ service: { ...commissions.service }, product: { ...commissions.product } }),
    defaultCommission: kind => ({ ...(kind === 'product' ? commissions.product : commissions.service) }),
    getPayrollPeriodType: () => payrollPeriodType,
    hasActiveDraft: () => Boolean(draftCheck && draftCheck()),
    listUsers: (role = 'owner') => (role === 'owner' ? users.map(u => ({ ...u })) : []),
    getRole: () => activeRole,
    setRole,
    setDraftCheck: fn => { draftCheck = fn; },
    saveProfile,
    saveCommissions,
    savePayrollPeriodType,
    saveUser,
    setUserActive
  };
}

export const settingsStore = createSettingsStore();
