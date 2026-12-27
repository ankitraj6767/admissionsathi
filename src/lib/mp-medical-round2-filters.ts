export const MP_MEDICAL_R2_PATH='/mp-medical-round2-historical-ranks';
export const MP_MEDICAL_R2_SOURCE='https://dme.mponline.gov.in/ql_dme/DMECounselling_Public/DMEUG/2026/Revised%20Second%20Round%20Allotment%20Opening%20Closing%202026_DME_UG_SR_REPORT_42.pdf';
export const MP_MEDICAL_R2_PORTAL='https://dme.mponline.gov.in/portal/services/dmemp/DMEUG/Profile/ProfileLoginHome.aspx';
export const MP_MEDICAL_R2_COURSES=['MBBS','BDS'] as const;
export const MP_MEDICAL_R2_TYPES=['GOVT','Private'] as const;
export const MP_MEDICAL_R2_DOMICILES=['YES','NO'] as const;
export const MP_MEDICAL_R2_REPORT=['YES'] as const;
export const MP_MEDICAL_R2_CLASSES=['EWS/PH/OP','EWS/X/OP','NRI','OBC/GS/OP','OBC/PH/OP','OBC/SN/OP','OBC/X/OP','SC/GS/OP','SC/PH/OP','SC/X/OP','ST/GS/OP','ST/PH/OP','ST/SN/OP','ST/X/OP','UR/FF/OP','UR/GS/OP','UR/PH/OP','UR/SN/OP','UR/X/OP'] as const;
export type MpMedicalR2Filter={course:typeof MP_MEDICAL_R2_COURSES[number];instituteType:typeof MP_MEDICAL_R2_TYPES[number];categoryClass:typeof MP_MEDICAL_R2_CLASSES[number];domicile:typeof MP_MEDICAL_R2_DOMICILES[number];needToReport:'YES'};
export type MpMedicalR2Row=MpMedicalR2Filter&{id:string;code:string;institute:string;openingAir:number;closingAir:number;openingScore:number;closingScore:number;totalAllotted:number;page:number;row:number};
export const MP_MEDICAL_R2_DEFAULT:MpMedicalR2Filter={course:'MBBS',instituteType:'GOVT',categoryClass:'UR/X/OP',domicile:'YES',needToReport:'YES'};
export function parseMpMedicalR2Filters(input:Record<string,string|string[]|undefined>){
 const course=input.course??MP_MEDICAL_R2_DEFAULT.course,instituteType=input.instituteType??MP_MEDICAL_R2_DEFAULT.instituteType,categoryClass=input.categoryClass??MP_MEDICAL_R2_DEFAULT.categoryClass,domicile=input.domicile??MP_MEDICAL_R2_DEFAULT.domicile,needToReport=input.needToReport??MP_MEDICAL_R2_DEFAULT.needToReport;
 const valid=<T extends string>(v:unknown,list:readonly T[]):v is T=>typeof v==='string'&&list.some(x=>x===v);
 if(!valid(course,MP_MEDICAL_R2_COURSES)||!valid(instituteType,MP_MEDICAL_R2_TYPES)||!valid(categoryClass,MP_MEDICAL_R2_CLASSES)||!valid(domicile,MP_MEDICAL_R2_DOMICILES)||!valid(needToReport,MP_MEDICAL_R2_REPORT))return null;
 return {course,instituteType,categoryClass,domicile,needToReport};
}
export function queryMpMedicalR2Rows(rows:readonly MpMedicalR2Row[],f:MpMedicalR2Filter){
 return rows.filter(r=>r.course===f.course&&r.instituteType===f.instituteType&&r.categoryClass===f.categoryClass&&r.domicile===f.domicile&&r.needToReport===f.needToReport).sort((a,b)=>a.institute.localeCompare(b.institute)||a.code.localeCompare(b.code));
}
export function parseMpMedicalR2Air(raw:string){
 if(!/^[1-9]\d{0,6}$/.test(raw))return null;
 const n=Number(raw);return n<=3000000?n:null;
}
export function mpMedicalR2Relation(rank:number,row:Pick<MpMedicalR2Row,'openingAir'|'closingAir'>){
 return rank<row.openingAir?'earlier':rank>row.closingAir?'later':'within';
}
export const MP_MEDICAL_R2_RELATIONS={earlier:'Numerically earlier than published opening AI rank',within:'Numerically within published AI rank range (inclusive)',later:'Numerically later than published closing AI rank'} as const;
