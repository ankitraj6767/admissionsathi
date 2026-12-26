export const KERALA_PHARMACY_PATH='/kerala-pharmacy-historical-ranks';
export const KERALA_PHARMACY_SOURCE='https://cee.kerala.gov.in/keam2026/list/lastrank/lrank_bpharm_p2.pdf';
export const KERALA_PHARMACY_PORTAL='https://cee.kerala.gov.in/keam2026/last_rank';
export const KERALA_PHARMACY_CATEGORIES=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW'] as const;
export type KeralaPharmacyCategory=(typeof KERALA_PHARMACY_CATEGORIES)[number];
export const KERALA_PHARMACY_COURSES=['B.Pharm'] as const;
export type KeralaPharmacyCourse=(typeof KERALA_PHARMACY_COURSES)[number];
export type KeralaPharmacyRow={id:string;course:KeralaPharmacyCourse;collegeCode:string;collegeName:string;typeCode:'G'|'S';category:KeralaPharmacyCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type KeralaPharmacyFilters={course:KeralaPharmacyCourse;typeCode:'G'|'S';college:string;category:KeralaPharmacyCategory};
export const DEFAULT_KERALA_PHARMACY_FILTERS:KeralaPharmacyFilters={course:'B.Pharm',typeCode:'G',college:'all',category:'SM'};
export function filterKeralaPharmacyRows(rows:KeralaPharmacyRow[],f:KeralaPharmacyFilters){return rows.filter(r=>r.course===f.course&&r.typeCode===f.typeCode&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function keralaPharmacyColleges(rows:KeralaPharmacyRow[],course:KeralaPharmacyCourse,typeCode:KeralaPharmacyFilters['typeCode']){return [...new Map(rows.filter(r=>r.course===course&&r.typeCode===typeCode).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type KeralaPharmacyPackedRow=[string,KeralaPharmacyCourse,string,string,'G'|'S',KeralaPharmacyCategory,string,number,number,number];
export function packKeralaPharmacyRows(rows:KeralaPharmacyRow[]):KeralaPharmacyPackedRow[]{return rows.map(r=>[r.id,r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn]);}
export function unpackKeralaPharmacyRows(rows:KeralaPharmacyPackedRow[]):KeralaPharmacyRow[]{return rows.map(([id,course,collegeCode,collegeName,typeCode,category,rankRaw,page,tableRow,tableColumn])=>({id,course,collegeCode,collegeName,typeCode,category,rankRaw,page,tableRow,tableColumn}));}
export function keralaPharmacyTypes(rows:KeralaPharmacyRow[],course:KeralaPharmacyCourse){return [...new Set(rows.filter(r=>r.course===course).map(r=>r.typeCode))].sort();}
