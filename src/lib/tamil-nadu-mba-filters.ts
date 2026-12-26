export const TAMIL_NADU_MBA_PATH='/tamil-nadu-mba-historical-ranks';
export const TAMIL_NADU_MBA_SOURCE='https://static.tn-mbamca.com/docs/MBA_Rank_Cutoff_2025.pdf';
export const TAMIL_NADU_MBA_PORTAL='https://www.tn-mbamca.com/';
export const TAMIL_NADU_MBA_CATEGORIES=["OC", "BC", "BCM", "MBC", "SC", "SCA", "ST"] as const;
export const TAMIL_NADU_MBA_PROGRAMMES=["MBA", "MBA (Agri business management)", "MBA (Artificial Intelligence and Data Science)", "MBA (BUSINESS ANALYTICS) (SS)", "MBA (Bussiness Analytics)", "MBA (Design Thinking)", "MBA (GENERAL MANAGEMENT)", "MBA (HOSPITAL ADMINISTRATION)", "MBA (Innovation, Entreprenuership and Venture Development)", "MBA (LOGISTICS AND SUPPLY CHAIN MANAGEMENT)", "MBA (Project Management)", "MBA (SS)", "MBA (TOURISM MANAGEMENT) (SS)", "MBA (Waste management and social entrepreneurship) (SS)", "MBA(Digital Media and Marketting Communication)", "MBA(International Business)"] as const;
export type TamilNaduMbaCategory=(typeof TAMIL_NADU_MBA_CATEGORIES)[number];
export type TamilNaduMbaProgramme=(typeof TAMIL_NADU_MBA_PROGRAMMES)[number];
export type TamilNaduMbaRow={id:string;collegeCode:string;collegeName:string;programme:TamilNaduMbaProgramme;category:TamilNaduMbaCategory;rankRaw:string;page:number;tableRow:number;tableColumn:number};
export type TamilNaduMbaFilters={programme:TamilNaduMbaProgramme;college:string;category:TamilNaduMbaCategory};
export const DEFAULT_TAMIL_NADU_MBA_FILTERS:TamilNaduMbaFilters={programme:'MBA',college:'all',category:'OC'};
export function filterTamilNaduMbaRows(rows:TamilNaduMbaRow[],f:TamilNaduMbaFilters){return rows.filter(r=>r.programme===f.programme&&r.category===f.category&&(f.college==='all'||r.collegeCode===f.college)).sort((a,b)=>a.collegeName.localeCompare(b.collegeName));}
export function tamilNaduMbaColleges(rows:TamilNaduMbaRow[],programme:TamilNaduMbaProgramme){return [...new Map(rows.filter(r=>r.programme===programme).map(r=>[r.collegeCode,r.collegeName])).entries()].sort((a,b)=>a[1].localeCompare(b[1]));}
export type TamilNaduMbaPackedRow=[string,string,string,TamilNaduMbaProgramme,TamilNaduMbaCategory,string,number,number,number];
export function packTamilNaduMbaRows(rows:TamilNaduMbaRow[]):TamilNaduMbaPackedRow[]{return rows.map(r=>[r.id,r.collegeCode,r.collegeName,r.programme,r.category,r.rankRaw,r.page,r.tableRow,r.tableColumn]);}
export function unpackTamilNaduMbaRows(rows:TamilNaduMbaPackedRow[]):TamilNaduMbaRow[]{return rows.map(([id,collegeCode,collegeName,programme,category,rankRaw,page,tableRow,tableColumn])=>({id,collegeCode,collegeName,programme,category,rankRaw,page,tableRow,tableColumn}));}
