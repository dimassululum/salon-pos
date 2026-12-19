import { E } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { thumb,emptyState } from './data-display.js';
export function showDialog({title,content,confirmLabel='Lanjutkan',destructive=false,onConfirm,onlyConfirm=false,cancelLabel='Batal'}){
  const opener=document.activeElement;const dialog=document.createElement('dialog');dialog.className='dialog';dialog.setAttribute('aria-labelledby','dialog-title');
  dialog.innerHTML=`<h2 id="dialog-title">${E(title)}</h2><div class="dialog-content">${content}</div><form method="dialog" class="formfoot">${onlyConfirm?'':`<button class="btn" value="cancel" autofocus>${E(cancelLabel)}</button>`}<button class="btn ${destructive?'danger':'primary'}" value="confirm">${E(confirmLabel)}</button></form>`;
  document.body.append(dialog);dialog.addEventListener('close',()=>{const yes=dialog.returnValue==='confirm';dialog.remove();if(yes)onConfirm?.();if(opener?.isConnected)opener.focus();else document.querySelector('.formtop .back')?.focus();},{once:true});dialog.showModal();
}

export function showSelection({title,options,onSelect}){
  const opener=document.activeElement,dialog=document.createElement('dialog');dialog.className='dialog sheet';dialog.setAttribute('aria-labelledby','selection-title');
  dialog.innerHTML=`<div class="sheet-handle" aria-hidden="true"></div><div class="selection-head"><h2 id="selection-title">${E(title)}</h2><form method="dialog"><button class="icon-action ghost" value="cancel" aria-label="Tutup">${I('close',18)}</button></form></div><form method="dialog">${options.map(([id,name,icon='package'])=>`<button class="menu-row" value="${E(id)}">${I(icon,20)}<span>${E(name)}</span>${I('chevron',18)}</button>`).join('')}</form>`;
  document.body.append(dialog);dialog.addEventListener('close',()=>{const selected=options.find(([id])=>id===dialog.returnValue);dialog.remove();if(selected)onSelect(selected[0]);else if(opener?.isConnected)opener.focus();},{once:true});dialog.showModal();
}

export function showProductPicker({products,onSelect,title='Pilih Produk'}){
  const opener=document.activeElement,dialog=document.createElement('dialog'),picked=new Set();
  dialog.className='dialog sheet product-picker';dialog.setAttribute('aria-labelledby','product-picker-title');
  dialog.innerHTML=`<div class="sheet-handle" aria-hidden="true"></div><div class="selection-head"><h2 id="product-picker-title">${E(title)}</h2><button type="button" class="icon-action ghost" data-picker-close aria-label="Tutup">${I('close',18)}</button></div><div class="search picker-search">${I('search',18)}<input type="search" placeholder="Cari produk..." aria-label="Cari produk" data-picker-search></div><div class="picker-list" data-picker-list></div><div class="formfoot"><button type="button" class="btn primary" data-picker-confirm disabled>Tambahkan (0)</button></div>`;
  const query=dialog.querySelector('[data-picker-search]'),list=dialog.querySelector('[data-picker-list]'),confirm=dialog.querySelector('[data-picker-confirm]');
  function updateCount(){confirm.disabled=!picked.size;confirm.textContent=`Tambahkan (${picked.size})`;}
  function renderList(){const q=query.value.trim().toLowerCase(),filtered=products.filter(p=>(p.name+' '+(p.cat||'')).toLowerCase().includes(q));list.innerHTML=filtered.length?filtered.map(p=>`<label class="picker-option"><input type="checkbox" value="${p.id}" ${picked.has(p.id)?'checked':''} aria-label="${E(p.name)}">${thumb(p,36)}<span class="grow"><span class="itemname">${E(p.name)}</span><span class="muted picker-cat">${E(p.cat||'Tanpa kategori')}${p.active?'':' · Nonaktif'}</span></span><span class="${p.stock===0?'red':p.stock<=5?'amber':''} picker-stock">${p.stock} unit</span></label>`).join(''):emptyState('Tidak ada produk tersedia.');}
  query.addEventListener('input',renderList);list.addEventListener('change',e=>{if(e.target.type!=='checkbox')return;const id=Number(e.target.value);if(e.target.checked)picked.add(id);else picked.delete(id);updateCount();});
  dialog.querySelector('[data-picker-close]').addEventListener('click',()=>dialog.close('cancel'));confirm.addEventListener('click',()=>{if(picked.size)dialog.close('confirm')});
  dialog.addEventListener('close',()=>{const ok=dialog.returnValue==='confirm';dialog.remove();if(ok)onSelect([...picked]);if(opener?.isConnected)opener.focus();else document.querySelector('[data-a="stk-pick"]')?.focus();},{once:true});
  document.body.append(dialog);renderList();dialog.showModal();query.focus();
}
export function showReasonDialog({title,content,onConfirm,confirmLabel='Ya, Batalkan'}){
  const opener=document.activeElement,dialog=document.createElement('dialog');dialog.className='dialog';dialog.setAttribute('aria-labelledby','reason-dialog-title');
  dialog.innerHTML=`<h2 id="reason-dialog-title">${E(title)}</h2><div class="dialog-content">${content}</div><div class="field reason-field"><label for="void-reason">Alasan pembatalan *</label><textarea id="void-reason" rows="2" placeholder="Masukkan alasan..." required></textarea></div><div class="formfoot"><button type="button" class="btn" data-reason-cancel autofocus>Kembali</button><button type="button" class="btn danger" data-reason-confirm disabled>${E(confirmLabel)}</button></div>`;
  const field=dialog.querySelector('#void-reason'),confirm=dialog.querySelector('[data-reason-confirm]');
  field.addEventListener('input',()=>confirm.disabled=!field.value.trim());dialog.querySelector('[data-reason-cancel]').addEventListener('click',()=>dialog.close('cancel'));confirm.addEventListener('click',()=>{if(field.value.trim())dialog.close('confirm')});
  dialog.addEventListener('close',()=>{const ok=dialog.returnValue==='confirm',reason=field.value.trim();dialog.remove();if(ok&&reason)onConfirm(reason);if(opener?.isConnected)opener.focus();else document.querySelector('.formtop .back')?.focus();},{once:true});
  document.body.append(dialog);dialog.showModal();
}
