export const TAMIL_NADU_MCA_PATH='/tamil-nadu-mca-historical-ranks';
export const TAMIL_NADU_MCA_SOURCE='https://static.tn-mbamca.com/docs/MCA_Rank_Cutoff_2025.pdf';
export const TAMIL_NADU_MCA_PORTAL='https://www.tn-mbamca.com/';
export const TAMIL_NADU_MCA_CATEGORIES=["OC", "BC", "BCM", "MBC", "SC", "SCA", "ST"] as const;
export const TAMIL_NADU_MCA_PROGRAMMES=["MCA", "MCA(SS)"] as const;
export type TamilNaduMcaCategory=(typeof TAMIL_NADU_MCA_CATEGORIES)[number];
export type TamilNaduMcaProgramme=(typeof TAMIL_NADU_MCA_PROGRAMMES)[number];
export type TamilNaduMcaRow={id:string;collegeCode:string;collegeName:string;programme:TamilNaduMcaProgramme;category:TamilNaduMcaCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type TamilNaduMcaFilters={programme:TamilNaduMcaProgramme;college:string;category:TamilNaduMcaCategory};
export const DEFAULT_TAMIL_NADU_MCA_FILTERS:TamilNaduMcaFilters={programme:'MCA',college:'all',category:'OC'};
export function filterTamilNaduMcaRows(rows:TamilNaduMcaRow[],f:TamilNaduMcaFilters){return rows.filter(r=>r.programme===f.programme&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function tamilNaduMcaColleges(rows:TamilNaduMcaRow[],programme:TamilNaduMcaProgramme){return [...new Map(rows.filter(r=>r.programme===programme).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type TamilNaduMcaPackedRow=[string,string,string,TamilNaduMcaProgramme,TamilNaduMcaCategory,string,number,number,number];
export function packTamilNaduMcaRows(rows:TamilNaduMcaRow[]):TamilNaduMcaPackedRow[]{return rows.map(r=>[r.id,r.collegeCode,r.collegeName,r.programme,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn]);}
export function unpackTamilNaduMcaRows(rows:TamilNaduMcaPackedRow[]):TamilNaduMcaRow[]{return rows.map(([id,collegeCode,collegeName,programme,category,rankRaw,page,tableRow,tableColumn])=>({id,collegeCode,collegeName,programme,category,rankRaw,page,tableRow,tableColumn}));}
