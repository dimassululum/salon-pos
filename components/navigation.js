import { E } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { settingsStore } from '../services/settings-store.js';
export const mainRoutes=[['dashboard','Dashboard','home'],['cashier','Kasir','plus'],['transactions','Transaksi','receipt'],['catalog','Layanan & Produk','scissors'],['stock','Stok','package'],['employees','Pegawai','users'],['payroll','Penggajian','wallet'],['settings','Pengaturan','settings']];
export const stockRoutes=[['restock','Restock','plus'],['usage','Pemakaian Operasional','package'],['adjustment','Koreksi Stok','settings']];
const ownerOnly=new Set(['catalog','employees','payroll','settings']);
export const visibleMainRoutes=(role=settingsStore.getRole())=>role==='owner'?mainRoutes:mainRoutes.filter(([id])=>!ownerOnly.has(id));
export const visibleStockRoutes=(role=settingsStore.getRole())=>role==='owner'?stockRoutes:stockRoutes.filter(([id])=>id!=='adjustment');
export const menuRoutes=mainRoutes.filter(([id])=>['catalog','employees','payroll','settings'].includes(id));
const stockActive=id=>id==='stock'||stockRoutes.some(n=>n[0]===id);
const navButton=(id,label,icon,active=false,extra='')=>`<button type="button" class="nav-btn ${active?'active':''}" data-nav="${id}" aria-label="${E(label)}" ${active?'aria-current="page"':''} ${extra}>${I(icon)}<span>${E(label)}</span></button>`;
export function sidebar(route,expanded){
  const role=settingsStore.getRole(),prof=settingsStore.getProfile(),mains=visibleMainRoutes(role),stocks=visibleStockRoutes(role);
  const initial=(prof.name||'S').trim().charAt(0).toUpperCase()||'S';
  const av=prof.logoDataUrl?`<span class="avatar"><img src="${E(prof.logoDataUrl)}" alt=""></span>`:`<span class="avatar">${E(initial)}</span>`;
  return `<div class="logo side-logo">Salon<span>POS</span></div><nav aria-label="Navigasi tablet">${mains.map(([id,label,ic])=>navButton(id,label,ic,id===route||id==='stock'&&stockActive(route),id==='stock'?`aria-expanded="${expanded}"`:'')+(id==='stock'&&expanded?`<div class="subnav">${stocks.map(([sid,n,si])=>navButton(sid,n,si,sid===route)).join('')}</div>`:'')).join('')}</nav><div class="sidebar-account">${av}<div><b>${E(prof.name)}</b><div class="muted">${role==='owner'?'Owner':'Kasir'}</div></div></div>`;
}
export function bottomNav(route){
  const role=settingsStore.getRole();
  const items=role==='owner'?[['dashboard','Beranda','home'],['transactions','Transaksi','receipt'],['cashier','Tambah','plus'],['stock','Stok','package'],['menu','Menu','menu']]:[['dashboard','Beranda','home'],['transactions','Transaksi','receipt'],['cashier','Tambah','plus'],['stock','Stok','package']];
  return `<nav class="bottom-inner" aria-label="Navigasi smartphone">${items.map(([id,label,ic])=>id==='cashier'?`<button class="bottom-btn add" data-nav="cashier" aria-label="Tambah transaksi"><span class="fab">${I('plus',28)}</span><span>Tambah</span></button>`:`<button class="bottom-btn ${id===route||id==='stock'&&stockActive(route)||id==='menu'&&menuRoutes.some(n=>n[0]===route)?'active':''}" data-nav="${id}" aria-label="${label}">${I(ic,24)}<span>${label}</span></button>`).join('')}</nav>`;
}
export function routeList(routes){return `<div class="panel menu-list">${routes.map(([id,label,ic])=>`<button class="menu-row" data-nav="${id}">${I(ic,22)}<span>${E(label)}</span>${I('chevron',18)}</button>`).join('')}</div>`;}

