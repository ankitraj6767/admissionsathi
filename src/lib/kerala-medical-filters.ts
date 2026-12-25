export const KERALA_MEDICAL_PATH='/kerala-medical-historical-ranks';
export const KERALA_MEDICAL_SOURCE='https://cee.kerala.gov.in/keam2026/list/lastrank/lastrank_mmmd_p2.pdf';
export const KERALA_MEDICAL_PORTAL='https://cee.kerala.gov.in/keam2026/last_rank';
export const KERALA_MEDICAL_ALLOTMENT='https://www.cee.kerala.gov.in/keam2026/noti_view/258/Upload1';
export const KERALA_MEDICAL_RANK_CONTEXT='https://cee.kerala.gov.in/keamonline2026/noti_view/170/Upload1';
export const KERALA_MEDICAL_CATEGORIES=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW'] as const;
export type KeralaMedicalCategory=(typeof KERALA_MEDICAL_CATEGORIES)[number];
export type KeralaMedicalCourse='MBBS'|'BDS';
export type KeralaMedicalRow={id:string;course:KeralaMedicalCourse;collegeCode:string;collegeName:string;typeCode:'G';category:KeralaMedicalCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type KeralaMedicalFilters={course:KeralaMedicalCourse;college:string;category:KeralaMedicalCategory};
export const DEFAULT_KERALA_MEDICAL_FILTERS:KeralaMedicalFilters={course:'MBBS',college:'all',category:'SM'};
export function filterKeralaMedicalRows(rows:KeralaMedicalRow[],f:KeralaMedicalFilters){return rows.filter(r=>r.course===f.course&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function keralaMedicalColleges(rows:KeralaMedicalRow[],course:KeralaMedicalCourse){return [...new Map(rows.filter(r=>r.course===course).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type KeralaMedicalPackedRow=[string,KeralaMedicalCourse,string,string,'G',KeralaMedicalCategory,string,number,number,number];
export function packKeralaMedicalRows(rows:KeralaMedicalRow[]):KeralaMedicalPackedRow[]{return rows.map(r=>[r.id,r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn]);}
export function unpackKeralaMedicalRows(rows:KeralaMedicalPackedRow[]):KeralaMedicalRow[]{return rows.map(([id,course,collegeCode,collegeName,typeCode,category,rankRaw,page,tableRow,tableColumn])=>({id,course,collegeCode,collegeName,typeCode,category,rankRaw,page,tableRow,tableColumn}));}
