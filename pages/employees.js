import { E,rp } from '../utils/format.js';
import { I } from '../utils/icons.js';
import { B,iconButton } from '../components/actions.js';
import { F,showFieldErrors } from '../components/forms.js';
import { status,D,emptyState } from '../components/data-display.js';
import { toast,notification } from '../components/feedback.js';
import { showDialog } from '../components/overlays.js';
import { filterButton,filterChips,listCard,backNav,detailHead,cardSection,infoBlock,actionBar,openFilterSheet } from '../components/list-kit.js';
import { employeeStore } from '../services/employee-store.js';
export function createEmployeePage(root,onView,isActive){
  let view='list',query='',statusFilter='active',positionFilter='all',gradeFilter='all',selected=null,notice='',draft=null,original=null;
  const current=()=>employeeStore.find(selected),master=type=>employeeStore.masters(type);
  const formData=e=>({name:e?.name||'',position:e?.positionId==null?'':String(e.positionId),grade:e?.gradeId==null?'':String(e.gradeId),phone:e?.phone||'',date:e?.date||'',note:e?.note||'',newPosition:'',newGrade:'',salary:e?.salary?String(e.salary):'0',dailyWage:e?.dailyWage?String(e.dailyWage):'0',eligibleServiceComm:e?.eligibleServiceComm??true,eligibleProductComm:e?.eligibleProductComm??true,eligibleTips:e?.eligibleTips??true});
  const effective=d=>({...d,newPosition:d.position==='__new'?d.newPosition:'',newGrade:d.grade==='__new'?d.newGrade:''});
  const dirty=()=>draft&&JSON.stringify(effective(draft))!==JSON.stringify(effective(original));
  const dateLabel=v=>v?new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(v+'T00:00:00Z')):'—';
  const go=v=>{view=v;render();window.scrollTo(0,0);};
  const shell=html=>{root.innerHTML=(notice?toast(notice):'')+html;onView(view);};
  const resetFilters=()=>{query='';statusFilter='active';positionFilter=gradeFilter='all';};
  function filtered(){
    const q=query.trim().toLowerCase();
    return employeeStore.list().filter(e=>(statusFilter==='all'||e.active===(statusFilter==='active'))&&(positionFilter==='all'||String(e.positionId)===positionFilter)&&(gradeFilter==='all'||String(e.gradeId)===gradeFilter)&&(!q||(e.name+' '+e.position+' '+e.grade).toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name,'id',{sensitivity:'base'})||a.id-b.id);
  }
  const option=(value,label,selectedValue)=>'<option value="'+E(value)+'" '+(String(value)===selectedValue?'selected':'')+'>'+E(label)+'</option>';
  function filterSelect(type,value,label){
    return '<div class="filter"><select id="emp-'+type+'-filter" aria-label="'+label+'">'+option('all','Semua '+label.toLowerCase(),value)+master(type).map(m=>option(m.id,m.name,value)).join('')+'</select></div>';
  }
  function rows(){
    const all=employeeStore.list(),a=filtered();
    if(!all.length)return emptyState('Belum ada pegawai.',B('emp-add',I('plus',15)+' Tambah Pegawai','primary'))+'<div class="foot">0 pegawai</div>';
    if(!a.length)return emptyState('Tidak ada hasil.',B('emp-reset','Reset filter'))+'<div class="foot">0 pegawai</div>';
    const action=e=>iconButton('emp-detail','eye','Detail '+E(e.name),'data-id="'+e.id+'"');
    return '<div class="desktop-data tablewrap"><table class="employee-table"><thead><tr><th>Nama pegawai</th><th>Posisi</th><th>Jabatan</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+a.map(e=>'<tr><td><button class="namebutton" data-a="emp-detail" data-id="'+e.id+'">'+E(e.name)+'</button></td><td>'+E(e.position||'—')+'</td><td>'+E(e.grade||'—')+'</td><td>'+status(e)+'</td><td>'+action(e)+'</td></tr>').join('')+'</tbody></table></div><div class="mobile-data">'+a.map(e=>listCard({action:'emp-detail',id:e.id,title:e.name,sub:[e.position,e.grade].filter(Boolean).join(' · '),badge:e.active?'':status(e),muted:!e.active})).join('')+'</div><div class="foot">'+a.length+' pegawai</div>';
  }
  const STATUSES=[['active','Aktif'],['inactive','Nonaktif'],['all','Semua status']];
  const sel=(id,l,opts,cur)=>'<div class="filter"><select id="'+id+'" aria-label="'+l+'">'+opts.map(([v,t])=>option(v,t,cur)).join('')+'</select></div>';
  const masterOpts=(type,label)=>[['all','Semua '+label.toLowerCase()]].concat(master(type).map(m=>[String(m.id),m.name]));
  const activeCount=()=>(statusFilter!=='active'?1:0)+(positionFilter!=='all'?1:0)+(gradeFilter!=='all'?1:0);
  const nameOf=(type,id)=>master(type).find(m=>String(m.id)===id)?.name||'';
  function chipsMarkup(){
    const c=[];
    if(statusFilter!=='active')c.push({key:'status',label:STATUSES.find(x=>x[0]===statusFilter)[1]});
    if(positionFilter!=='all')c.push({key:'position',label:nameOf('position',positionFilter)});
    if(gradeFilter!=='all')c.push({key:'grade',label:nameOf('grade',gradeFilter)});
    return filterChips('emp-chip-remove',c);
  }
  function refresh(){
    const r=root.querySelector('#emp-results');if(r)r.innerHTML=rows();
    const c=root.querySelector('#emp-chips');if(c)c.innerHTML=chipsMarkup();
    const f=root.querySelector('.lk-filter-btn');if(f)f.outerHTML=filterButton('emp-filter',activeCount());
  }
  function openSheet(){
    openFilterSheet({title:'Filter',groups:[{key:'statusFilter',title:'Status',options:STATUSES},{key:'positionFilter',title:'Posisi',options:masterOpts('position','Posisi')},{key:'gradeFilter',title:'Jabatan',options:masterOpts('grade','Jabatan')}],values:{statusFilter,positionFilter,gradeFilter},defaults:{statusFilter:'active',positionFilter:'all',gradeFilter:'all'},onApply:v=>{({statusFilter,positionFilter,gradeFilter}=v);list();}});
  }
  function list(){
    shell('<h1>Pegawai</h1><section class="panel"><div class="toolbar employee-toolbar lk-toolbar"><div class="search">'+I('search',18)+'<input id="emp-search" value="'+E(query)+'" placeholder="Cari pegawai..." aria-label="Cari pegawai"></div>'+filterButton('emp-filter',activeCount())+'<div class="lk-inline-filters"><div class="statusfilter"><select id="emp-status-filter" aria-label="Status">'+STATUSES.map(([v,l])=>option(v,l,statusFilter)).join('')+'</select></div>'+filterSelect('position',positionFilter,'Posisi')+filterSelect('grade',gradeFilter,'Jabatan')+'</div>'+B('emp-add',I('plus',16)+'<span class="lk-cta-label"> Tambah Pegawai</span>','primary lk-cta','aria-label="Tambah Pegawai"')+'</div><div id="emp-chips">'+chipsMarkup()+'</div><div id="emp-results">'+rows()+'</div></section>');
  }
  function masterField(type,label,key){
    const isNew=draft[type]==='__new';
    return '<div class="field"><label for="emp-'+type+'">'+label+'</label><select id="emp-'+type+'" name="'+type+'">'+option('','Pilih '+label.toLowerCase(),draft[type])+master(type).map(m=>option(m.id,m.name,draft[type])).join('')+option('__new','+ '+label+' baru',draft[type])+'</select><span class="field-error" data-error="'+type+'" aria-live="polite"></span><div class="field" data-emp-new="'+type+'" '+(isNew?'':'hidden')+'>'+F('Nama '+label.toLowerCase()+' *',key,draft[key],'text',isNew?'required':'disabled')+'</div></div>';
  }
  function form(){
    const edit=view==='edit';
    const chk=(name,label,on)=>'<label class="check"><input type="checkbox" name="'+name+'" '+(on?'checked':'')+'><span>'+label+'</span></label>';
    shell('<div class="formtop"><button class="back" data-a="emp-cancel" aria-label="Kembali">'+I('back')+'</button><h1>'+(edit?'Edit':'Tambah')+' Pegawai</h1></div><form id="employee-form" class="formpanel employee-form" novalidate><div class="fields">'+F('Nama pegawai *','name',draft.name,'text','required')+'<div class="two identity-fields">'+masterField('position','Posisi','newPosition')+masterField('grade','Jabatan','newGrade')+'</div><div class="two identity-fields">'+F('Nomor HP','phone',draft.phone,'tel','autocomplete="tel"','08xxxxxxxxxx')+F('Tanggal mulai bekerja','date',draft.date,'date')+'</div><label class="field"><span>Catatan <span class="optional">(opsional)</span></span><textarea name="note" rows="3">'+E(draft.note)+'</textarea></label><div class="section"><h3>Konfigurasi Penghasilan</h3><div class="two identity-fields">'+F('Gaji pokok / periode (Rp)','salary',draft.salary,'number','min="0" step="1" inputmode="numeric"','0')+F('Upah harian / hari (Rp)','dailyWage',draft.dailyWage,'number','min="0" step="1" inputmode="numeric"','0')+'</div><div class="emp-elig">'+chk('eligibleServiceComm','Berhak komisi layanan',draft.eligibleServiceComm)+chk('eligibleProductComm','Berhak komisi produk',draft.eligibleProductComm)+chk('eligibleTips','Berhak tips',draft.eligibleTips)+'</div></div></div><div id="emp-error" class="error" role="alert"></div><div class="formfoot">'+B('emp-cancel','Batal')+'<button type="submit" class="btn primary" '+(edit&&!dirty()?'disabled':'')+'>Simpan</button></div></form>');
  }
  function startForm(edit=false){notice='';view=edit?'edit':'add';original=formData(edit?current():null);draft={...original};go(view);}
  function detail(){
    const e=current();if(!e){view='list';return list();}
    const rowsInfo=[{label:'Nomor HP',value:e.phone||'—'},{label:'Tanggal bergabung',value:dateLabel(e.date)}];
    const incomeRows=[{label:'Gaji pokok',value:rp(e.salary||0)},{label:'Upah harian',value:(e.dailyWage?rp(e.dailyWage)+' / hari':'Rp0')},{label:'Komisi layanan',value:e.eligibleServiceComm?'Ya':'Tidak'},{label:'Komisi produk',value:e.eligibleProductComm?'Ya':'Tidak'},{label:'Tips',value:e.eligibleTips?'Ya':'Tidak'}];
    shell(backNav('emp-back','Pegawai')+cardSection('',detailHead({title:e.name,badge:status(e),meta:[e.position,e.grade].filter(Boolean).map(E).join(' · ')})+infoBlock(rowsInfo,e.note?'<div class="employee-note">'+D('Catatan',E(e.note))+'</div>':''),'employee-info')+cardSection('Konfigurasi Penghasilan',infoBlock(incomeRows),'employee-info')+actionBar(B('emp-toggle',e.active?'Nonaktifkan':'Aktifkan',e.active?'danger-outline':'secondary')+B('emp-edit','Edit Pegawai','primary')));
  }
  function render(){if(view==='list')list();else if(view==='detail')detail();else form();}
  function abandon(next){if(['add','edit'].includes(view)&&dirty())showDialog({title:'Buang perubahan?',content:'<p>Data yang belum disimpan akan hilang.</p>',confirmLabel:'Buang',cancelLabel:'Lanjut mengisi',destructive:true,onConfirm:next});else next();}
  function cancel(){abandon(()=>{const edit=view==='edit';draft=original=null;notice='';go(edit?'detail':'list');});}
  function leave(next){abandon(()=>{draft=original=null;view='list';notice='';next();});}
  function updateInput(t){
    if(!draft||!Object.prototype.hasOwnProperty.call(draft,t.name))return;
    draft[t.name]=t.type==='checkbox'?Boolean(t.checked):t.value;
    if(t.name==='position'||t.name==='grade'){
      const key=t.name==='position'?'newPosition':'newGrade',wrapper=root.querySelector('[data-emp-new="'+t.name+'"]'),input=root.querySelector('[name="'+key+'"]'),isNew=t.value==='__new';
      wrapper.hidden=!isNew;input.disabled=!isNew;input.required=isNew;if(isNew)input.focus();
      const newError=root.querySelector('[data-error="'+key+'"]');if(newError)newError.textContent='';
      input.removeAttribute('aria-invalid');input.removeAttribute('aria-describedby');
    }
    const error=root.querySelector('[data-error="'+t.name+'"]');if(error)error.textContent='';
    t.removeAttribute?.('aria-invalid');t.removeAttribute?.('aria-describedby');
    const button=root.querySelector('#employee-form button[type="submit"]');if(button&&view==='edit')button.disabled=!dirty();
  }
  function save(){
    if(view==='edit'&&!dirty())return;
    const r=employeeStore.save(view==='edit'?selected:null,draft);
    if(!r.ok){showFieldErrors(root,r.errors);if(r.errors.form)root.querySelector('#emp-error').innerHTML=notification('error',r.errors.form);return;}
    selected=r.employee.id;notice=view==='edit'?'Data pegawai berhasil diperbarui.':'Pegawai berhasil ditambahkan.';draft=original=null;go('detail');
  }
  root.addEventListener('click',ev=>{
    const b=ev.target.closest('[data-a]');if(!b||!isActive())return;const a=b.dataset.a;
    if(a==='dismiss-toast'){notice='';b.closest('.toast')?.remove();return;}
    if(a==='emp-cancel'){cancel();return;}
    if(a==='emp-add'){startForm();return;}
    if(a==='emp-edit'&&current()){startForm(true);return;}
    if(a==='emp-filter'){openSheet();return;}
    if(a==='emp-chip-remove'){const k=b.dataset.k;if(k==='status')statusFilter='active';if(k==='position')positionFilter='all';if(k==='grade')gradeFilter='all';list();return;}
    if(a==='emp-reset'){resetFilters();notice='';list();return;}
    if(a==='emp-back'){notice='';go('list');return;}
    if(a==='emp-detail'){selected=Number(b.dataset.id);notice='';go('detail');return;}
    if(a==='emp-toggle'&&current()){
      const e=current(),action=e.active?'Nonaktifkan':'Aktifkan';
      showDialog({title:action+' pegawai?',content:'<p>'+E(e.name)+(e.active?' tidak dapat dipilih pada transaksi baru. Riwayat transaksi dan penghasilan tetap tersimpan.':' akan kembali tersedia untuk transaksi baru.')+'</p>',confirmLabel:action,destructive:e.active,onConfirm:()=>{const r=employeeStore.setActive(e.id,!e.active);if(r.ok){notice=e.active?'Pegawai berhasil dinonaktifkan.':'Pegawai berhasil diaktifkan.';detail();}}});
    }
  });
  root.addEventListener('input',ev=>{if(!isActive())return;const t=ev.target;if(t.id==='emp-search'){query=t.value;refresh();}else if(['add','edit'].includes(view)&&t.name!=='position'&&t.name!=='grade')updateInput(t);});
  root.addEventListener('change',ev=>{if(!isActive())return;const t=ev.target;if(t.id==='emp-status-filter')statusFilter=t.value;else if(t.id==='emp-position-filter')positionFilter=t.value;else if(t.id==='emp-grade-filter')gradeFilter=t.value;else{if(['add','edit'].includes(view))updateInput(t);return;}refresh();});
  root.addEventListener('submit',ev=>{if(!isActive()||ev.target.id!=='employee-form')return;ev.preventDefault();save();});
  return {render,leave,view:()=>view};
}
