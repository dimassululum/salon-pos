import { catalogStore } from './catalog-store.js';
export function createStockEngine(getProducts, clock=()=>new Date(), seedUsage=true) {
  const SCALE=1000000n, MAX=BigInt(Number.MAX_SAFE_INTEGER)*SCALE;
  const types={restock:{prefix:'RST',label:'Restock'},usage:{prefix:'OPS',label:'Pemakaian operasional'},adjustment:{prefix:'ADJ',label:'Koreksi stok'},sale:{prefix:'SLS',label:'Penjualan'}};
  const reasons={count:'Selisih stok fisik',damage:'Produk rusak',lost:'Produk hilang',expired:'Kedaluwarsa',other:'Lainnya'};
  const transactions=[],next={restock:1,usage:1,adjustment:1,sale:1};
  let sequence=0;
  const num=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()!==''?Number(v):NaN;
  const integer=(v,min=0)=>Number.isSafeInteger(num(v))&&num(v)>=min;
  const decimal=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER;
  const rounded=(n,d)=> (n+d/2n)/d;
  const micros=v=>BigInt(Math.round(v*1e6)); // initial master normally whole Rupiah
  const unitMicros=v=>Number.isSafeInteger(v)?BigInt(v)*SCALE:micros(v);
  const toNumber=v=>Number(v)/1e6;
  const dateKey=(d=clock())=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Jakarta'}).format(d);
  const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  const formatDate=s=>new Intl.DateTimeFormat('id-ID',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
  const get=id=>getProducts().find(p=>p.id===id);
  const revision=p=>p.stockRevision??0;
  function snapshot(p) {
    const valid=decimal(p.buy);
    const wac=typeof p.wacMicros==='bigint'?p.wacMicros:valid?unitMicros(p.buy):null;
    const value=typeof p.valueMicros==='bigint'?p.valueMicros:wac===null?(p.stock===0?0n:null):BigInt(p.stock)*wac;
    return {qty:p.stock,wac,value,revision:revision(p)};
  }
  function eligible(kind,p){return kind==='restock'?p.active:kind==='usage'?p.stock>0:kind==='sale'?p.active&&p.stock>0:kind==='adjustment'}
  const reasonKeys=delta=>delta>0?['count','other']:Object.keys(reasons);
  function amount(q,mode,price){
    if(!integer(q,1)||!integer(price)||!['unit','total'].includes(mode))return null;
    const value=BigInt(num(price))*SCALE*(mode==='unit'?BigInt(num(q)):1n);
    return value<=MAX?value:null;
  }
  function money(v,places=0) {
    if(typeof v!=='bigint')return '—';
    const sign=v<0n?'−':'',abs=v<0n?-v:v;
    const step=10n**BigInt(6-places),n=rounded(abs,step),base=10n**BigInt(places);
    const fraction=places?(n%base).toString().padStart(places,'0').replace(/0+$/,''):'';
    return sign+'Rp'+(n/base).toLocaleString('id-ID')+(fraction?','+fraction:'');
  }
  function prepare(kind,input,role='owner'){
    const errors={},conflicts=[],lines=[],seen=new Set();
    if(!types[kind])return {errors:{global:'Aktivitas stok tidak valid.'},conflicts,lines};
    if(!['owner','cashier'].includes(role)||(kind==='adjustment'&&role!=='owner'))errors.global='Akses tidak diizinkan.';
    const today=dateKey();
    if(!validDate(input.date)||input.date>today||(kind==='adjustment'&&input.date!==today))errors.date='Tanggal transaksi tidak valid.';
    if(!Array.isArray(input.lines)||input.lines.length===0){errors.global='Tambahkan minimal satu produk.';return {errors,conflicts,lines};}
    for(const raw of input.lines){
      const id=raw.pid,p=get(id);
      if(!p||seen.has(id)){errors.global='Produk tidak valid atau duplikat.';continue;}
      seen.add(id);
      if(!Number.isSafeInteger(p.stock)||p.stock<0){errors.global='Data persediaan tidak valid.';continue;}
      const before=snapshot(p);
      if(kind==='adjustment'&&(raw.expectedStock!==p.stock||raw.expectedRevision!==revision(p))){conflicts.push({pid:id,name:p.name,before:raw.expectedStock,after:p.stock});continue;}
      if(!eligible(kind,p)){errors['qty_'+id]=kind==='usage'||kind==='sale'?'Stok tidak tersedia atau produk nonaktif.':'Produk tidak aktif.';continue;}
      let qty,delta,value,cost,after,reason='',explanation='';
      if(kind==='restock'){
        if(!integer(raw.qty,1)){errors['qty_'+id]='Masukkan bilangan bulat minimal 1.';continue;}
        qty=num(raw.qty);delta=qty;
        value=amount(qty,raw.mode,raw.price);
        if(value===null){errors['price_'+id]='Masukkan harga beli Rupiah yang valid.';continue;}
        if(before.qty>0&&(before.wac===null||before.value===null)){errors.global='Harga pokok '+p.name+' tidak valid.';continue;}
        const newQty=p.stock+qty,newValue=(before.qty===0?0n:before.value)+value;
        if(!Number.isSafeInteger(newQty)||newValue>MAX){errors.global='Jumlah atau nilai persediaan melebihi batas.';continue;}
        cost=rounded(value,BigInt(qty));after={qty:newQty,value:newValue,wac:rounded(newValue,BigInt(newQty))};
      }else {
        if(kind==='usage'||kind==='sale'){
          if(!integer(raw.qty,1)||num(raw.qty)>p.stock){errors['qty_'+id]='Jumlah harus 1 sampai stok tersedia.';continue;}
          qty=num(raw.qty);delta=-qty;
        }else{
          if(!integer(raw.actual)){errors['actual_'+id]='Masukkan bilangan bulat minimal 0.';continue;}
          delta=num(raw.actual)-p.stock;qty=Math.abs(delta);
          if(delta===0)continue;
          if(!reasonKeys(delta).includes(raw.reason)){errors['reason_'+id]='Pilih alasan koreksi.';continue;}
          reason=raw.reason;explanation=reason==='other'?String(raw.explanation??'').trim():'';
          if(reason==='other'&&!explanation){errors['explanation_'+id]='Penjelasan wajib diisi.';continue;}
        }
        if(before.wac===null||before.value===null||before.wac<0n||before.value<0n){errors.global='Harga pokok '+p.name+' tidak valid.';continue;}
        cost=before.wac;
        const newQty=before.qty+delta;
        value=BigInt(qty)*cost;
        if(delta<0){if(newQty===0||value>before.value)value=before.value;}
        const newValue=before.value+(delta>0?value:-value);
        if(newValue>MAX){errors.global='Nilai persediaan melebihi batas.';continue;}
        after={qty:newQty,value:newValue,wac:before.wac};
      }
      lines.push({pid:id,name:p.name,qty,delta,cost,value,before,after,reason,explanation,mode:raw.mode});
    }
    if(!conflicts.length&&!Object.keys(errors).length&&!lines.length)errors.global='Minimal satu produk harus memiliki selisih stok.';
    if(conflicts.length)errors.global='Stok telah berubah. Periksa kembali stok fisik.';
    return {errors,conflicts,lines};
  }
  function apply(line,tx,reverse=false){
    const p=get(line.pid),state=reverse?line.before:line.after;
    p.stock=state.qty;p.wacMicros=state.wac;p.valueMicros=state.value;
    p.buy=state.wac===null?null:toNumber(state.wac);
    p.stockRevision=sequence;
    const date=reverse?dateKey():tx.date;
    p.history.push({date:formatDate(date),dateISO:date,type:reverse?'Pembatalan '+types[tx.kind].label:types[tx.kind].label,
      delta:reverse?-line.delta:line.delta,cost:toNumber(line.cost),after:state.qty,ref:tx.id,posted:reverse?tx.voidedAt:tx.posted,actor:reverse?tx.voidedBy:tx.actor,sequence,valueMicros:line.value,reason:reverse?tx.voidReason:line.reason});
  }
  function post(kind,input,role='owner'){
    const checked=prepare(kind,input,role);
    if(Object.keys(checked.errors).length)return {ok:false,...checked};
    const id=types[kind].prefix+'-'+String(next[kind]++).padStart(6,'0');
    const tx={id,kind,date:input.date,posted:clock().toISOString(),actor:role==='owner'?'Owner':'Kasir',sequence:++sequence,voided:false,note:String(input.note??'').trim(),lines:checked.lines};
    tx.lines.forEach(l=>apply(l,tx));transactions.unshift(tx);return {ok:true,tx};
  }
  const find=id=>transactions.find(t=>t.id===id);
  const canVoid=(id,role='owner')=>{const t=find(id);return !!(role==='owner'&&t&&!t.voided&&t.lines.every(l=>get(l.pid)&&revision(get(l.pid))===t.sequence));};
  function voidTransaction(id,reason,role='owner'){
    const tx=find(id);
    if(!canVoid(id,role))return {ok:false,error:role!=='owner'?'Akses tidak diizinkan.':'Transaksi tidak dapat dibatalkan karena sudah terdapat pergerakan berikutnya atau transaksi telah dibatalkan.'};
    if(!String(reason??'').trim())return {ok:false,error:'Alasan pembatalan wajib diisi.'};
    Object.assign(tx,{voided:true,voidReason:String(reason).trim(),voidedAt:clock().toISOString(),voidedBy:'Owner',voidSequence:++sequence});
    tx.lines.forEach(l=>apply(l,tx,true));return {ok:true,tx};
  }
  // Preserve the original catalogue seed, linking its existing usage to a transaction.
  if(seedUsage){
    const p=get(12),h=p?.history?.find(x=>x.type.toLowerCase()==='pemakaian operasional');
    if(h&&p.stock===h.after&&decimal(h.cost)){
      const wac=unitMicros(h.cost),qty=-h.delta,seq=++sequence;
      const before={qty:h.after+qty,wac,value:BigInt(h.after+qty)*wac,revision:0};
      const after={qty:h.after,wac,value:BigInt(h.after)*wac};
      const id='OPS-'+String(next.usage++).padStart(6,'0'),date='2026-12-12',posted='2026-12-12T02:00:00.000Z';
      transactions.push({id,kind:'usage',date,posted,actor:'Owner',sequence:seq,voided:false,note:'',lines:[{pid:p.id,name:p.name,qty,delta:-qty,cost:wac,value:BigInt(qty)*wac,before,after,reason:'',explanation:''}]});
      p.stockRevision=seq;Object.assign(h,{ref:id,dateISO:date,posted,actor:'Owner',sequence:seq,valueMicros:BigInt(qty)*wac});
    }
  }
  return {types,reasons,reasonKeys,integer,amount,money,dateKey,formatDate,get,eligible,revision,snapshot,prepare,post,find,canVoid,voidTransaction,list:kind=>transactions.filter(t=>t.kind===kind)};
}
export const stockEngine=createStockEngine(()=>catalogStore.list('product'));
