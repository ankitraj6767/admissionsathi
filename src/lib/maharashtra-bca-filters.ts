export const MAHARASHTRA_BCA_PATH='/maharashtra-bca-historical-merit';
export const MAHARASHTRA_BCA_SOURCE='https://130004store02.blob.core.windows.net/130004-2021/bbabca24/BCA_CAPRound1/AICutOff_1.pdf';
export const MAHARASHTRA_BCA_PORTAL='https://bbabcacap24.mahacet.org/Public/Home.aspx';
export const MAHARASHTRA_BCA_PROGRAMMES=["B.C.A. (Visual Arts)", "BCA", "Bachelor of Computer Application (BCA)", "MASTER OF COMPUTER APPLICATIONS (INTEGRATED)"] as const;
export type MaharashtraBcaProgramme=(typeof MAHARASHTRA_BCA_PROGRAMMES)[number];
export type MaharashtraBcaRow={sourceSerial:number;choiceCode:string;institute:string;programme:MaharashtraBcaProgramme;type:'AI-AI';seatType:'AI';meritRaw:string;page:number;tableRow:number};
export type MaharashtraBcaFilters={programme:MaharashtraBcaProgramme;institute:string};
export const DEFAULT_MAHARASHTRA_BCA_FILTERS:MaharashtraBcaFilters={programme:'BCA',institute:'all'};
export function filterMaharashtraBcaRows(rows:MaharashtraBcaRow[],f:MaharashtraBcaFilters){return rows.filter(r=>r.programme===f.programme&&(f.institute==='all'||r.institute===f.institute)).sort((a,b)=>a.institute.localeCompare(b.institute));}
export function maharashtraBcaInstitutes(rows:MaharashtraBcaRow[],programme:MaharashtraBcaProgramme){return [...new Set(rows.filter(r=>r.programme===programme).map(r=>r.institute))].sort();}
export type MaharashtraBcaPackedRow=[number,string,string,MaharashtraBcaProgramme,'AI-AI','AI',string,number,number];
export function packMaharashtraBcaRows(rows:MaharashtraBcaRow[]):MaharashtraBcaPackedRow[]{return rows.map(r=>[r.sourceSerial,r.choiceCode,r.institute,r.programme,r.type,r.seatType,r.meritRaw,r.page,r.tableRow]);}
export function unpackMaharashtraBcaRows(rows:MaharashtraBcaPackedRow[]):MaharashtraBcaRow[]{return rows.map(([sourceSerial,choiceCode,institute,programme,type,seatType,meritRaw,page,tableRow])=>({sourceSerial,choiceCode,institute,programme,type,seatType,meritRaw,page,tableRow}));}
