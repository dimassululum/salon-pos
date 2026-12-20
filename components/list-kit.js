// Shared list & detail kit: hero stats, filter button + sheet + chips, compact mobile cards,
// plain detail header, section cards, summary rows, sticky action bar. Styles: styles/list-kit.css.
// Pages keep their own state and action names; the kit only renders markup / opens the filter sheet.
import { E } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { F } from './forms.js';

// Hero stat card. minis: [{label, value, pct}] (pct 0-100 draws a thin proportion bar). tone: '' | 'void'.
export const heroStat = ({ label, total, sub = '', minis = [], tone = '' }) =>
  `<section class="lk-hero ${tone}"><span class="lk-hero-label">${E(label)}</span><strong class="lk-hero-total">${E(total)}</strong>${sub ? `<span class="lk-hero-sub">${E(sub)}</span>` : ''}${minis.length ? `<div class="lk-minis" style="grid-template-columns:repeat(${minis.length},minmax(0,1fr))">${minis.map(m => `<div class="lk-mini"><span>${E(m.label)}</span><strong>${E(m.value)}</strong><i style="width:${Math.max(0, Math.min(100, m.pct ?? 0))}%"></i></div>`).join('')}</div>` : ''}</section>`;

// Mobile-only button that opens the filter sheet (hidden >= 768px by CSS; wrap inline filters in .lk-inline-filters).
export const filterButton = (action, count = 0) =>
  `<button type="button" class="btn lk-filter-btn" data-a="${action}" aria-label="Filter${count ? ` (${count} aktif)` : ''}">${I('menu', 18)}<span class="lk-filter-label"> Filter</span>${count ? ` <span class="lk-badge">${count}</span>` : ''}</button>`;

// Removable chips for active filters. chips: [{key, label}] -> data-a="<action>" data-k="<key>".
export const filterChips = (action, chips) =>
  chips.length ? `<div class="lk-chips">${chips.map(c => `<button type="button" class="lk-chip" data-a="${action}" data-k="${E(c.key)}" aria-label="Hapus filter ${E(c.label)}">${E(c.label)} ${I('close', 12)}</button>`).join('')}</div>` : '';

// Compact 2-line mobile card (whole card is the tap target). badge only for exceptional states.
export const listCard = ({ action, id, title, amount = '', sub = '', badge = '', muted = false }) =>
  `<button type="button" class="lk-item ${muted ? 'is-void' : ''}" data-a="${action}" data-id="${E(id)}"><span class="lk-item-top"><strong>${E(title)}</strong>${amount ? `<strong class="lk-amt">${E(amount)}</strong>` : ''}</span><span class="lk-item-sub"><span>${E(sub)}</span>${badge}</span></button>`;

// Frameless back navigation link above detail cards.
export const backNav = (action, label = 'Kembali') =>
  `<div class="lk-backbar"><button type="button" class="lk-back" data-a="${action}" aria-label="Kembali ke ${E(label)}">${I('back', 18)}<span>${E(label)}</span></button></div>`;

// Detail identity header inside the top card (uses <div> so it never collides with the global topbar <header> CSS).
export const detailHead = ({ title, badge = '', meta = '', thumb = '' }) =>
  `<div class="lk-dhead">${thumb}<div class="lk-dhead-main"><h2>${E(title)}</h2>${meta ? `<div class="muted">${meta}</div>` : ''}</div>${badge}</div>`;

export const cardSection = (label, html, cls = '') => `<section class="lk-card2 ${cls}">${label ? `<h3 class="lk-label">${E(label)}</h3>` : ''}${html}</section>`;

// Item line for mobile detail lists: name, sub, optional detail, amount on the right.
export const detailLine = ({ name, sub = '', detail = '', amount = '' }) =>
  `<div class="lk-line"><div class="grow"><div class="itemname">${E(name)}</div>${sub ? `<div class="muted">${E(sub)}</div>` : ''}${detail ? `<div class="muted">${E(detail)}</div>` : ''}</div>${amount ? `<strong>${E(amount)}</strong>` : ''}</div>`;

// Receipt-like summary rows: [{label, value, grand}] (label/value are escaped; grand = emphasised last row).
export const summaryRows = rows =>
  `<div class="lk-totals">${rows.map(r => `<div class="lk-sum-row ${r.grand ? 'grand' : ''}"><span>${E(r.label)}</span><strong>${E(r.value)}</strong></div>`).join('')}</div>`;

// Light secondary block under the summary: rows [{label, value}] and optional extra html.
export const infoBlock = (rows, extra = '') =>
  `<div class="lk-pay">${rows.map(r => `<div class="lk-pay-row"><span class="muted">${E(r.label)}</span><span>${E(r.value)}</span></div>`).join('')}${extra}</div>`;

// Sticky bottom action bar for detail pages (buttons share width).
export const actionBar = html => `<div class="lk-bar">${html}</div>`;

/**
 * Bottom sheet (centred dialog >= 768px) with chip groups.
 * groups: [{key, title, options: [[value, label], ...]}]; a group with key 'period' reveals Dari/Sampai inputs when value === 'custom'.
 * values/defaults: plain objects keyed by group key (+ from/to). onApply(values) is called with the chosen values.
 */
export function openFilterSheet({ title = 'Filter', groups, values, defaults, today, onApply }) {
  const draft = { ...values };
  const dialog = document.createElement('dialog');
  dialog.className = 'lk-sheet';
  dialog.setAttribute('aria-label', title);
  const group = g => `<div class="lk-group"><h3>${E(g.title)}</h3><div class="lk-opts">${g.options.map(([v, l]) => `<button type="button" class="lk-opt ${draft[g.key] === v ? 'on' : ''}" data-k="${E(g.key)}" data-v="${E(v)}" aria-pressed="${draft[g.key] === v}">${E(l)}</button>`).join('')}</div></div>`;
  const range = () => draft.period === 'custom' && today
    ? `<div class="two">${F('Dari', 'sheet-from', draft.from, 'date', `max="${today}"`)}${F('Sampai', 'sheet-to', draft.to, 'date', `min="${E(draft.from)}" max="${today}"`)}</div>` : '';
  const render = () => {
    dialog.innerHTML = `<div class="lk-sheet-head"><h2>${E(title)}</h2><button type="button" class="back" data-x="close" aria-label="Tutup">${I('close')}</button></div><div class="lk-sheet-body">${groups.map(g => group(g) + (g.key === 'period' ? range() : '')).join('')}</div><div class="formfoot"><button type="button" class="btn" data-x="reset">Reset</button><button type="button" class="btn primary" data-x="apply">Terapkan</button></div>`;
  };
  render();
  dialog.addEventListener('click', ev => {
    const opt = ev.target.closest('[data-k]');
    if (opt) { draft[opt.dataset.k] = opt.dataset.v; render(); return; }
    const x = ev.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') dialog.close();
    if (x === 'reset') { Object.assign(draft, defaults); render(); }
    if (x === 'apply') {
      if (draft.period === 'custom' && (!draft.from || !draft.to || draft.from > draft.to)) return;
      dialog.close();
      onApply({ ...draft });
    }
  });
  dialog.addEventListener('change', ev => {
    if (ev.target.name === 'sheet-from') { draft.from = ev.target.value; render(); }
    if (ev.target.name === 'sheet-to') draft.to = ev.target.value;
  });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
