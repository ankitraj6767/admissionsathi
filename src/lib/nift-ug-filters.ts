export const NIFT_UG_PATH='/nift-ug-historical-ranks';
export const NIFT_UG_SOURCE='https://admissions.nic.in/NIFT/applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdcz9ilgefwIQSQ1SdToHtc94zdbjP9DOMpW41HcAxyDnd';
export const NIFT_UG_PORTAL='https://nift.admissions.nic.in/or-cr/';
export type NiftUgRound='Round 1'|'Round 2'|'Round 3';
export const NIFT_UG_ROUNDS:NiftUgRound[]=['Round 1','Round 2','Round 3'];
export type NiftUgRow={sourceSerial:number;round:NiftUgRound;campus:string;programme:string;quota:string;category:string;openingRankRaw:string;closingRankRaw:string};
export type NiftUgFilters={round:NiftUgRound;campus:string;programme:string;quota:string;category:string};
export const DEFAULT_NIFT_UG_FILTERS:NiftUgFilters={round:'Round 3',campus:'all',programme:'all',quota:'All India Quota',category:'Open'};
export function filterNiftUgRows(rows:NiftUgRow[],f:NiftUgFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&r.quota===f.quota&&(f.campus==='all'||r.campus===f.campus)&&(f.programme==='all'||r.programme===f.programme)).sort((a,b)=>a.campus.localeCompare(b.campus)||a.programme.localeCompare(b.programme));}
export function niftUgOptions(rows:NiftUgRow[],key:'campus'|'programme'|'quota'|'category',campus='all'){return [...new Set(rows.filter(r=>campus==='all'||r.campus===campus).map(r=>r[key]))].sort();}
export type NiftUgPackedRow=[number,NiftUgRound,string,string,string,string,string,string];
export function packNiftUgRows(rows:NiftUgRow[]):NiftUgPackedRow[]{return rows.map(r=>[r.sourceSerial,r.round,r.campus,r.programme,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);}
export function unpackNiftUgRows(rows:NiftUgPackedRow[]):NiftUgRow[]{return rows.map(([sourceSerial,round,campus,programme,quota,category,openingRankRaw,closingRankRaw])=>({sourceSerial,round,campus,programme,quota,category,openingRankRaw,closingRankRaw}));}
