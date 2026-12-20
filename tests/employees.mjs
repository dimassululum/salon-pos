import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
function verifyEmployees(jsApp,assert){
  const results=[],check=(name,fn)=>{fn();results.push(name)};
  const doc={activeElement:null,dialog:null};
  class Element{
    constructor(){this._html='';this.children=new Map();this.events={};this.value='';this.dataset={};this.attrs={};this.isConnected=true;const classes=new Set();this.classList={toggle:(n,v)=>{if(v)classes.add(n);else classes.delete(n)},contains:n=>classes.has(n)};}
    set innerHTML(s){this._html=s;this.children.clear()}
    get innerHTML(){return this._html}
    querySelector(s){if(!this.children.has(s))this.children.set(s,new Element());return this.children.get(s)}
    querySelectorAll(){return []}
    addEventListener(n,f){(this.events[n]??=[]).push(f)}
    fire(n,ev={}){for(const f of this.events[n]??[])f(ev)}
    setAttribute(k,v){this.attrs[k]=v}
    removeAttribute(k){delete this.attrs[k]}
    focus(){doc.activeElement=this}
    append(el){doc.dialog=el}
    showModal(){doc.dialog=this}
    close(v){this.returnValue=v;this.fire('close')}
    remove(){this.isConnected=false;if(doc.dialog===this)doc.dialog=null}
  }
  const app=new Element();doc.body=new Element();doc.getElementById=()=>app;doc.createElement=()=>new Element();doc.querySelector=()=>null;
  const win={scrollTo(){},matchMedia(){return {matches:true}}};
  const {employeeStore:store,createEmployeeStore,catalogStore,stockEngine}=new Function('document','window',jsApp+'\nreturn {employeeStore,createEmployeeStore,catalogStore,stockEngine};')(doc,win);
  const root=app.querySelector('#page');
  const has=(html,part)=>assert(html.includes(part),'Missing '+part);
  const nav=target=>app.fire('click',{target:{closest:s=>s==='[data-nav]'?{dataset:{nav:target},closest:()=>null}:null}});
  const click=(action,id)=>root.fire('click',{target:{closest:s=>s==='[data-a]'?{dataset:{a:action,id:String(id??'')},closest:()=>null}:null}});
  const input=(name,value)=>root.fire('input',{target:{name,value:String(value)}});
  const change=(name,value)=>root.fire('change',{target:{name,value:String(value)}});
  const filter=(id,value)=>root.fire('change',{target:{id,value}});
  const save=()=>root.fire('submit',{target:{id:'employee-form'},preventDefault(){}});
  check('Independent master defaults, stable IDs and role boundaries',()=>{const s=createEmployeeStore();assert(s.masters('position').map(m=>m.name).join('|')==='Barber|Hair Stylist|Kasir|Manajer');assert(s.masters('grade').map(m=>m.name).join('|')==='Junior|Senior|Expert');assert(s.list('cashier').length===0&&!s.save(null,{name:'X'},'cashier').ok&&!s.setActive(1,false,'cashier').ok);assert(s.activeForCheckout().length===5&&!('phone' in s.activeForCheckout()[0]));});
  check('Store validation, atomic master creation and duplicate employee names',()=>{const s=createEmployeeStore();assert(!s.save(null,{name:'  '}).ok);assert(!s.save(null,{name:'X',date:'2025-02-30'}).ok);assert(!s.save(null,{name:'X',position:'__new',newPosition:'Therapist',grade:'__new',newGrade:' senior '}).ok&&s.masters('position').length===4);const x=s.save(null,{name:'Andi Pratama',position:'__new',newPosition:'Therapist',grade:'__new',newGrade:'Lead'});assert(x.ok&&x.employee.active&&x.employee.id!==1);assert(s.masters('position').length===5&&s.masters('grade').length===4);});
  check('Edit preserves ID and inactive status; checkout excludes inactive',()=>{const s=createEmployeeStore();s.setActive(1,false);const x=s.save(1,{name:'Andi Baru',position:'1',grade:'3'});assert(x.ok&&x.employee.id===1&&!x.employee.active&&x.employee.grade==='Expert');assert(!s.activeForCheckout().some(e=>e.id===1));s.setActive(1,true);assert(s.activeForCheckout().some(e=>e.id===1));});
  check('App routing, initial employee list, combined filters and reset',()=>{has(root.innerHTML,'Layanan &amp; Produk');nav('employees');has(root.innerHTML,'<h1>Pegawai</h1>');has(root.innerHTML,'5 pegawai');has(root.innerHTML,'Posisi');has(root.innerHTML,'Jabatan');assert(!root.innerHTML.includes('Fajar Ramadhan'));filter('emp-status-filter','all');filter('emp-position-filter','1');filter('emp-grade-filter','2');has(root.querySelector('#emp-results').innerHTML,'2 pegawai');root.fire('input',{target:{id:'emp-search',value:'fajar'}});has(root.querySelector('#emp-results').innerHTML,'1 pegawai');root.fire('input',{target:{id:'emp-search',value:'zzz'}});has(root.querySelector('#emp-results').innerHTML,'Tidak ada hasil.');click('emp-reset');has(root.innerHTML,'5 pegawai');});
  check('Add validation, independent new master values, saved detail and escaping',()=>{click('emp-add');has(root.innerHTML,'Tambah Pegawai');save();assert(store.list().length===7);has(root.querySelector('[data-error="name"]').textContent,'wajib');input('name','<Test>');change('position','__new');input('newPosition','Therapist');change('grade','__new');input('newGrade','Senior');save();assert(store.list().length===7&&store.masters('position').length===4);input('newGrade','Lead');input('phone','08001234');input('date','2026-01-01');input('note','Catatan uji');save();has(root.innerHTML,'Kembali ke Pegawai');has(root.innerHTML,'&lt;Test&gt;');has(root.innerHTML,'Therapist');has(root.innerHTML,'Lead');assert(store.list().length===8&&store.find(8).active);});
  check('Edit disabled initially, draft protection and save',()=>{click('emp-edit');has(root.innerHTML,'Edit Pegawai');has(root.innerHTML,'disabled>Simpan');change('grade','3');assert(root.querySelector('#employee-form button[type="submit"]').disabled===false);click('emp-cancel');has(doc.dialog.innerHTML,'Buang perubahan?');doc.dialog.close('cancel');has(root.innerHTML,'Edit Pegawai');save();has(root.innerHTML,'Expert');assert(store.find(8).grade==='Expert');click('emp-edit');input('name','Unsaved');nav('restock');has(doc.dialog.innerHTML,'Buang perubahan?');doc.dialog.close('cancel');has(root.innerHTML,'Edit Pegawai');nav('restock');doc.dialog.close('confirm');has(root.innerHTML,'Tambah Restock');assert(store.find(8).name==='<Test>');});
  check('Status confirmation, cancel, deactivate, filter and reactivate',()=>{nav('employees');click('emp-detail',8);click('emp-toggle');doc.dialog.close('cancel');assert(store.find(8).active);click('emp-toggle');has(doc.dialog.innerHTML,'Riwayat transaksi dan penghasilan tetap tersimpan');doc.dialog.close('confirm');assert(!store.find(8).active&&!store.activeForCheckout().some(e=>e.id===8));has(root.innerHTML,'Nonaktif');click('emp-back');has(root.innerHTML,'5 pegawai');filter('emp-status-filter','inactive');has(root.querySelector('#emp-results').innerHTML,'3 pegawai');click('emp-detail',8);click('emp-edit');input('note','Nonaktif tetap dapat diedit');save();assert(!store.find(8).active);click('emp-toggle');doc.dialog.close('confirm');assert(store.find(8).active);click('emp-back');has(root.innerHTML,'2 pegawai');});
  check('Catalog and stock state unchanged by employees; mobile and tablet markup present',()=>{assert(catalogStore.find('product',11).stock===10&&stockEngine.list('restock').length===0);nav('catalog');has(root.innerHTML,'Layanan &amp; Produk');nav('employees');has(root.innerHTML,'desktop-data');has(root.innerHTML,'mobile-data');});
  return results;
}
const html=readFileSync(new URL('../preview.html',import.meta.url),'utf8');
const js=html.match(/<script>\(\(\)=>\{\n([\s\S]*)\n\}\)\(\);<\/script>/)[1];
for(const name of verifyEmployees(js,assert.ok))console.log('PASS',name);
