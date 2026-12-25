export const NIFT_PG_PATH='/nift-pg-historical-ranks';
export const NIFT_PG_SOURCE='https://admissions.nic.in/NIFT/applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdcx9lwzJqqVW15EnzUWK3tHrNdC7786RwFKNOewZZLv8H';
export const NIFT_PG_PORTAL='https://nift.admissions.nic.in/or-cr/';
export type NiftPgRound='Round 1'|'Round 2'|'Round 3';
export const NIFT_PG_ROUNDS:NiftPgRound[]=['Round 1','Round 2','Round 3'];
export type NiftPgRow={sourceSerial:number;round:NiftPgRound;campus:string;programme:string;quota:string;category:string;openingRankRaw:string;closingRankRaw:string};
export type NiftPgFilters={round:NiftPgRound;campus:string;programme:string;quota:string;category:string};
export const DEFAULT_NIFT_PG_FILTERS:NiftPgFilters={round:'Round 1',campus:'all',programme:'all',quota:'All India Quota',category:'Open'};
export function filterNiftPgRows(rows:NiftPgRow[],f:NiftPgFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&r.quota===f.quota&&(f.campus==='all'||r.campus===f.campus)&&(f.programme==='all'||r.programme===f.programme)).sort((a,b)=>a.campus.localeCompare(b.campus)||a.programme.localeCompare(b.programme));}
export function niftPgOptions(rows:NiftPgRow[],key:'campus'|'programme'|'quota'|'category',campus='all'){return [...new Set(rows.filter(r=>campus==='all'||r.campus===campus).map(r=>r[key]))].sort();}
export type NiftPgPackedRow=[number,NiftPgRound,string,string,string,string,string,string];
export function packNiftPgRows(rows:NiftPgRow[]):NiftPgPackedRow[]{return rows.map(r=>[r.sourceSerial,r.round,r.campus,r.programme,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);}
export function unpackNiftPgRows(rows:NiftPgPackedRow[]):NiftPgRow[]{return rows.map(([sourceSerial,round,campus,programme,quota,category,openingRankRaw,closingRankRaw])=>({sourceSerial,round,campus,programme,quota,category,openingRankRaw,closingRankRaw}));}
