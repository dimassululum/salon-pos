import { E, rp } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { B } from '../components/actions.js';
import { F } from '../components/forms.js';
import { statusLabel, emptyState } from '../components/data-display.js';
import { notification, toast } from '../components/feedback.js';
import { showDialog } from '../components/overlays.js';
import { backNav, cardSection, infoBlock, actionBar } from '../components/list-kit.js';
import { settingsStore } from '../services/settings-store.js';

export function createSettingsPage(root, onView, isActive, onChange = () => {}) {
  let mode = 'read'; // 'read' | 'edit'
  let notice = '';
  let profileDraft = null;
  let commDraft = null;
  let periodDraft = null;
  let errors = {};

  const PERIOD_OPTS = [
    ['monthly', 'Bulanan'],
    ['biweekly', '2 Mingguan'],
    ['weekly', 'Mingguan']
  ];
  const PERIOD_LABELS = { monthly: 'Bulanan', biweekly: '2 Mingguan', weekly: 'Mingguan' };
  const fmtComm = c => (c.type === 'fixed' ? rp(c.rate) : `${c.rate}%`);

  const syncDrafts = () => {
    profileDraft = { ...settingsStore.getProfile() };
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

  const shell = html => {
    root.innerHTML = `${notice ? toast(notice) : ''}${html}`;
    onView('detail'); // Always hide bottom bar on Pengaturan
  };

  function profileCard() {
    if (mode === 'read') {
      const p = settingsStore.getProfile();
      const logoRow = `<div class="set-read-head"><div class="preview set-logo-preview">${p.logoDataUrl ? `<img src="${E(p.logoDataUrl)}" alt="Logo usaha">` : I('image', 22)}</div><div class="grow"><div class="set-biz-name">${E(p.name)}</div><div class="muted">${E(p.logoDataUrl ? 'Logo usaha terpasang' : 'Belum ada logo usaha')}</div></div></div>`;
      return cardSection('Profil Usaha & Struk', logoRow + infoBlock([
        { label: 'Alamat', value: p.address || '—' },
        { label: 'Nomor HP', value: p.phone || '—' },
        { label: 'Catatan footer struk', value: p.receiptFooter || '—' }
      ]));
    }
    const p = profileDraft;
    const logoBox = `<div class="upload set-logo-row"><div class="preview set-logo-preview">${p.logoDataUrl ? `<img src="${E(p.logoDataUrl)}" alt="Logo usaha">` : I('image', 24)}</div><div><div class="set-field-title">Logo usaha <span class="optional">(opsional)</span></div><div class="muted set-hint">Tampil pada struk Transaksi dan Slip Gaji (JPG/PNG/WebP maks. 5 MB).</div><div class="set-logo-actions">${B('set-pick-logo', p.logoDataUrl ? 'Ganti logo' : 'Pilih logo', 'sm')}${p.logoDataUrl ? B('set-rm-logo', 'Hapus', 'sm ghost') : ''}</div><input id="set-logo-input" type="file" accept="image/jpeg,image/png,image/webp" hidden></div></div>`;
    return cardSection('Profil Usaha & Struk', `<div class="set-form">${errors.profile ? notification('error', errors.profile) : ''}${logoBox}<div class="two">${F('Nama usaha *', 'name', p.name, 'text', 'required')}${F('Nomor HP', 'phone', p.phone, 'tel', '', '08xxxxxxxxxx')}</div>${F('Alamat', 'address', p.address, 'text', '', 'Opsional')}${F('Catatan footer struk', 'receiptFooter', p.receiptFooter, 'text', '', 'Terima kasih')}</div>`);
  }

  function commCard() {
    if (mode === 'read') {
      const c = settingsStore.getCommissions();
      return cardSection('Komisi Default Usaha', `<div class="muted set-sub-note">Tidak berlaku jika item memiliki aturan khusus.</div>` + infoBlock([
        { label: 'Komisi Layanan', value: fmtComm(c.service) },
        { label: 'Komisi Produk', value: fmtComm(c.product) }
      ]));
    }
    const c = commDraft;
    const row = (label, typeKey, rateKey) => `<div class="set-comm-row"><div class="set-comm-label"><strong>${label}</strong><div class="muted">Tidak berlaku jika item memiliki aturan khusus.</div></div><div class="set-comm-ctrl"><div class="set-seg" role="group" aria-label="Tipe komisi ${label}">${[['percent', '%'], ['fixed', 'Rp']].map(([t, tLabel]) => `<button type="button" class="lk-opt ${c[typeKey] === t ? 'on' : ''}" data-a="set-ctype" data-k="${typeKey}" data-v="${t}" aria-pressed="${c[typeKey] === t}">${tLabel}</button>`).join('')}</div><input type="number" name="${rateKey}" value="${E(c[rateKey])}" min="0" ${c[typeKey] === 'percent' ? 'max="100" step="any"' : 'step="1"'} inputmode="numeric" aria-label="Nilai komisi ${label}"></div></div>`;
    return cardSection('Komisi Default Usaha', `<div class="set-form">${errors.comm ? notification('error', errors.comm) : ''}${row('Komisi Layanan', 'serviceType', 'serviceRate')}${row('Komisi Produk', 'productType', 'productRate')}</div>`);
  }

  function periodCard() {
    const cur = settingsStore.getPayrollPeriodType();
    if (mode === 'read') {
      return cardSection('Periode Penggajian', infoBlock([
        { label: 'Tipe periode usaha', value: PERIOD_LABELS[cur] || cur }
      ]));
    }
    const hasDraft = settingsStore.hasActiveDraft();
    return cardSection('Periode Penggajian', `<div class="set-form">${errors.period ? notification('error', errors.period) : ''}<div class="muted">Satu tipe periode berlaku untuk seluruh penggajian baru ke depan.</div>${hasDraft ? notification('warning', 'Masih ada Draft penggajian aktif. Selesaikan atau hapus Draft terlebih dahulu sebelum mengubah tipe periode.', 'Perubahan terkunci sementara') : ''}<div class="lk-opts">${PERIOD_OPTS.map(([v, l]) => `<button type="button" class="lk-opt ${periodDraft === v ? 'on' : ''}" data-a="set-ptype" data-v="${v}" aria-pressed="${periodDraft === v}" ${hasDraft && v !== cur ? 'disabled' : ''}>${E(l)}</button>`).join('')}</div></div>`);
  }

  function usersCard() {
    const users = settingsStore.listUsers('owner');
    const listHtml = users.map(u => {
      const isOwner = u.role === 'owner';
      const badge = isOwner ? statusLabel('Owner', 'info') : statusLabel(u.active ? 'Aktif' : 'Nonaktif', u.active ? 'success' : 'off', u.active ? 'check' : '');
      if (isOwner) {
        return `<div class="set-user-row"><div class="set-user-top"><div class="set-user-meta"><div class="itemname">${E(u.name)}</div><div class="muted set-user-email">${E(u.username)}</div></div>${badge}</div></div>`;
      }
      return `<button type="button" class="set-user-row is-clickable" data-a="set-edit-user" data-id="${u.id}"><div class="set-user-top"><div class="set-user-meta"><div class="itemname">${E(u.name)}</div><div class="muted set-user-email">${E(u.username)}</div></div><div class="set-user-right">${badge}${I('chevron', 16)}</div></div></button>`;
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
    if (mode === 'edit' && !profileDraft) syncDrafts();
    const isEdit = mode === 'edit';
    const back = isEdit ? backNav('set-cancel', 'Pengaturan') : `<div class="set-mobile-back">${backNav('set-back', 'Menu')}</div>`;
    const body = isEdit
      ? `<form id="set-edit-form" class="set-page" novalidate><div class="set-stack">${profileCard()}${commCard()}${periodCard()}</div><div class="set-sticky-bar">${actionBar(B('set-cancel', 'Batal') + '<button type="submit" class="btn primary">Simpan Pengaturan</button>')}</div></form>`
      : `<div class="set-page"><div class="set-stack">${profileCard()}${commCard()}${periodCard()}${usersCard()}${roleCard()}</div><div class="set-sticky-bar">${actionBar(B('set-edit', 'Edit Pengaturan', 'primary'))}</div></div>`;
    shell(`${back}<h1 class="route-title">${isEdit ? 'Edit Pengaturan' : 'Pengaturan'}</h1>${body}`);
  }

  function saveAll() {
    errors = {};
    const pRes = settingsStore.saveProfile(profileDraft, 'owner');
    if (!pRes.ok) errors.profile = pRes.error;
    const cRes = settingsStore.saveCommissions({
      service: { type: commDraft.serviceType, rate: commDraft.serviceRate },
      product: { type: commDraft.productType, rate: commDraft.productRate }
    }, 'owner');
    if (!cRes.ok) errors.comm = cRes.error;
    if (periodDraft !== settingsStore.getPayrollPeriodType()) {
      const perRes = settingsStore.savePayrollPeriodType(periodDraft, 'owner');
      if (!perRes.ok) errors.period = perRes.error;
    }
    if (Object.keys(errors).length) { render(); return; }
    mode = 'read';
    notice = 'Pengaturan usaha berhasil disimpan.';
    onChange({ profileChanged: true });
    render();
    window.scrollTo(0, 0);
  }

  function openUserDialog(editId = null) {
    const existing = editId != null ? settingsStore.listUsers('owner').find(u => u.id === Number(editId)) : null;
    const state = { name: existing?.name || '', username: existing?.username || '', error: '' };
    const dialog = document.createElement('dialog');
    dialog.className = 'lk-sheet set-user-dialog';
    dialog.setAttribute('aria-label', existing ? 'Edit Akun Kasir' : 'Tambah Akun Kasir');
    const draw = () => {
      const statusBox = existing
        ? `<div class="set-user-status-box"><div><strong>Status akun</strong><div class="muted">${existing.active ? 'Aktif — dapat digunakan untuk login kasir.' : 'Nonaktif — tidak dapat digunakan untuk login.'}</div></div><button type="button" class="btn sm ${existing.active ? 'danger-outline' : 'secondary'}" data-x="toggle">${existing.active ? 'Nonaktifkan' : 'Aktifkan'}</button></div>`
        : '';
      dialog.innerHTML = `<div class="lk-sheet-head"><h2>${existing ? 'Edit Akun Kasir' : 'Tambah Akun Kasir'}</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${state.error ? `<div class="pay-err">${notification('error', state.error)}</div>` : ''}<div class="set-form">${F('Nama kasir *', 'u-name', state.name, 'text', 'required')}${F('Email / Username *', 'u-user', state.username, 'text', 'required', 'kasir2@studiobarbershop.id')}${statusBox}</div></div><div class="formfoot"><button type="button" class="btn" data-x="close">Batal</button><button type="button" class="btn primary" data-x="save">Simpan</button></div>`;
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
      if (x === 'toggle' && existing) {
        const label = existing.active ? 'Nonaktifkan' : 'Aktifkan';
        dialog.close();
        showDialog({
          title: `${label} akun kasir?`,
          content: `<p>${E(existing.name)} ${existing.active ? 'tidak akan dapat login lagi. Riwayat transaksi tetap tersimpan.' : 'akan kembali aktif untuk operasional kasir.'}</p>`,
          confirmLabel: label,
          destructive: existing.active,
          onConfirm: () => {
            const r = settingsStore.setUserActive(existing.id, !existing.active, 'owner');
            if (r.ok) { notice = `Akun ${existing.name} berhasil di${existing.active ? 'nonaktifkan' : 'aktifkan'}.`; render(); }
          }
        });
        return;
      }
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
    if (a === 'set-back') { onChange({ backToMenu: true }); return; }
    if (a === 'set-edit') { notice = ''; syncDrafts(); mode = 'edit'; render(); window.scrollTo(0, 0); return; }
    if (a === 'set-cancel') { notice = ''; mode = 'read'; errors = {}; render(); window.scrollTo(0, 0); return; }
    if (a === 'set-pick-logo') { root.querySelector('#set-logo-input')?.click(); return; }
    if (a === 'set-rm-logo') { profileDraft.logoDataUrl = ''; profileDraft.logoName = ''; render(); return; }
    if (a === 'set-ctype') { commDraft[b.dataset.k] = b.dataset.v; errors.comm = ''; render(); return; }
    if (a === 'set-ptype') { periodDraft = b.dataset.v; errors.period = ''; render(); return; }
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
    if (!isActive() || mode !== 'edit') return;
    const t = ev.target;
    if (profileDraft && Object.prototype.hasOwnProperty.call(profileDraft, t.name)) {
      profileDraft[t.name] = t.value;
      errors.profile = '';
    }
    if (commDraft && Object.prototype.hasOwnProperty.call(commDraft, t.name)) {
      commDraft[t.name] = t.value;
      errors.comm = '';
    }
  });

  root.addEventListener('change', ev => {
    if (!isActive() || mode !== 'edit' || ev.target.id !== 'set-logo-input') return;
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
    if (!isActive() || ev.target.id !== 'set-edit-form') return;
    ev.preventDefault();
    saveAll();
  });

  return {
    open() { mode = 'read'; notice = ''; syncDrafts(); render(); },
    render,
    view: () => 'detail'
  };
}
