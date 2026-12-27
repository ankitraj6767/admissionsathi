export const GUJARAT_MEDICAL_PATH='/gujarat-medical-historical-ranks';
export const GUJARAT_MEDICAL_SOURCE='https://medadmgujarat.ncode.in/web/ug2026/Compiled_Closure_UG_202627.pdf?V=1';
export const GUJARAT_MEDICAL_PORTAL='https://medadmgujarat.org/ug/home.aspx';
export const GUJARAT_MEDICAL_COURSES=['MEDICAL','DENTAL','AYURVEDIC','HOMEOPATHY'] as const;
export const GUJARAT_MEDICAL_QUOTAS=['GQ','MQ','NQ','LQ','AQ'] as const;
export const GUJARAT_MEDICAL_CATEGORIES=['OPEN','SC','ST','SE','EW'] as const;
export type GujaratMedicalCourse=typeof GUJARAT_MEDICAL_COURSES[number];
export type GujaratMedicalQuota=typeof GUJARAT_MEDICAL_QUOTAS[number];
export type GujaratMedicalCategory=typeof GUJARAT_MEDICAL_CATEGORIES[number];
export type GujaratMedicalScope={course:GujaratMedicalCourse;quota:GujaratMedicalQuota;category:GujaratMedicalCategory};
export type GujaratMedicalRow=GujaratMedicalScope & {id:string;code:string;collegeName:string;percentile:string;score:number;rank:number;page:number;row:number};
export const GUJARAT_MEDICAL_DEFAULT: GujaratMedicalScope={course:'MEDICAL',quota:'GQ',category:'OPEN'};
export const GUJARAT_MEDICAL_PAGE_SIZE=24;
export function parseGujaratMedicalFilters(input:Record<string,string|string[]|undefined>){
 const course=input.course??GUJARAT_MEDICAL_DEFAULT.course,quota=input.quota??GUJARAT_MEDICAL_DEFAULT.quota,category=input.category??GUJARAT_MEDICAL_DEFAULT.category,page=input.page??'1';
 const valid=<T extends string>(v:unknown,values:readonly T[]):v is T=>typeof v==='string'&&values.some(x=>x===v);
 if(!valid(course,GUJARAT_MEDICAL_COURSES)||!valid(quota,GUJARAT_MEDICAL_QUOTAS)||!valid(category,GUJARAT_MEDICAL_CATEGORIES)||typeof page!=='string'||!/^([1-9]\d{0,3})$/.test(page))return null;
 return {course,quota,category,page:Number(page)};
}
export function gujaratMedicalHref(scope:GujaratMedicalScope,page:number){
 return GUJARAT_MEDICAL_PATH+'?'+new URLSearchParams({course:scope.course,quota:scope.quota,category:scope.category,page:String(page)}).toString();
}
export function queryGujaratMedicalRows(rows:readonly GujaratMedicalRow[],scope:GujaratMedicalScope,page:number){
 const matched=rows.filter(r=>r.course===scope.course&&r.quota===scope.quota&&r.category===scope.category).sort((a,b)=>a.collegeName.localeCompare(b.collegeName)||a.code.localeCompare(b.code));
 const pageCount=Math.max(1,Math.ceil(matched.length/GUJARAT_MEDICAL_PAGE_SIZE));
 const current=Math.max(1,Math.min(page,pageCount));
 return {rows:matched.slice((current-1)*GUJARAT_MEDICAL_PAGE_SIZE,current*GUJARAT_MEDICAL_PAGE_SIZE),page:current,pageCount,total:matched.length};
}
export function parseGujaratMedicalRank(raw:string){
 if(!/^[1-9]\d{0,6}$/.test(raw))return null;
 const n=Number(raw);
 return n<=3000000?n:null;
}
export function gujaratMedicalComparison(rank:number,last:number){
 return rank<last?'Numerically earlier than reported last rank':rank===last?'Equals reported last rank':'Numerically later than reported last rank';
}
