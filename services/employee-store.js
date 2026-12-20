import { employeePositions,employeeGrades,employeeSeed } from '../data/employees.js';
export function createEmployeeStore(seed=employeeSeed,positions=employeePositions,grades=employeeGrades){
  const masters={position:positions.map((name,i)=>({id:i+1,name})),grade:grades.map((name,i)=>({id:i+1,name}))};
  const normalize=e=>({salary:0,dailyWage:0,eligibleServiceComm:true,eligibleProductComm:true,eligibleTips:true,incomeHistory:[],...e});
  const records=seed.map(e=>normalize({...e}));let nextId=Math.max(0,...records.map(e=>e.id))+1;
  const clean=v=>String(v??'').trim(),label=(type,id)=>masters[type].find(m=>m.id===id)?.name||'';
  const resolve=e=>({...e,position:label('position',e.positionId),grade:label('grade',e.gradeId)});
  const parseMoney=v=>{if(v===''||v==null)return 0;const n=Number(v);return Number.isInteger(n)&&n>=0?n:null;};
  const denied=()=>({ok:false,errors:{form:'Akses hanya untuk owner.'}});
  function save(id,input,role='owner'){
    if(role!=='owner')return denied();
    const old=id==null?null:records.find(e=>e.id===id);
    if(id!=null&&!old)return {ok:false,errors:{form:'Pegawai tidak ditemukan.'}};
    const errors={},name=clean(input.name),phone=clean(input.phone),date=clean(input.date),note=clean(input.note),pending={},ids={};
    if(!name)errors.name='Nama pegawai wajib diisi.';
    if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))errors.date='Tanggal tidak valid.';
    for(const type of ['position','grade']){
      const val=clean(input[type]),key=type==='position'?'newPosition':'newGrade',noun=type==='position'?'posisi':'jabatan';
      if(!val){ids[type]=null;continue;}
      if(val==='__new'){
        const text=clean(input[key]);
        if(!text)errors[key]='Nama '+noun+' wajib diisi.';
        else if(masters[type].some(m=>m.name.toLowerCase()===text.toLowerCase()))errors[key]='Nama '+noun+' sudah tersedia. Pilih dari daftar.';
        else pending[type]=text;
      }else{
        const found=masters[type].find(m=>String(m.id)===val);
        if(!found)errors[type]='Pilih '+noun+' yang valid.';else ids[type]=found.id;
      }
    }
    const salary=parseMoney(input.salary),dailyWage=parseMoney(input.dailyWage);
    if(salary===null)errors.salary='Masukkan nominal bulat minimal 0.';
    if(dailyWage===null)errors.dailyWage='Masukkan nominal bulat minimal 0.';
    const eligibleServiceComm=input.eligibleServiceComm!==undefined?Boolean(input.eligibleServiceComm):(old?.eligibleServiceComm??true);
    const eligibleProductComm=input.eligibleProductComm!==undefined?Boolean(input.eligibleProductComm):(old?.eligibleProductComm??true);
    const eligibleTips=input.eligibleTips!==undefined?Boolean(input.eligibleTips):(old?.eligibleTips??true);
    if(Object.keys(errors).length)return {ok:false,errors};
    for(const type of Object.keys(pending)){const m={id:Math.max(0,...masters[type].map(x=>x.id))+1,name:pending[type]};masters[type].push(m);ids[type]=m.id;}
    const incomeChanged=!old||old.salary!==salary||old.dailyWage!==dailyWage||old.eligibleServiceComm!==eligibleServiceComm||old.eligibleProductComm!==eligibleProductComm||old.eligibleTips!==eligibleTips;
    const incomeHistory=[...(old?.incomeHistory||[])];
    if(incomeChanged)incomeHistory.push({at:new Date().toISOString(),salary,dailyWage,eligibleServiceComm,eligibleProductComm,eligibleTips});
    const result={id:old?.id??nextId++,name,positionId:ids.position,gradeId:ids.grade,phone,date,note,active:old?.active??true,salary,dailyWage,eligibleServiceComm,eligibleProductComm,eligibleTips,incomeHistory};
    if(old)Object.assign(old,result);else records.push(result);
    return {ok:true,employee:resolve(result)};
  }
  return {
    list:(role='owner')=>role==='owner'?records.map(resolve):[],
    find:(id,role='owner')=>{const e=role==='owner'?records.find(x=>x.id===id):null;return e?resolve(e):null;},
    masters:(type,role='owner')=>role==='owner'&&masters[type]?masters[type].map(m=>({...m})):[],
    activeForCheckout:()=>records.filter(e=>e.active).map(e=>({id:e.id,name:e.name,position:label('position',e.positionId),grade:label('grade',e.gradeId)})),
    save,
    setActive(id,active,role='owner'){if(role!=='owner')return denied();const e=records.find(x=>x.id===id);if(!e)return {ok:false,errors:{form:'Pegawai tidak ditemukan.'}};e.active=Boolean(active);return {ok:true,employee:resolve(e)};}
  };
}
export const employeeStore=createEmployeeStore();
