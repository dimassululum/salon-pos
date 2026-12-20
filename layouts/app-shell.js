import { E } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { sidebar,bottomNav } from '../components/navigation.js';
import { settingsStore } from '../services/settings-store.js';
export function createShell(root){
  root.innerHTML=`<div class="shell"><aside id="side"></aside><div class="workspace"><header><button class="icon-action ghost collapse" data-nav="collapse" aria-label="Ringkas navigasi">${I('menu')}</button><div class="logo mobile-logo">Salon<span>POS</span></div><div class="account" id="shell-account"></div></header><main id="page"></main><div id="bottom"></div></div></div>`;
  let collapsed=false;const main=root.querySelector('#page'),shell=root.querySelector('.shell');
  function renderAccount(){
    const prof=settingsStore.getProfile(),role=settingsStore.getRole();
    const initial=(prof.name||'S').trim().charAt(0).toUpperCase()||'S';
    const av=prof.logoDataUrl?`<span class="avatar"><img src="${E(prof.logoDataUrl)}" alt=""></span>`:`<span class="avatar">${E(initial)}</span>`;
    const backOwner=role==='cashier'?'<button type="button" class="btn sm role-pill" data-nav="role-owner" title="Kembali ke mode Owner">Mode Kasir · Kembali ke Owner</button>':'';
    const node=root.querySelector('#shell-account');
    if(node)node.innerHTML=`${backOwner}<span>${E(prof.name)}</span>${av}`;
  }
  return {main,update(route,expanded,hideBottom=false){renderAccount();root.querySelector('#side').innerHTML=sidebar(route,expanded);root.querySelector('#bottom').innerHTML=bottomNav(route);shell.classList.toggle('hide-bottom',hideBottom||route==='cashier');shell.classList.toggle('collapsed',collapsed);},toggle(){collapsed=!collapsed;}};
}

