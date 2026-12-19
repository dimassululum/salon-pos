import { I } from '../utils/icons.js';
import { sidebar,bottomNav } from '../components/navigation.js';
export function createShell(root){
  root.innerHTML=`<div class="shell"><aside id="side"></aside><div class="workspace"><header><button class="icon-action ghost collapse" data-nav="collapse" aria-label="Ringkas navigasi">${I('menu')}</button><div class="logo mobile-logo">Salon<span>POS</span></div><div class="account"><span>Studio Barbershop</span><span class="avatar">S</span></div></header><main id="page"></main><div id="bottom"></div></div></div>`;
  let collapsed=false;const main=root.querySelector('#page'),shell=root.querySelector('.shell');
  return {main,update(route,expanded,hideBottom=false){root.querySelector('#side').innerHTML=sidebar(route,expanded);root.querySelector('#bottom').innerHTML=bottomNav(route);shell.classList.toggle('hide-bottom',hideBottom||route==='cashier');shell.classList.toggle('collapsed',collapsed);},toggle(){collapsed=!collapsed;}};
}

