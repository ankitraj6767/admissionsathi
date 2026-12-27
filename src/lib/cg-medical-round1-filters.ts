export const CG_MEDICAL_PATH='/chhattisgarh-medical-historical-ranks';
export const CG_MEDICAL_SOURCE='https://cdnbbsr.s3waas.gov.in/s34b4edc2630fe75800ddc29a7b4070add/uploads/2026/08/20260825134077093.pdf';
export const CG_MEDICAL_PORTAL='https://cgdme.admissions.nic.in/document/cg-state-neet-ug-mbbs-bds-2026-or-cr-round-1/';
export const CG_MEDICAL_COURSES=['MBBS','BDS'] as const;
export const CG_MEDICAL_QUOTAS=['Govt. Quota','Management Quota','NRI Quota','Jain Minority Quota'] as const;
export const CG_MEDICAL_CATEGORIES=['UR','OBC','SC','ST','EWS','Special ST'] as const;
export const CG_MEDICAL_SUBCATEGORIES=['NO','EX','PH','FF'] as const;
export const CG_MEDICAL_GENDERS=['Both','Female'] as const;
export type CgMedicalFilter={course:typeof CG_MEDICAL_COURSES[number];quota:typeof CG_MEDICAL_QUOTAS[number];category:typeof CG_MEDICAL_CATEGORIES[number];subcategory:typeof CG_MEDICAL_SUBCATEGORIES[number];gender:typeof CG_MEDICAL_GENDERS[number]};
export type CgMedicalRow=CgMedicalFilter&{id:string;institute:string;openingStateRank:number;closingStateRank:number;openingNeetScore:number;closingNeetScore:number;page:number;row:number};
export const CG_MEDICAL_DEFAULT:CgMedicalFilter={course:'MBBS',quota:'Govt. Quota',category:'UR',subcategory:'NO',gender:'Both'};
export function parseCgMedicalFilters(input:Record<string,string|string[]|undefined>){
 const course=input.course??CG_MEDICAL_DEFAULT.course,quota=input.quota??CG_MEDICAL_DEFAULT.quota,category=input.category??CG_MEDICAL_DEFAULT.category,subcategory=input.subcategory??CG_MEDICAL_DEFAULT.subcategory,gender=input.gender??CG_MEDICAL_DEFAULT.gender;
 const valid=<T extends string>(v:unknown,list:readonly T[]):v is T=>typeof v==='string'&&list.some(x=>x===v);
 if(!valid(course,CG_MEDICAL_COURSES)||!valid(quota,CG_MEDICAL_QUOTAS)||!valid(category,CG_MEDICAL_CATEGORIES)||!valid(subcategory,CG_MEDICAL_SUBCATEGORIES)||!valid(gender,CG_MEDICAL_GENDERS))return null;
 return {course,quota,category,subcategory,gender};
}
export function queryCgMedicalRows(rows:readonly CgMedicalRow[],f:CgMedicalFilter){
 return rows.filter(r=>r.course===f.course&&r.quota===f.quota&&r.category===f.category&&r.subcategory===f.subcategory&&r.gender===f.gender).sort((a,b)=>a.institute.localeCompare(b.institute));
}
export function parseCgMedicalStateRank(raw:string){
 if(!/^[1-9]\d{0,6}$/.test(raw))return null;
 const n=Number(raw);return n<=3000000?n:null;
}
export function cgMedicalRelation(rank:number,row:Pick<CgMedicalRow,'openingStateRank'|'closingStateRank'>){
 return rank<row.openingStateRank?'earlier':rank>row.closingStateRank?'later':'within';
}
export const CG_MEDICAL_RELATIONS={earlier:'Numerically earlier than published opening State Rank',within:'Numerically within published State Rank range (inclusive)',later:'Numerically later than published closing State Rank'} as const;
