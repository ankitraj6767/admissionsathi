export const MP_MEDICAL_R1_PATH='/mp-medical-round1-historical-ranks';
export const MP_MEDICAL_R1_SOURCE='https://dme.mponline.gov.in/ql_dme/DMECounselling_Public/DMEUG/2026/Display%202026_%20Opening%20closing_30.pdf';
export const MP_MEDICAL_R1_PORTAL='https://dme.mponline.gov.in/portal/services/dmemp/DMEUG/Profile/ProfileLoginHome.aspx';
export const MP_MEDICAL_R1_COURSES=['MBBS','BDS'] as const;
export const MP_MEDICAL_R1_TYPES=['GOVT','Private'] as const;
export const MP_MEDICAL_R1_DOMICILES=['YES'] as const;
export const MP_MEDICAL_R1_CLASSES=['EWS/FF/OP', 'EWS/GS/OP', 'EWS/PH/OP', 'EWS/SN/OP', 'EWS/X/OP', 'NRI', 'OBC/FF/OP', 'OBC/GS/OP', 'OBC/PH/OP', 'OBC/SN/OP', 'OBC/X/OP', 'SC/FF/OP', 'SC/GS/OP', 'SC/PH/OP', 'SC/SN/OP', 'SC/X/OP', 'ST/GS/OP', 'ST/PH/OP', 'ST/SN/OP', 'ST/X/OP', 'UR/FF/OP', 'UR/GS/OP', 'UR/PH/OP', 'UR/SN/OP', 'UR/X/OP'] as const;
export type MpMedicalR1Filter={course:typeof MP_MEDICAL_R1_COURSES[number];instituteType:typeof MP_MEDICAL_R1_TYPES[number];categoryClass:typeof MP_MEDICAL_R1_CLASSES[number];domicile:typeof MP_MEDICAL_R1_DOMICILES[number]};
export type MpMedicalR1Row=MpMedicalR1Filter&{id:string;code:string;institute:string;openingAir:number;closingAir:number;openingScore:number;closingScore:number;totalAllotted:number;page:number;row:number};
export const MP_MEDICAL_R1_DEFAULT:MpMedicalR1Filter={course:'MBBS',instituteType:'GOVT',categoryClass:'UR/X/OP',domicile:'YES'};
export function parseMpMedicalR1Filters(input:Record<string,string|string[]|undefined>){
 if(input.needToReport!==undefined)return null; // Round 1 has no such publisher column.
 const course=input.course??MP_MEDICAL_R1_DEFAULT.course,instituteType=input.instituteType??MP_MEDICAL_R1_DEFAULT.instituteType,categoryClass=input.categoryClass??MP_MEDICAL_R1_DEFAULT.categoryClass,domicile=input.domicile??MP_MEDICAL_R1_DEFAULT.domicile;
 const valid=<T extends string>(v:unknown,list:readonly T[]):v is T=>typeof v==='string'&&list.some(x=>x===v);
 if(!valid(course,MP_MEDICAL_R1_COURSES)||!valid(instituteType,MP_MEDICAL_R1_TYPES)||!valid(categoryClass,MP_MEDICAL_R1_CLASSES)||!valid(domicile,MP_MEDICAL_R1_DOMICILES))return null;
 return {course,instituteType,categoryClass,domicile};
}
export function queryMpMedicalR1Rows(rows:readonly MpMedicalR1Row[],f:MpMedicalR1Filter){
 return rows.filter(r=>r.course===f.course&&r.instituteType===f.instituteType&&r.categoryClass===f.categoryClass&&r.domicile===f.domicile).sort((a,b)=>a.institute.localeCompare(b.institute)||a.code.localeCompare(b.code));
}
export function parseMpMedicalR1Air(raw:string){
 if(!/^[1-9]\d{0,6}$/.test(raw))return null;
 const n=Number(raw);return n<=3000000?n:null;
}
export function mpMedicalR1Relation(rank:number,row:Pick<MpMedicalR1Row,'openingAir'|'closingAir'>){
 return rank<row.openingAir?'earlier':rank>row.closingAir?'later':'within';
}
export const MP_MEDICAL_R1_RELATIONS={earlier:'Numerically earlier than published opening AI rank',within:'Numerically within published AI rank range (inclusive)',later:'Numerically later than published closing AI rank'} as const;
