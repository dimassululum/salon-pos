import { E } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { B } from '../components/actions.js';
import { F } from '../components/forms.js';
import { statusLabel, emptyState } from '../components/data-display.js';
import { notification, toast } from '../components/feedback.js';
import { showDialog } from '../components/overlays.js';
import { cardSection } from '../components/list-kit.js';
import { settingsStore } from '../services/settings-store.js';

export function createSettingsPage(root, onView, isActive, onChange = () => {}) {
  let notice = '';
  let profileDraft = null;
  let commDraft = null;
  let periodDraft = null;
  let errors = {};

  const syncDrafts = () => {
    const p = settingsStore.getProfile();
    profileDraft = { ...p };
    const c = settingsStore.getCommissions();
    commDraft = {
      serviceType: c.service.type,
      serviceRate: String(c.service.rate),
      productType: c.product.type,
      productRate: String(c.product.rate)
    };
    periodDraft = settingsStore.getPayrollPeriodType();
    errors = {};
  };

  const PERIOD_OPTS = [
    ['monthly', 'Bulanan'],
    ['biweekly', '2 Mingguan'],
    ['weekly', 'Mingguan']
  ];

  const shell = html => {
    root.innerHTML = `${notice ? toast(notice) : ''}${html}`;
    onView('list');
  };

  function profileCard() {
    const p = profileDraft;
    const logoBox = `<div class="upload set-logo-row"><div class="preview set-logo-preview">${p.logoDataUrl ? `<img src="${E(p.logoDataUrl)}" alt="Logo usaha">` : I('image', 24)}</div><div><div class="set-field-title">Logo usaha <span class="optional">(opsional)</span></div><div class="muted set-hint">Tampil pada struk Transaksi dan Slip Gaji (JPG/PNG/WebP maks. 5 MB).</div><div class="set-logo-actions">${B('set-pick-logo', p.logoDataUrl ? 'Ganti logo' : 'Pilih logo', 'sm')}${p.logoDataUrl ? B('set-rm-logo', 'Hapus', 'sm ghost') : ''}</div><input id="set-logo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden></div></div>`;
    return cardSection('Profil Usaha & Struk', `<form id="set-profile-form" class="set-form" novalidate>${errors.profile ? notification('error', errors.profile) : ''}${logoBox}<div class="two">${F('Nama usaha *', 'name', p.name, 'text', 'required')}${F('Nomor HP', 'phone', p.phone, 'tel', '', '08xxxxxxxxxx')}</div>${F('Alamat', 'address', p.address, 'text', '', 'Opsional')}${F('Catatan footer struk', 'receiptFooter', p.receiptFooter, 'text', '', 'Terima kasih')}<div class="set-foot"><button type="submit" class="btn primary">Simpan Profil</button></div></form>`);
  }

  function commCard() {
    const c = commDraft;
    const row = (kind, label, typeKey, rateKey) => `<div class="set-comm-row"><div class="set-comm-label"><strong>${label}</strong><div class="muted">Berlaku untuk item tanpa override khusus</div></div><div class="set-comm-ctrl"><div class="set-seg" role="group" aria-label="Tipe komisi ${label}">${[['percent', '%'], ['fixed', 'Rp']].map(([t, tLabel]) => `<button type="button" class="lk-opt ${c[typeKey] === t ? 'on' : ''}" data-a="set-ctype" data-k="${typeKey}" data-v="${t}" aria-pressed="${c[typeKey] === t}">${tLabel}</button>`).join('')}</div><input type="number" name="${rateKey}" value="${E(c[rateKey])}" min="0" ${c[typeKey] === 'percent' ? 'max="100" step="any"' : 'step="1"'} inputmode="numeric" aria-label="Nilai komisi ${label}"></div></div>`;
    return cardSection('Komisi Default Usaha', `<form id="set-comm-form" class="set-form" novalidate>${errors.comm ? notification('error', errors.comm) : ''}${row('service', 'Komisi Layanan', 'serviceType', 'serviceRate')}${row('product', 'Komisi Produk', 'productType', 'productRate')}<div class="set-foot"><button type="submit" class="btn primary">Simpan Komisi</button></div></form>`);
  }

  function periodCard() {
    const hasDraft = settingsStore.hasActiveDraft();
    const cur = settingsStore.getPayrollPeriodType();
    return cardSection('Periode Penggajian', `<div class="set-form">${errors.period ? notification('error', errors.period) : ''}<div class="muted">Satu tipe periode berlaku untuk seluruh penggajian baru ke depan.</div>${hasDraft ? notification('warning', 'Masih ada Draft penggajian aktif. Selesaikan atau hapus Draft terlebih dahulu sebelum mengubah tipe periode.', 'Perubahan terkunci sementara') : ''}<div class="lk-opts">${PERIOD_OPTS.map(([v, l]) => `<button type="button" class="lk-opt ${periodDraft === v ? 'on' : ''}" data-a="set-ptype" data-v="${v}" aria-pressed="${periodDraft === v}" ${hasDraft && v !== cur ? 'disabled' : ''}>${E(l)}</button>`).join('')}</div><div class="set-foot">${B('set-save-period', 'Simpan Periode', 'primary', hasDraft || periodDraft === cur ? 'disabled' : '')}</div></div>`);
  }

  function usersCard() {
    const users = settingsStore.listUsers('owner');
    const listHtml = users.map(u => {
      const isOwner = u.role === 'owner';
      const badge = isOwner ? statusLabel('Owner', 'info') : statusLabel(u.active ? 'Aktif' : 'Nonaktif', u.active ? 'success' : 'off', u.active ? 'check' : '');
      const actions = isOwner
        ? ''
        : `<div class="set-user-actions">${B('set-edit-user', 'Edit', 'sm', `data-id="${u.id}"`)}${B('set-toggle-user', u.active ? 'Nonaktifkan' : 'Aktifkan', 'sm ghost', `data-id="${u.id}"`)}</div>`;
      return `<div class="set-user-row"><div class="grow"><div class="itemname">${E(u.name)}</div><div class="muted">${E(u.username)}</div></div>${badge}${actions}</div>`;
    }).join('');
    return cardSection('', `<div class="set-sec-head"><h3 class="lk-label">Pengguna &amp; Akses</h3>${B('set-add-user', I('plus', 15) + ' Tambah Kasir', 'sm')}</div><div class="set-user-list">${listHtml}</div>`);
  }

  function roleCard() {
    const role = settingsStore.getRole();
    return cardSection('Simulasi Role (Prototype)', `<div class="set-form"><div class="muted">Khusus pengujian prototype untuk mencoba batasan akses Owner vs Kasir. Saat mode Kasir aktif, gunakan tombol <strong>Kembali ke Owner</strong> di pojok kanan atas.</div><div class="lk-opts">${[['owner', 'Owner (Akses penuh)'], ['cashier', 'Kasir (Operasional)']].map(([r, l]) => `<button type="button" class="lk-opt ${role === r ? 'on' : ''}" data-a="set-role" data-v="${r}" aria-pressed="${role === r}">${E(l)}</button>`).join('')}</div></div>`);
  }

  function render() {
    if (settingsStore.getRole() !== 'owner') {
      shell(`<h1 class="route-title">Pengaturan</h1><section class="panel">${emptyState('Halaman Pengaturan hanya dapat diakses oleh Owner.', B('set-role', 'Kembali ke Mode Owner', 'primary', 'data-v="owner"'))}</section>`);
      return;
    }
    if (!profileDraft) syncDrafts();
    shell(`<h1 class="route-title">Pengaturan</h1><div class="set-stack">${profileCard()}${commCard()}${periodCard()}${usersCard()}${roleCard()}</div>`);
  }

  function openUserDialog(editId = null) {
    const existing = editId != null ? settingsStore.listUsers('owner').find(u => u.id === Number(editId)) : null;
    const state = { name: existing?.name || '', username: existing?.username || '', error: '' };
    const dialog = document.createElement('dialog');
    dialog.className = 'lk-sheet set-user-dialog';
    dialog.setAttribute('aria-label', existing ? 'Edit Akun Kasir' : 'Tambah Akun Kasir');
    const draw = () => {
      dialog.innerHTML = `<div class="lk-sheet-head"><h2>${existing ? 'Edit Akun Kasir' : 'Tambah Akun Kasir'}</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${state.error ? `<div class="pay-err">${notification('error', state.error)}</div>` : ''}<div class="set-form">${F('Nama kasir *', 'u-name', state.name, 'text', 'required')}${F('Email / Username *', 'u-user', state.username, 'text', 'required', 'kasir2@studiobarbershop.id')}</div></div><div class="formfoot"><button type="button" class="btn" data-x="close">Batal</button><button type="button" class="btn primary" data-x="save">Simpan</button></div>`;
    };
    draw();
    dialog.addEventListener('input', ev => {
      if (ev.target.name === 'u-name') state.name = ev.target.value;
      if (ev.target.name === 'u-user') state.username = ev.target.value;
      state.error = '';
    });
    dialog.addEventListener('click', ev => {
      const x = ev.target.closest('[data-x]')?.dataset.x;
      if (x === 'close') { dialog.close(); return; }
      if (x === 'save') {
        const r = settingsStore.saveUser(existing?.id ?? null, { name: state.name, username: state.username }, 'owner');
        if (!r.ok) { state.error = r.error; draw(); return; }
        dialog.close();
        notice = existing ? 'Akun kasir berhasil diperbarui.' : 'Akun kasir berhasil ditambahkan.';
        render();
      }
    });
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  }

  root.addEventListener('click', ev => {
    if (!isActive()) return;
    const b = ev.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'dismiss-toast') { notice = ''; b.closest('.toast')?.remove(); return; }
    if (!a.startsWith('set-')) return;
    if (a === 'set-pick-logo') { root.querySelector('#set-logo-input')?.click(); return; }
    if (a === 'set-rm-logo') { profileDraft.logoDataUrl = ''; profileDraft.logoName = ''; render(); return; }
    if (a === 'set-ctype') { commDraft[b.dataset.k] = b.dataset.v; errors.comm = ''; render(); return; }
    if (a === 'set-ptype') { periodDraft = b.dataset.v; errors.period = ''; render(); return; }
    if (a === 'set-save-period') {
      const r = settingsStore.savePayrollPeriodType(periodDraft, 'owner');
      if (!r.ok) { errors.period = r.error; render(); return; }
      errors.period = '';
      notice = 'Tipe periode penggajian diperbarui.';
      render();
      return;
    }
    if (a === 'set-add-user') { openUserDialog(null); return; }
    if (a === 'set-edit-user') { openUserDialog(b.dataset.id); return; }
    if (a === 'set-toggle-user') {
      const u = settingsStore.listUsers('owner').find(x => x.id === Number(b.dataset.id));
      if (!u) return;
      const label = u.active ? 'Nonaktifkan' : 'Aktifkan';
      showDialog({
        title: `${label} akun kasir?`,
        content: `<p>${E(u.name)} ${u.active ? 'tidak akan dapat login lagi. Riwayat transaksi tetap tersimpan.' : 'akan kembali aktif untuk operasional kasir.'}</p>`,
        confirmLabel: label,
        destructive: u.active,
        onConfirm: () => {
          const r = settingsStore.setUserActive(u.id, !u.active, 'owner');
          if (r.ok) { notice = `Akun ${u.name} berhasil di${u.active ? 'nonaktifkan' : 'aktifkan'}.`; render(); }
        }
      });
      return;
    }
    if (a === 'set-role') {
      const target = b.dataset.v;
      if (target === settingsStore.getRole()) return;
      settingsStore.setRole(target);
      onChange({ roleChanged: true, role: target });
    }
  });

  root.addEventListener('input', ev => {
    if (!isActive()) return;
    const t = ev.target;
    if (t.closest('#set-profile-form') && profileDraft && Object.prototype.hasOwnProperty.call(profileDraft, t.name)) {
      profileDraft[t.name] = t.value;
      errors.profile = '';
    }
    if (t.closest('#set-comm-form') && commDraft && Object.prototype.hasOwnProperty.call(commDraft, t.name)) {
      commDraft[t.name] = t.value;
      errors.comm = '';
    }
  });

  root.addEventListener('change', ev => {
    if (!isActive() || ev.target.id !== 'set-logo-input') return;
    const file = ev.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      errors.profile = 'Gunakan gambar JPG, PNG, atau WebP maksimal 5 MB.';
      render();
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      profileDraft.logoDataUrl = reader.result;
      profileDraft.logoName = file.name;
      errors.profile = '';
      render();
    };
    reader.readAsDataURL(file);
  });

  root.addEventListener('submit', ev => {
    if (!isActive()) return;
    if (ev.target.id === 'set-profile-form') {
      ev.preventDefault();
      const r = settingsStore.saveProfile(profileDraft, 'owner');
      if (!r.ok) { errors.profile = r.error; render(); return; }
      errors.profile = '';
      notice = 'Profil usaha berhasil disimpan.';
      onChange({ profileChanged: true });
      render();
    } else if (ev.target.id === 'set-comm-form') {
      ev.preventDefault();
      const r = settingsStore.saveCommissions({
        service: { type: commDraft.serviceType, rate: commDraft.serviceRate },
        product: { type: commDraft.productType, rate: commDraft.productRate }
      }, 'owner');
      if (!r.ok) { errors.comm = r.error; render(); return; }
      errors.comm = '';
      notice = 'Komisi default usaha berhasil disimpan.';
      render();
    }
  });

  return {
    open() { notice = ''; syncDrafts(); render(); },
    render,
    view: () => 'list'
  };
}
