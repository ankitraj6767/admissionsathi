export const TAMIL_NADU_MCA_MARKS_PATH='/tamil-nadu-mca-historical-marks';
export const TAMIL_NADU_MCA_MARKS_SOURCE='https://static.tn-mbamca.com/docs/MCA_TANCET_Cutoff_2025.pdf';
export const TAMIL_NADU_MCA_MARKS_PORTAL='https://www.tn-mbamca.com/';
export const TAMIL_NADU_MCA_MARKS_CATEGORIES=["OC", "BC", "BCM", "MBC", "SC", "SCA", "ST"] as const;
export const TAMIL_NADU_MCA_MARKS_PROGRAMMES=["MCA", "MCA(SS)"] as const;
export type TamilNaduMcaMarksCategory=(typeof TAMIL_NADU_MCA_MARKS_CATEGORIES)[number];
export type TamilNaduMcaMarksProgramme=(typeof TAMIL_NADU_MCA_MARKS_PROGRAMMES)[number];
export type TamilNaduMcaMarksRow={id:string;collegeCode:string;collegeName:string;programme:TamilNaduMcaMarksProgramme;category:TamilNaduMcaMarksCategory;markRaw:string;page:number;tableRow:number;tableColumn:number};
export type TamilNaduMcaMarksFilters={programme:TamilNaduMcaMarksProgramme;college:string;category:TamilNaduMcaMarksCategory};
export const DEFAULT_TAMIL_NADU_MCA_MARKS_FILTERS:TamilNaduMcaMarksFilters={programme:'MCA',college:'all',category:'OC'};
export function filterTamilNaduMcaMarksRows(rows:TamilNaduMcaMarksRow[],f:TamilNaduMcaMarksFilters){return rows.filter(r=>r.programme===f.programme&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function tamilNaduMcaMarksColleges(rows:TamilNaduMcaMarksRow[],programme:TamilNaduMcaMarksProgramme){return [...new Map(rows.filter(r=>r.programme===programme).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type TamilNaduMcaMarksPackedRow=[string,string,string,TamilNaduMcaMarksProgramme,TamilNaduMcaMarksCategory,string,number,number,number];
export function packTamilNaduMcaMarksRows(rows:TamilNaduMcaMarksRow[]):TamilNaduMcaMarksPackedRow[]{return rows.map(r=>[r.id,r.collegeCode,r.collegeName,r.programme,r.category,r.markRaw,r.page,r.tableRow,r.tableColumn]);}
export function unpackTamilNaduMcaMarksRows(rows:TamilNaduMcaMarksPackedRow[]):TamilNaduMcaMarksRow[]{return rows.map(([id,collegeCode,collegeName,programme,category,markRaw,page,tableRow,tableColumn])=>({id,collegeCode,collegeName,programme,category,markRaw,page,tableRow,tableColumn}));}
