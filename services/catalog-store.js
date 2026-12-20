import { services, products } from '../data/catalog.js';
import { today } from '../utils/format.js';
import { settingsStore } from './settings-store.js';
let nextId=30;
export const catalogStore={
  list(kind){return kind==='product'?products:services;},
  defaultCommission(kind){return settingsStore.defaultCommission(kind);},
  find(kind,id){return this.list(kind).find(x=>x.id===id);},
  save(kind,id,info,initial){if(id!==null){const item=this.find(kind,id);Object.assign(item,info);return item;}const item={...info,id:nextId++,active:true};if(kind==='product'){const {buy,stock}=initial;Object.assign(item,{buy,stock,history:stock?[{date:today(),type:'Stok awal',delta:stock,cost:buy,after:stock,ref:'PRD-'+item.id,posted:new Date().toISOString(),actor:'Owner'}]:[]});}this.list(kind).unshift(item);return item;},
  toggle(kind,id){const x=this.find(kind,id);x.active=!x.active;return x;}
};
