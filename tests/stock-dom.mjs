import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
function verifyStockDom(jsApp,jsKit,assert){
  // Actual bundled JavaScript with a minimal DOM event harness, not browser/layout testing.
  function environment(){
    const doc={activeElement:null,dialog:null};
    class Element{
      constructor(){this._html='';this.children=new Map();this.events={};this.value='';this.dataset={};this.attrs={};this.isConnected=true;const classes=new Set();this.classList={toggle:(n,v)=>{if(v)classes.add(n);else classes.delete(n)},contains:n=>classes.has(n)};}
      set innerHTML(s){this._html=s;this.children.clear()}
      get innerHTML(){return this._html}
      querySelector(sel){if(!this.children.has(sel))this.children.set(sel,new Element());return this.children.get(sel)}
      querySelectorAll(){return []}
      addEventListener(n,f){(this.events[n]??=[]).push(f)}
      fire(n,ev={}){for(const f of this.events[n]??[])f(ev)}
      setAttribute(k,v){this.attrs[k]=v}
      removeAttribute(k){delete this.attrs[k]}
      focus(){doc.activeElement=this}
      scrollIntoView(){}
      append(el){doc.dialog=el}
      showModal(){doc.dialog=this}
      close(v){this.returnValue=v;this.fire('close')}
      remove(){this.isConnected=false;if(doc.dialog===this)doc.dialog=null}
    }
    const app=new Element();doc.body=new Element();doc.getElementById=()=>app;doc.createElement=()=>new Element();doc.querySelector=()=>null;
    return {doc,win:{scrollTo(){},matchMedia(){return {matches:true}}},app};
  }
  const results=[],check=(name,f)=>{f();results.push(name)};
  const {doc,win,app}=environment();
  const {stockEngine:engine,catalogStore:catalog}=new Function('document','window',jsApp+'\nreturn {stockEngine,catalogStore};')(doc,win),root=app.querySelector('#page');
  const has=(text,part)=>assert(text.includes(part),'Missing '+part);
  const nav=target=>app.fire('click',{target:{closest:s=>s==='[data-nav]'?{dataset:{nav:target},closest:()=>null}:null}});
  const click=(action,id,mode)=>root.fire('click',{target:{closest:s=>s==='[data-a]'?{dataset:{a:action,id:String(id??''),mode},closest:()=>null}:null}});
  const input=(name,value)=>root.fire('input',{target:{name,value:String(value),closest:s=>s==='#stock-form'?root:null}});
  const change=(name,value)=>root.fire('change',{target:{name,value:String(value)}});
  const save=()=>root.fire('submit',{target:{id:'stock-form'},preventDefault(){}});
  function pick(...ids){click('stk-pick');const d=doc.dialog;assert(d,'picker missing');const ls=d.querySelector('[data-picker-list]');for(const id of ids)ls.fire('change',{target:{type:'checkbox',value:String(id),checked:true}});d.querySelector('[data-picker-confirm]').fire('click');}
  check('App starts with dashboard, catalogue and stock routing',()=>{has(root.innerHTML,'Beranda');nav('catalog');has(root.innerHTML,'Layanan &amp; Produk');has(root.innerHTML,'Pomade Matte');nav('restock');has(root.innerHTML,'Tambah Restock');assert(!root.innerHTML.includes('Modul belum tersedia.'));});
  check('Restock form, multi-item picker and integrated WAC',()=>{click('stk-add');has(root.innerHTML,'Tambah Restock');pick(11,13);has(root.innerHTML,'qty_11');has(root.innerHTML,'qty_13');input('qty_11','10');input('price_11','45000');input('qty_13','12');click('stk-mode',13,'total');input('price_13','200000');has(root.querySelector('#stock-summary').innerHTML,'Rp650.000');save();has(root.innerHTML,'Kembali ke Restock');has(root.innerHTML,'RST-000001');assert(catalog.find('product',11).stock===20&&catalog.find('product',11).buy===42500);nav('catalog');has(root.innerHTML,'Rp42.500');});
  check('Usage validation, cost, blocked restock void and successful usage void',()=>{nav('usage');click('stk-add');click('stk-pick');const d=doc.dialog,ls=d.querySelector('[data-picker-list]');has(ls.innerHTML,'Pomade Gloss');assert(!ls.innerHTML.includes('Krim Pewarna'));for(const id of [11,17])ls.fire('change',{target:{type:'checkbox',value:String(id),checked:true}});d.querySelector('[data-picker-confirm]').fire('click');input('qty_11','21');save();assert(engine.list('usage').length===1);input('qty_11','3');input('qty_17','8');save();has(root.innerHTML,'Rp383.500');assert(catalog.find('product',11).stock===17&&catalog.find('product',17).stock===0);nav('restock');click('stk-detail','RST-000001');click('stk-void');has(doc.dialog.innerHTML,'Transaksi tidak dapat dibatalkan');doc.dialog.close('cancel');nav('usage');click('stk-detail','OPS-000002');click('stk-void');const field=doc.dialog.querySelector('#void-reason');field.value='Salah input';field.fire('input');doc.dialog.querySelector('[data-reason-confirm]').fire('click');has(root.innerHTML,'Dibatalkan');assert(catalog.find('product',11).stock===20&&catalog.find('product',17).stock===8);});
  check('Adjustment form, mixed signs, zero skip and reversal',()=>{nav('adjustment');click('stk-add');pick(11,14,17);input('actual_11','18');change('reason_11','lost');input('actual_14','2');change('reason_14','count');input('actual_17','8');save();has(root.innerHTML,'ADJ-000001');has(root.innerHTML,'−Rp1.000');assert(engine.find('ADJ-000001').lines.length===2);assert(catalog.find('product',11).stock===18&&catalog.find('product',14).stock===2);click('stk-void');const f=doc.dialog.querySelector('#void-reason');f.value='Salah hitung';f.fire('input');doc.dialog.querySelector('[data-reason-confirm]').fire('click');assert(catalog.find('product',11).stock===20&&catalog.find('product',14).stock===0);has(root.innerHTML,'Dibatalkan');});
  check('Adjustment conflict requires fresh count and retains other inputs',()=>{click('stk-back');click('stk-add');pick(11,13);input('actual_11','19');change('reason_11','lost');input('actual_13','25');change('reason_13','count');const r=engine.post('usage',{date:engine.dateKey(),lines:[{pid:11,qty:1}]});assert(r.ok);save();has(root.innerHTML,'Stok telah berubah');click('stk-recheck');has(root.innerHTML,'name="actual_11" type="number" value=""');has(root.innerHTML,'name="actual_13" type="number" value="25"');});
  check('UI Kit initializes shared actions',()=>{const k=environment();new Function('document','window',jsKit)(k.doc,k.win);has(k.app.innerHTML,'UI Kit');has(k.app.innerHTML,'Quantity stepper');});
  return results;
}
const extract=html=>html.match(/<script>\(\(\)=>\{\n([\s\S]*)\n\}\)\(\);<\/script>/)[1];
const read=p=>extract(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
for(const name of verifyStockDom(read('preview.html'),read('ui-kit-preview.html'),assert.ok))console.log('PASS',name);
