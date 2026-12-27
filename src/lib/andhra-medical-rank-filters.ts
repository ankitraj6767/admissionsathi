export const ANDHRA_MEDICAL_PATH='/andhra-medical-historical-ranks';
export const ANDHRA_MEDICAL_SOURCE='https://drntr.uhsap.in/index/notification/20260507123811617.pdf';
export const ANDHRA_MEDICAL_PORTAL='https://drntr.uhsap.in/index/notification_admission';
export const ANDHRA_MEDICAL_SCOPES=['AU','SVU','SWI-APUR','SWI-AU','SWI-SVU'] as const;
export const ANDHRA_MEDICAL_CATEGORIES=['BCA','BCB','BCC','BCD','BCE','EWS','MINORITY','OC','SC1','SC2','SC3','ST'] as const;
export const ANDHRA_MEDICAL_TYPES=['Government','Private','Pvt-Minority'] as const;
export const ANDHRA_MEDICAL_SCOPE_LABELS:Record<typeof ANDHRA_MEDICAL_SCOPES[number],string>={AU:'AU · Andhra University area',SVU:'SVU · Sri Venkateswara University area','SWI-APUR':'SWI · SMCV- APUR','SWI-AU':'SWI · SMCV- AU','SWI-SVU':'SWI · SMCV- SVU'};
export type AndhraMedicalScope=typeof ANDHRA_MEDICAL_SCOPES[number];
export type AndhraMedicalCategory=typeof ANDHRA_MEDICAL_CATEGORIES[number];
export type AndhraMedicalFilter={scope:AndhraMedicalScope;category:AndhraMedicalCategory};
export type AndhraMedicalRow=AndhraMedicalFilter&{id:string;sourceLabel:string;code:string;collegeName:string;collegeType:typeof ANDHRA_MEDICAL_TYPES[number];rosterSerial:number;score:number;rank:number;sourceRow:number};
export const ANDHRA_MEDICAL_DEFAULT:AndhraMedicalFilter={scope:'AU',category:'OC'};
export function parseAndhraMedicalFilters(input:Record<string,string|string[]|undefined>){
 const scope=input.scope??ANDHRA_MEDICAL_DEFAULT.scope,category=input.category??ANDHRA_MEDICAL_DEFAULT.category;
 const valid=<T extends string>(v:unknown,values:readonly T[]):v is T=>typeof v==='string'&&values.some(x=>x===v);
 if(!valid(scope,ANDHRA_MEDICAL_SCOPES)||!valid(category,ANDHRA_MEDICAL_CATEGORIES))return null;
 return {scope,category};
}
export function queryAndhraMedicalRows(rows:readonly AndhraMedicalRow[],filter:AndhraMedicalFilter){
 return rows.filter(r=>r.scope===filter.scope&&r.category===filter.category).sort((a,b)=>a.collegeName.localeCompare(b.collegeName)||a.code.localeCompare(b.code));
}
export function parseAndhraMedicalRank(raw:string){
 if(!/^[1-9]\d{0,6}$/.test(raw))return null;
 const n=Number(raw);
 return n<=3000000?n:null;
}
export function andhraMedicalComparison(rank:number,last:number){
 return rank<last?'Numerically earlier than published last rank':rank===last?'Equals published last rank':'Numerically later than published last rank';
}
