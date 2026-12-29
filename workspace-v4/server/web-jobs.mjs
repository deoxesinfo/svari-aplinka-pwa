// The single stored document is WEB D1 web_cms_published.document.jobManagement.
export const JOB_SLUGS=['teritorijos-priziuretojas-kaune','laiptiniu-valytoja-kaune'];
export const SALARY_TYPES=['gross','net','gross_bonus','net_bonus','both','custom'];
export const DEFAULT_JOBS={
 [JOB_SLUGS[0]]:{active:true,type:'net_bonus',amount:'900',net:'',custom:''},
 [JOB_SLUGS[1]]:{active:true,type:'gross',amount:'1160',net:'',custom:''}
};
export const JOB_PATHS=['siulomi-darbai',...JOB_SLUGS];
export function validateJob(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['active','type','amount','net','custom'].includes(k))||typeof v.active!=='boolean'||!SALARY_TYPES.includes(v.type))throw Error('INVALID_JOB');
 const amount=x=>{if(typeof x!=='string'||!/^\d{1,5}(?:[.,]\d{1,2})?$/.test(x)||Number(x.replace(',','.'))<=0)throw Error('INVALID_SALARY');return x.replace(',','.')};
 if(v.type==='custom'){if(typeof v.custom!=='string'||!v.custom.trim()||v.custom.length>200||/[\u0000-\u001f]/.test(v.custom))throw Error('INVALID_SALARY');return {active:v.active,type:v.type,amount:'',net:'',custom:v.custom.trim()}}
 return {active:v.active,type:v.type,amount:amount(v.amount),net:v.type==='both'?amount(v.net):'',custom:''};
}
export function normalizeJobs(value){
 if(value==null)return {revision:0,jobs:structuredClone(DEFAULT_JOBS)};
 if(!Number.isSafeInteger(value.revision)||value.revision<0||!value.jobs||Object.keys(value.jobs).length!==2)throw Error('INVALID_STORED_JOBS');
 return {revision:value.revision,jobs:Object.fromEntries(JOB_SLUGS.map(s=>[s,validateJob(value.jobs[s])]))};
}
export function updateJobs(old,command){
 if(!command||Object.keys(command).some(k=>!['slug','expectedRevision','job'].includes(k))||!JOB_SLUGS.includes(command.slug)||command.expectedRevision!==old.revision)throw Error('CONFLICT');
 return {revision:old.revision+1,jobs:{...old.jobs,[command.slug]:validateJob(command.job)}};
}
export async function readJobs(db){
 if(!db)throw Error('WEB_JOBS_DB_MISSING');
 const row=await db.prepare("SELECT json_extract(document,'$.jobManagement') AS jobs FROM web_cms_published WHERE id=1").first();
 return normalizeJobs(row?.jobs==null?null:JSON.parse(row.jobs));
}
export async function writeJobs(db,previous,next){
 const raw=JSON.stringify(next),doc=JSON.stringify({pages:[],media:[],settings:{},jobManagement:next});
 // Compare the job revision, not the unrelated CMS revision; preserve concurrent CMS content.
 const row=await db.prepare("INSERT INTO web_cms_published(id,document,revision) SELECT 1,?,0 WHERE CAST(? AS INTEGER)=0 OR EXISTS(SELECT 1 FROM web_cms_published WHERE id=1) ON CONFLICT(id) DO UPDATE SET document=json_set(web_cms_published.document,'$.jobManagement',json(?)) WHERE COALESCE(CAST(json_extract(web_cms_published.document,'$.jobManagement.revision') AS INTEGER),0)=CAST(? AS INTEGER) RETURNING json_extract(document,'$.jobManagement') AS jobs").bind(doc,previous.revision,raw,previous.revision).first();
 if(!row?.jobs)throw Error('CONFLICT');
 return normalizeJobs(JSON.parse(row.jobs));
}
export const EMPTY_JOBS={
 lt:['Šiuo metu aktyvių darbo skelbimų nėra.','Kviečiame apsilankyti vėliau ir susipažinti su naujais darbo pasiūlymais.'],
 en:['There are currently no active job openings.','Please visit us again later for new job opportunities.'],
 ru:['В настоящее время активных вакансий нет.','Приглашаем вас зайти позже и ознакомиться с новыми вакансиями.'],
 ua:['Наразі активних вакансій немає.','Запрошуємо вас завітати пізніше та ознайомитися з новими вакансіями.']
};
const labels={lt:['Nuo','bruto','į rankas','+ priedai','Atlyginimas / mėn.'],en:['From','gross','net','+ bonuses','Salary / month'],ru:['От','брутто','на руки','+ доплаты','Зарплата / мес.'],ua:['Від','брутто','нетто','+ доплати','Зарплата / міс.']};
export function salaryText(job,lang='lt'){
 if(job.type==='custom')return job.custom;
 const [from,gross,net,bonus]=labels[lang]||labels.lt;const v=x=>from+' '+x.replace('.',lang==='en'?'.':',')+' €';
 if(job.type==='both')return v(job.amount)+' '+gross+' / '+v(job.net)+' '+net;
 return v(job.amount)+' '+(job.type.startsWith('gross')?gross:net)+(job.type.endsWith('_bonus')?' '+bonus:'');
}
export const salaryLabel=lang=>(labels[lang]||labels.lt)[4];
