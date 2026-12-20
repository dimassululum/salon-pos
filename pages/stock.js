import { E } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { B,iconButton } from '../components/actions.js';
import { F,showFieldErrors } from '../components/forms.js';
import { thumb,statusLabel,D,emptyState } from '../components/data-display.js';
import { notification,toast } from '../components/feedback.js';
import { heroStat,filterButton,filterChips,listCard,detailHead,cardSection,detailLine,summaryRows,infoBlock,actionBar,openFilterSheet } from '../components/list-kit.js';
import { showDialog,showProductPicker,showReasonDialog } from '../components/overlays.js';
import { catalogStore } from '../services/catalog-store.js';
import { stockEngine } from '../services/stock-engine.js';
export function createStockPage(root,onView,isActive){
  const e=stockEngine;
  const configs={restock:{title:'Restock',add:'Tambah Restock',summary:'Total Restock'},usage:{title:'Pemakaian Operasional',add:'Tambah Pemakaian',summary:'Total Pemakaian'},adjustment:{title:'Koreksi Stok',add:'Tambah Koreksi Stok',summary:'Total Koreksi'}};
  let kind='restock',view='list',query='',period='month',statusFilter='recorded',from='',to='',selected=null,draft=null,notice='',conflicts=[],attempted=false;
  const cfg=()=>configs[kind],todayISO=()=>e.dateKey(),pFor=l=>e.get(l.pid),isRest=()=>kind==='restock',isUsage=()=>kind==='usage',isAdj=()=>kind==='adjustment';
  const sum=(arr,fn)=>arr.reduce((s,l)=>s+fn(l),0);
  const sumBig=(arr,fn)=>arr.reduce((s,l)=>s+fn(l),0n);
  const pos=ls=>sum(ls,l=>Math.max(0,l.delta)),neg=ls=>sum(ls,l=>Math.max(0,-l.delta));
  const posValue=ls=>sumBig(ls,l=>l.delta>0?l.value:0n),negValue=ls=>sumBig(ls,l=>l.delta<0?l.value:0n);
  const netValue=ls=>posValue(ls)-negValue(ls);
  const total=ls=>sumBig(ls,l=>l.value);
  const sign=d=>d>0?'+':d<0?'−':'',color=d=>d>0?'green':d<0?'red':'muted';
  const signedQty=d=>sign(d)+Math.abs(d);
  const signedMoney=(d,v)=>sign(d)+e.money(v);
  const option=(v,l,s)=>`<option value="${E(v)}" ${v===s?'selected':''}>${E(l)}</option>`;
  const statusMark=r=>statusLabel(r.voided?'Dibatalkan':'Tercatat',r.voided?'error':'success',r.voided?'':'check');
  const timeLabel=s=>new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'}).format(new Date(s));
  const back=()=>`<button type="button" class="back" data-a="stk-back" aria-label="Kembali">${I('back')}</button>`;
  const head=title=>`<div class="formtop">${back()}<h1>${E(title)}</h1></div>`;
  const shell=html=>{root.innerHTML=`${notice?toast(notice):''}${html}`;onView(view);};
  function resetFilters(){query='';period='month';statusFilter='recorded';from=todayISO().slice(0,7)+'-01';to=todayISO();}
  function filtered(){
    const q=query.trim().toLowerCase(),today=todayISO();
    return e.list(kind).filter(t=>(statusFilter==='all'||(statusFilter==='void'?t.voided:!t.voided))&&
      (period==='all'||period==='today'&&t.date===today||period==='month'&&t.date.slice(0,7)===today.slice(0,7)||period==='custom'&&from&&to&&from<=to&&t.date>=from&&t.date<=to)&&
      (!q||(t.id+' '+t.lines.map(l=>l.name).join(' ')).toLowerCase().includes(q)));
  }
  const movementSummary=ls=>`<div class="stock-qty-summary">${pos(ls)>0?`<strong class="green">+${pos(ls)} unit</strong>`:''}${neg(ls)>0?`<strong class="red">−${neg(ls)} unit</strong>`:''}</div>`;
  const recordQty=t=>`${t.lines.length} produk${isAdj()?'':`<div class="muted">${sum(t.lines,l=>l.qty)} unit</div>`}`;
  const recordValue=t=>isAdj()?movementSummary(t.lines):`<strong>${e.money(total(t.lines))}</strong>`;
  const action=t=>iconButton('stk-detail','eye','Detail '+t.id,`data-id="${t.id}"`);
  const PERIODS=[['month','Bulan ini'],['today','Hari ini'],['all','Semua tanggal'],['custom','Rentang tanggal']];
  const STATUSES=[['recorded','Tercatat'],['all','Semua status'],['void','Dibatalkan']];
  const label=(arr,v)=>arr.find(x=>x[0]===v)?.[1]||'';
  const DEFAULTS={period:'month',statusFilter:'recorded'};
  const activeCount=()=>(period!=='month'?1:0)+(statusFilter!=='recorded'?1:0);
  const rangeInvalid=()=>period==='custom'&&(!from||!to||from>to);
  const signedValue=v=>(v>0n?'+':v<0n?'−':'')+e.money(v<0n?-v:v);
  const rowAmount=t=>isAdj()?signedValue(netValue(t.lines)):e.money(total(t.lines));
  function heroMarkup(){
    if(rangeInvalid())return '';
    const rows=filtered(),per=label(PERIODS,period).toLowerCase();
    if(statusFilter==='void')return heroStat({label:'Transaksi dibatalkan',total:String(rows.length),sub:`transaksi · ${per}`,tone:'void'});
    const ok=rows.filter(t=>!t.voided),all=ok.flatMap(t=>t.lines);
    if(isAdj())return heroStat({label:`Perubahan nilai persediaan · ${per}`,total:signedValue(netValue(all)),sub:`${ok.length} transaksi`});
    return heroStat({label:`${isRest()?'Total pembelian':'Total biaya pemakaian'} · ${per}`,total:e.money(total(all)),sub:`${ok.length} transaksi`});
  }
  function chipsMarkup(){
    const chips=[];
    if(period!=='month')chips.push({key:'period',label:label(PERIODS,period)});
    if(statusFilter!=='recorded')chips.push({key:'status',label:label(STATUSES,statusFilter)});
    return filterChips('stk-chip-remove',chips);
  }
  function listRows(){
    if(rangeInvalid())return `<div class="stock-list-error">${notification('error','Pilih tanggal awal dan akhir yang valid.','Rentang tanggal tidak valid')}</div>`;
    const rows=filtered();
    if(!rows.length)return emptyState('Tidak ada transaksi '+cfg().title.toLowerCase()+'.',B('stk-reset','Reset filter'))+`<div class="foot">0 transaksi</div>`;
    return `<div class="desktop-data tablewrap"><table class="stock-table"><thead><tr><th>Transaksi</th><th>Produk</th><th>${isAdj()?'Selisih stok':isRest()?'Total':'Total biaya'}</th><th>Status</th><th>Aksi</th></tr></thead><tbody>${rows.map(t=>`<tr><td><button class="namebutton" type="button" data-a="stk-detail" data-id="${t.id}">${t.id}</button><div class="muted">${e.formatDate(t.date)}</div></td><td>${recordQty(t)}</td><td>${recordValue(t)}</td><td>${statusMark(t)}</td><td>${action(t)}</td></tr>`).join('')}</tbody></table></div><div class="mobile-data">${rows.map(t=>listCard({action:'stk-detail',id:t.id,title:t.id,amount:rowAmount(t),sub:`${e.formatDate(t.date)} · ${t.lines.length} produk${isAdj()?'':` · ${sum(t.lines,l=>l.qty)} unit`}`,badge:t.voided?statusMark(t):'',muted:t.voided})).join('')}</div><div class="foot">${rows.length} transaksi</div>`;
  }
  const selectField=(id,aria,opts,cur)=>`<div class="filter stock-status"><select id="${id}" aria-label="${aria}">${opts.map(([v,l])=>option(v,l,cur)).join('')}</select></div>`;
  function refreshList(){
    const set=(sel,h)=>{const n=root.querySelector(sel);if(n)n.innerHTML=h;};
    set('#stock-rows',listRows());set('#stock-hero',heroMarkup());set('#stock-chips',chipsMarkup());
    const f=root.querySelector('.lk-filter-btn');if(f)f.outerHTML=filterButton('stk-filter',activeCount());
  }
  function list(){
    shell(`<h1 class="route-title">${cfg().title}</h1><div class="stock-lk"><div id="stock-hero">${heroMarkup()}</div><section class="panel"><div class="toolbar lk-toolbar stock-toolbar"><div class="search">${I('search',18)}<input id="stock-search" type="search" value="${E(query)}" placeholder="Cari transaksi atau produk..." aria-label="Cari nomor transaksi atau produk"></div>${filterButton('stk-filter',activeCount())}<div class="lk-inline-filters">${selectField('stock-period','Filter tanggal',PERIODS,period)}${selectField('stock-status','Filter status',STATUSES,statusFilter)}</div>${B('stk-add',I('plus',16)+' '+cfg().add,'primary')}</div><div class="lk-inline-filters">${period==='custom'?`<div class="two stock-date-range">${F('Dari','stock-from',from,'date',`max="${todayISO()}"`)}${F('Sampai','stock-to',to,'date',`min="${E(from)}" max="${todayISO()}"`)}</div>`:''}</div><div id="stock-chips">${chipsMarkup()}</div><div id="stock-rows">${listRows()}</div></section></div>`);
  }
  function openSheet(){
    openFilterSheet({groups:[{key:'period',title:'Tanggal',options:PERIODS},{key:'statusFilter',title:'Status',options:STATUSES}],values:{period,statusFilter,from,to},defaults:DEFAULTS,today:todayISO(),onApply:v=>{({period,statusFilter,from,to}=v);list();}});
  }
  function startForm(){
    draft={date:todayISO(),lines:[],note:''};attempted=false;conflicts=[];notice='';view='add';form();window.scrollTo(0,0);
  }
  const qtyValid=l=>e.integer(l.qty,1)&&(!isUsage()||Number(l.qty)<=pFor(l).stock);
  const actualValid=l=>e.integer(l.actual);
  const delta=l=>actualValid(l)?Number(l.actual)-l.expectedStock:0;
  const restAmount=l=>e.amount(l.qty,l.mode,l.price);
  function reasonsMarkup(l){
    if(!actualValid(l))return '';
    const d=delta(l);
    if(d===0)return '<div class="muted">Tidak ada selisih. Produk ini tidak akan dicatat sebagai koreksi.</div>';
    return `<label class="field">Alasan koreksi *<select name="reason_${l.pid}">${option('','Pilih alasan',l.reason)}${e.reasonKeys(d).map(k=>option(k,e.reasons[k],l.reason)).join('')}</select><span class="field-error" data-error="reason_${l.pid}" aria-live="polite"></span></label>${l.reason==='other'?`<label class="field">Jelaskan alasan *<textarea name="explanation_${l.pid}" rows="2" placeholder="Masukkan alasan koreksi...">${E(l.explanation)}</textarea><span class="field-error" data-error="explanation_${l.pid}" aria-live="polite"></span></label>`:''}${d>0?`<div class="stock-inline-info">${I('info',16)}<span>Jika berasal dari pembelian yang belum dicatat, gunakan Restock.</span></div>`:''}`;
  }
  function itemLive(l){
    if(isRest())return `<span class="muted">Subtotal</span><strong>${e.money(restAmount(l)??0n)}</strong>`;
    if(isUsage())return qtyValid(l)&&Number(l.qty)===pFor(l).stock?notification('warning','Stok akan habis setelah pemakaian.','Stok habis setelah pemakaian'):'';
    return `<span class="muted">Selisih stok</span><strong class="${color(delta(l))}">${actualValid(l)?signedQty(delta(l))+' unit':'—'}</strong>`;
  }
  function itemMarkup(l){
    const p=pFor(l),id=l.pid;
    const desc=isAdj()?E(p.cat||'Tanpa kategori'):(isRest()?'Stok saat ini: ':'Stok tersedia: ')+p.stock+' unit';
    const title=`<div class="stock-item-head"><div class="item">${thumb(p,40)}<div class="grow"><div class="itemname">${E(p.name)}</div><div class="muted">${desc}${!p.active?' · Nonaktif':''}</div></div></div>${iconButton('stk-remove','trash','Hapus '+E(p.name),`data-id="${id}"`)}</div>`;
    let controls='';
    if(isRest()){
      controls=`<div class="stock-rest-fields">${F('Jumlah masuk *','qty_'+id,l.qty,'number','required min="1" step="1" inputmode="numeric"')}<div class="stock-price-fields"><label class="field">Metode harga</label><div class="price-segment" role="group" aria-label="Metode harga ${E(p.name)}">${['unit','total'].map(m=>B('stk-mode',m==='unit'?'Per unit':'Total',l.mode===m?'selected':'',`data-id="${id}" data-mode="${m}" aria-pressed="${l.mode===m}"`)).join('')}</div>${F(l.mode==='unit'?'Harga beli/unit (Rp) *':'Harga total (Rp) *','price_'+id,l.price,'number','required min="0" step="1" inputmode="numeric"','0')}</div></div><div class="stock-item-total" data-live="${id}">${itemLive(l)}</div>`;
    }else if(isUsage()){
      controls=`<div class="stock-pair">${F('Jumlah pemakaian *','qty_'+id,l.qty,'number','required min="1" step="1" inputmode="numeric"')}<label class="field">Sisa stok<input type="text" data-remain="${id}" value="${qtyValid(l)?p.stock-Number(l.qty):'—'}" readonly></label></div><div data-live="${id}" class="stock-line-warning">${itemLive(l)}</div>`;
    }else{
      controls=`<div class="stock-pair"><label class="field">Stok sistem<input type="text" value="${l.expectedStock}" readonly></label>${F('Stok fisik aktual *','actual_'+id,l.actual,'number','required min="0" step="1" inputmode="numeric"','Isi jumlah')}</div><div class="stock-item-total" data-live="${id}">${itemLive(l)}</div><div class="stock-reasons" data-reasons="${id}">${reasonsMarkup(l)}</div>`;
    }
    return `<div class="stock-item" data-line="${id}">${title}${controls}</div>`;
  }
  function summary(){
    const ls=draft.lines;
    if(isRest())return `<div><strong>Total Restock</strong><div class="muted">${ls.length} produk · ${sum(ls,l=>e.integer(l.qty,1)?Number(l.qty):0)} unit</div></div><strong class="stock-total-value">${e.money(sumBig(ls,l=>restAmount(l)??0n))}</strong>`;
    if(isUsage())return `<strong>Total Pemakaian</strong><strong class="stock-total-value small">${ls.length} produk · ${sum(ls,l=>qtyValid(l)?Number(l.qty):0)} unit</strong>`;
    const changes=ls.filter(l=>actualValid(l)&&delta(l)!==0).map(l=>({delta:delta(l)})),zero=ls.filter(l=>actualValid(l)&&delta(l)===0).length;
    return `<div><strong>Total Koreksi</strong><div class="muted">${changes.length} produk dikoreksi</div>${zero?`<div class="muted">${zero} produk tanpa selisih tidak akan dicatat.</div>`:''}</div><div class="stock-qty-summary"><strong class="green">+${pos(changes)} unit</strong><strong class="red">−${neg(changes)} unit</strong></div>`;
  }
  function conflictMarkup(){
    return conflicts.length?`<div class="stock-conflicts">${notification('warning','Periksa kembali jumlah fisik sebelum menyimpan.','Stok telah berubah')}${conflicts.map(c=>`<div class="stock-item-total"><span>${E(c.name)}</span><strong>${c.before} → ${c.after} unit</strong></div>`).join('')}${B('stk-recheck','Periksa Kembali','primary')}</div>`:'';
  }
  function form(){
    const title=isRest()?'Tambah Restock':isUsage()?'Tambah Pemakaian Operasional':'Tambah Koreksi Stok';
    shell(`${head(title)}<form id="stock-form" class="formpanel stock-form" novalidate><div class="fields"><div class="stock-date">${isAdj()?F('Tanggal','date',e.formatDate(todayISO()),'text','readonly'):F('Tanggal *','date',draft.date,'date',`required max="${todayISO()}"`)}</div><div class="section stock-items-head"><h3>Daftar produk</h3>${B('stk-pick',I('plus',16)+' Tambah Produk')}</div><div id="stock-items">${draft.lines.length?draft.lines.map(itemMarkup).join(''):emptyState('Belum ada produk dipilih.')}</div><label class="field">Catatan <span class="optional">(opsional)</span><textarea name="stock-note" rows="2" placeholder="Tambahkan catatan...">${E(draft.note)}</textarea></label><div class="section stock-summary" id="stock-summary">${summary()}</div><div id="stock-conflicts">${conflictMarkup()}</div><div id="stock-errors" role="alert"></div></div><div class="formfoot">${B('stk-back','Batal')}<button type="submit" class="btn primary" ${conflicts.length?'disabled':''}>Simpan</button></div></form>`);
  }
  function clearError(field){
    const node=root.querySelector(`[name="${field}"]`),err=root.querySelector(`[data-error="${field}"]`);
    if(node){node.removeAttribute('aria-invalid');node.removeAttribute('aria-describedby');}if(err)err.textContent='';
  }
  function fieldError(field,msg){
    clearError(field);
    const node=root.querySelector(`[name="${field}"]`),err=root.querySelector(`[data-error="${field}"]`);
    if(node&&err&&msg){node.setAttribute('aria-invalid','true');err.id='error-'+field;err.textContent=msg;node.setAttribute('aria-describedby',err.id);}
  }
  function refreshLine(l,refreshReasons=false){
    const node=root.querySelector(`[data-live="${l.pid}"]`);if(node)node.innerHTML=itemLive(l);
    if(isUsage()){
      const remain=root.querySelector(`[data-remain="${l.pid}"]`);if(remain)remain.value=qtyValid(l)?pFor(l).stock-Number(l.qty):'—';
      fieldError('qty_'+l.pid,(!qtyValid(l)&&(attempted||l.qty!==''))?(Number(l.qty)>pFor(l).stock?'Jumlah pemakaian melebihi stok tersedia.':'Masukkan jumlah bulat minimal 1 unit.'):'');
    }
    if(isAdj()&&refreshReasons){const el=root.querySelector(`[data-reasons="${l.pid}"]`);if(el)el.innerHTML=reasonsMarkup(l);}
    const summaryNode=root.querySelector('#stock-summary');if(summaryNode)summaryNode.innerHTML=summary();
  }
  function choose(){
    const products=catalogStore.list('product').filter(p=>e.eligible(kind,p)&&!draft.lines.some(l=>l.pid===p.id));
    showProductPicker({products,onSelect:ids=>{
      for(const pid of ids){const p=e.get(pid);if(!p||!e.eligible(kind,p)||draft.lines.some(l=>l.pid===pid))continue;draft.lines.push({pid,qty:'1',price:'',mode:'unit',actual:'',reason:'',explanation:'',expectedStock:p.stock,expectedRevision:e.revision(p)});}
      form();
    }});
  }
  function save(){
    attempted=true;
    const payload={...draft,date:isAdj()?todayISO():draft.date};
    const result=e.post(kind,payload);
    if(!result.ok){
      conflicts=result.conflicts??[];
      if(conflicts.length)form();
      const err=root.querySelector('#stock-errors');
      if(err)err.innerHTML=result.errors.global&&!conflicts.length?notification('error',result.errors.global,'Gagal menyimpan'):'';
      const fields={...result.errors};delete fields.global;showFieldErrors(root,fields);
      if(conflicts.length)root.querySelector('#stock-conflicts')?.scrollIntoView({block:'nearest'});
      return;
    }
    selected=result.tx.id;view='detail';draft=null;conflicts=[];notice=cfg().title+' berhasil disimpan.';detail();window.scrollTo(0,0);
  }
  function recheck(){
    // Retain the rest of the draft; require a fresh physical count for affected items.
    for(const c of conflicts){const l=draft.lines.find(x=>x.pid===c.pid),p=e.get(c.pid);if(l&&p){l.expectedStock=p.stock;l.expectedRevision=e.revision(p);l.actual='';l.reason='';l.explanation='';}}
    conflicts=[];attempted=false;form();
  }
  function dirty(){return view==='add'&&draft&&(draft.lines.length||draft.note.trim()||draft.date!==todayISO());}
  function leave(next){
    if(dirty()){showDialog({title:'Batalkan pengisian?',content:'<p>Data yang belum disimpan akan dibuang.</p>',confirmLabel:'Buang data',cancelLabel:'Lanjut isi',destructive:true,onConfirm:()=>{draft=null;conflicts=[];next();}});}else next();
  }
  function toList(){draft=null;conflicts=[];notice='';view='list';list();window.scrollTo(0,0);}
  function detailRows(t){
    const ls=t.lines;
    const name=l=>`<div class="itemname">${E(l.name)}</div>${isAdj()?`<div class="muted">${E(e.reasons[l.reason])}${l.explanation?': '+E(l.explanation):''}</div>`:`<div class="muted">Stok: ${l.before.qty} → ${l.after.qty}</div>`}`;
    const headCells=isAdj()?'<th>Produk / Alasan</th><th>Stok</th><th>Selisih</th><th>Nilai koreksi</th>':`<th>Produk</th><th>Jumlah</th><th>${isRest()?'Harga beli/unit':'Biaya/unit'}</th><th>Subtotal</th>`;
    const cost=l=>e.money(l.cost,isRest()?2:0);
    const tableRows=ls.map(l=>`<tr><td>${name(l)}</td>${isAdj()?`<td>${l.before.qty} → ${l.after.qty}</td><td class="${color(l.delta)}"><strong>${signedQty(l.delta)}</strong></td><td><strong>${signedMoney(l.delta,l.value)}</strong><div class="muted">${cost(l)}/unit</div></td>`:`<td class="${isUsage()?'red':'green'}">${signedQty(l.delta)}</td><td>${cost(l)}</td><td><strong>${e.money(l.value)}</strong></td>`}</tr>`).join('');
    const line=l=>isAdj()
      ?detailLine({name:l.name,sub:e.reasons[l.reason]+(l.explanation?': '+l.explanation:''),detail:`Stok ${l.before.qty} → ${l.after.qty} · ${signedQty(l.delta)} unit · ${cost(l)}/unit`,amount:signedMoney(l.delta,l.value)})
      :detailLine({name:l.name,sub:`Stok: ${l.before.qty} → ${l.after.qty}`,detail:`${l.qty} unit × ${cost(l)}`,amount:e.money(l.value)});
    return `<div class="desktop-data tablewrap"><table class="stock-detail-table"><thead><tr>${headCells}</tr></thead><tbody>${tableRows}</tbody></table></div><div class="mobile-data">${ls.map(line).join('')}</div>`;
  }
  function summaryCard(t){
    const ls=t.lines;
    let rows;
    if(isAdj()){
      const v=netValue(ls);
      rows=[{label:`Penambahan stok · ${pos(ls)} unit`,value:(pos(ls)?'+':'')+e.money(posValue(ls))},{label:`Pengurangan stok · ${neg(ls)} unit`,value:(neg(ls)?'−':'')+e.money(negValue(ls))},{label:'Perubahan nilai persediaan',value:signedValue(v),grand:true}];
    }else rows=[{label:'Jumlah produk',value:`${ls.length} produk · ${sum(ls,l=>l.qty)} unit`},{label:isRest()?'Total Restock':'Total Biaya Pemakaian',value:e.money(total(ls)),grand:true}];
    const info=[{label:'Dicatat oleh',value:t.actor},{label:'Waktu pencatatan',value:timeLabel(t.posted)}];
    if(t.note)info.push({label:'Catatan',value:t.note});
    return cardSection('',summaryRows(rows)+infoBlock(info));
  }
  function detail(){
    const t=e.find(selected);if(!t){toList();return;}
    shell(`${head('Detail '+cfg().title)}${detailHead({title:t.id,badge:statusMark(t),meta:`${E(e.formatDate(t.date))} · ${E(t.actor)}`})}${t.voided?`<div class="lk-void-note">${notification('error',`Alasan: ${t.voidReason} — ${t.voidedBy} · ${timeLabel(t.voidedAt)}. Jumlah dan nilai persediaan telah dikembalikan.`,'Transaksi dibatalkan')}</div>`:''}${cardSection('Produk',detailRows(t))}${summaryCard(t)}${t.voided?'':actionBar(B('stk-void','Batalkan Transaksi','danger-outline'))}`);
  }
  function blocked(message='Sudah terdapat pergerakan stok berikutnya pada produk dalam transaksi ini.'){
    showDialog({title:'Transaksi tidak dapat dibatalkan',content:`<p>${E(message)}</p>`,confirmLabel:'Tutup',onlyConfirm:true});
  }
  function requestVoid(){
    if(!e.canVoid(selected)){blocked();return;}
    showReasonDialog({title:'Batalkan transaksi?',content:`<p>${isUsage()?'Stok akan dikembalikan dan biaya pemakaian dibatalkan.':'Jumlah dan nilai persediaan akan dikembalikan ke kondisi sebelum transaksi.'}</p>`,onConfirm:reason=>{const r=e.voidTransaction(selected,reason);if(!r.ok){blocked(r.error);return;}notice='Transaksi berhasil dibatalkan.';detail();}});
  }
  root.addEventListener('click',ev=>{
    if(!isActive())return;
    const b=ev.target.closest('[data-a]');if(!b)return;const action=b.dataset.a;
    if(action==='dismiss-toast'){notice='';b.closest('.toast')?.remove();return;}
    if(!action.startsWith('stk-'))return;
    if(action==='stk-add'){startForm();return;}
    if(action==='stk-reset'){resetFilters();period='all';statusFilter='all';list();return;}
    if(action==='stk-filter'){openSheet();return;}
    if(action==='stk-chip-remove'){if(b.dataset.k==='period')period='month';if(b.dataset.k==='status')statusFilter='recorded';list();return;}
    if(action==='stk-detail'){selected=b.dataset.id;view='detail';notice='';detail();window.scrollTo(0,0);return;}
    if(action==='stk-back'){leave(toList);return;}
    if(action==='stk-void'){requestVoid();return;}
    if(view!=='add')return;
    if(action==='stk-pick'){choose();return;}
    if(action==='stk-remove'){const id=Number(b.dataset.id);draft.lines=draft.lines.filter(l=>l.pid!==id);conflicts=conflicts.filter(c=>c.pid!==id);form();return;}
    if(action==='stk-recheck'){recheck();return;}
    if(action==='stk-mode'){
      const l=draft.lines.find(x=>x.pid===Number(b.dataset.id)),mode=b.dataset.mode;if(!l||l.mode===mode)return;
      const val=restAmount(l);
      if(val===null)l.price='';else{const divisor=mode==='unit'?BigInt(Number(l.qty))*1000000n:1000000n;l.price=val%divisor===0n?String(val/divisor):'';}
      l.mode=mode;form();root.querySelector(`[name="price_${l.pid}"]`)?.focus();
    }
  });
  root.addEventListener('input',ev=>{
    if(!isActive())return;const t=ev.target;
    if(view==='list'&&t.id==='stock-search'){query=t.value;refreshList();return;}
    if(view!=='add'||!t.closest('#stock-form'))return;
    if(t.name==='date'&&!isAdj()){draft.date=t.value;clearError('date');return;}
    if(t.name==='stock-note'){draft.note=t.value;return;}
    const m=/^(qty|price|actual|explanation)_(\d+)$/.exec(t.name);if(!m)return;
    const l=draft.lines.find(x=>x.pid===Number(m[2]));if(!l)return;
    const old=actualValid(l)?Math.sign(delta(l)):null;
    l[m[1]]=t.value;clearError(t.name);
    if(m[1]==='actual'){
      const now=actualValid(l)?Math.sign(delta(l)):null;
      if(now===0||now===null||!e.reasonKeys(delta(l)).includes(l.reason)){l.reason='';l.explanation='';}
      refreshLine(l,old!==now);
    }else if(m[1]!=='explanation')refreshLine(l);
  });
  root.addEventListener('change',ev=>{
    if(!isActive())return;const t=ev.target;
    if(view==='list'){
      if(t.id==='stock-period'){period=t.value;list();return;}
      if(t.id==='stock-status'){statusFilter=t.value;refreshList();return;}
      if(t.name==='stock-from'||t.name==='stock-to'){if(t.name==='stock-from'){from=t.value;root.querySelector('[name="stock-to"]').min=from;}else to=t.value;refreshList();}return;
    }
    if(view!=='add')return;const m=/^reason_(\d+)$/.exec(t.name);if(m){const l=draft.lines.find(x=>x.pid===Number(m[1]));if(l){l.reason=t.value;if(l.reason!=='other')l.explanation='';refreshLine(l,true);root.querySelector(`[name="reason_${l.pid}"]`)?.focus();}}
  });
  root.addEventListener('submit',ev=>{if(!isActive()||ev.target.id!=='stock-form')return;ev.preventDefault();if(!conflicts.length)save();});
  return {open(target){kind=target;view='list';notice='';draft=null;conflicts=[];resetFilters();list();},view:()=>view,leave};
}
