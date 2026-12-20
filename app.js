import { createShell } from './layouts/app-shell.js';
import { createCatalog } from './pages/catalog.js';
import { createStockPage } from './pages/stock.js';
import { createEmployeePage } from './pages/employees.js';
import { createPosPage } from './pages/pos.js';
import { createTransactionsPage } from './pages/transactions.js';
import { createPayrollPage } from './pages/payroll.js';
import { createSettingsPage } from './pages/settings.js';
import { createDashboardPage } from './pages/dashboard.js';
import { settingsStore } from './services/settings-store.js';
import { mainRoutes,stockRoutes,visibleStockRoutes,menuRoutes,routeList } from './components/navigation.js';
import { E } from './utils/format.js';
import { showSelection } from './components/overlays.js';
const appRoot=document.getElementById('app');
const appShell=createShell(appRoot);let route='dashboard',expanded=false;
const role=()=>settingsStore.getRole();
const ownerOnlyRoutes=new Set(['catalog','employees','payroll','settings','adjustment','menu']);
const catalogPage=createCatalog(appShell.main,view=>appShell.update(route,expanded,view!=='list'),()=>route==='catalog');
const isStockRoute=target=>stockRoutes.some(n=>n[0]===target);
const stockPage=createStockPage(appShell.main,view=>appShell.update(route,expanded,view!=='list'),()=>isStockRoute(route));
const employeePage=createEmployeePage(appShell.main,view=>appShell.update(route,expanded,view!=='list'),()=>route==='employees');
const posPage=createPosPage(appShell.main,view=>appShell.update(route,expanded,view!=='list'),()=>route==='cashier');
const transactionsPage=createTransactionsPage(appShell.main,view=>appShell.update(route,expanded,view!=='list'),()=>route==='transactions',role);
const payrollPage=createPayrollPage(appShell.main,view=>appShell.update(route,expanded,view!=='list'),()=>route==='payroll',role);
const settingsPage=createSettingsPage(appShell.main,view=>appShell.update(route,expanded,view!=='list'),()=>route==='settings',ev=>{
  if(ev?.backToMenu){route='menu';renderRoute();window.scrollTo(0,0);return;}
  if(ev?.roleChanged&&ev.role==='cashier'){route='dashboard';renderRoute();window.scrollTo(0,0);return;}
  if(ev?.profileChanged)appShell.update(route,expanded,hideBottom());
});
const dashboardPage=createDashboardPage(appShell.main,view=>appShell.update(route,expanded,view!=='list'),()=>route==='dashboard',target=>goTo(target));
const hideBottom=()=>route==='settings'?true:route==='payroll'?payrollPage.view()!=='list':route==='transactions'?transactionsPage.view()!=='list':route==='cashier'?posPage.view()!=='list':route==='employees'?employeePage.view()!=='list':route==='catalog'?catalogPage.view()!=='list':isStockRoute(route)&&stockPage.view()!=='list';
function renderRoute(){
  if(role()!=='owner'&&ownerOnlyRoutes.has(route)){route='dashboard';}
  if(route==='dashboard'){dashboardPage.open();return;}
  if(route==='cashier'){posPage.render();return;}
  if(route==='transactions'){transactionsPage.open();return;}
  if(route==='payroll'){payrollPage.open();return;}
  if(route==='settings'){settingsPage.open();return;}
  if(route==='employees'){employeePage.render();return;}
  if(route==='catalog'){catalogPage.render();return;}
  if(isStockRoute(route)){stockPage.open(route);return;}
  appShell.update(route,expanded);
  const entry=[...mainRoutes,...stockRoutes].find(n=>n[0]===route);
  const title=route==='menu'?'Menu':route==='dashboard'?'Beranda':entry?.[1]||'SalonPOS';
  appShell.main.innerHTML=`<h1 class="route-title">${E(title)}</h1>${route==='stock'?routeList(visibleStockRoutes(role())):route==='menu'?routeList(menuRoutes):'<div class="panel empty"><p>Modul belum tersedia.</p></div>'}`;
}
function goTo(target){
  if(target==='role-owner'){settingsStore.setRole('owner');route='settings';renderRoute();window.scrollTo(0,0);return;}
  if(target===route)return;
  const change=()=>{if(route==='catalog')catalogPage.leave();if(route==='cashier')posPage.leave();route=target;if(isStockRoute(route))expanded=true;renderRoute();window.scrollTo(0,0);};
  if(isStockRoute(route))stockPage.leave(change);else if(route==='employees')employeePage.leave(change);else change();
}
appRoot.addEventListener('click',e=>{const b=e.target.closest('[data-nav]');if(!b)return;const target=b.dataset.nav;if(target==='collapse'){appShell.toggle();appShell.update(route,expanded,hideBottom());return;}if(target==='stock'&&window.matchMedia('(min-width: 1024px) and (orientation:landscape), (min-width:1201px)').matches&&!appRoot.querySelector('.shell').classList.contains('collapsed')&&b.closest('#side')){expanded=!expanded;appShell.update(route,expanded,hideBottom());return;}if(target==='stock'){showSelection({title:'Stok',options:visibleStockRoutes(role()),onSelect:goTo});return;}goTo(target);});
renderRoute();
