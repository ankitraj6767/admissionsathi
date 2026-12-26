export const MAHARASHTRA_UG_MANAGEMENT_PATH='/maharashtra-ug-management-historical-merit';
export const MAHARASHTRA_UG_MANAGEMENT_SOURCE='https://130004store02.blob.core.windows.net/130004-2021/bbabca24/BBA_CAPRound1/AICutOOff_1.pdf';
export const MAHARASHTRA_UG_MANAGEMENT_PORTAL='https://bbabcacap24.mahacet.org/Public/Home.aspx';
export const MAHARASHTRA_UG_MANAGEMENT_PROGRAMMES=["B.B.A. (Data Analytics)", "B.B.A. (Design and Innovation)", "BBA", "BBA (Hospitality and Tourism Management)", "BBA(Innovation and Entrepreneurship)", "BBA/MBA (Integrated)", "BMS", "BMS (Computer Application and Business Analytics)", "BMS (E-Commerce Operation)", "Bachelor of Business Administration in Computer Application", "Bachelor of Business Administration in International Business"] as const;
export type MaharashtraUgManagementProgramme=(typeof MAHARASHTRA_UG_MANAGEMENT_PROGRAMMES)[number];
export type MaharashtraUgManagementRow={sourceSerial:number;choiceCode:string;institute:string;programme:MaharashtraUgManagementProgramme;type:'AI-AI';seatType:'AI';meritRaw:string;page:number;tableRow:number};
export type MaharashtraUgManagementFilters={programme:MaharashtraUgManagementProgramme;institute:string};
export const DEFAULT_MAHARASHTRA_UG_MANAGEMENT_FILTERS:MaharashtraUgManagementFilters={programme:'BBA',institute:'all'};
export function filterMaharashtraUgManagementRows(rows:MaharashtraUgManagementRow[],f:MaharashtraUgManagementFilters){return rows.filter(r=>r.programme===f.programme&&(f.institute==='all'||r.institute===f.institute)).sort((a,b)=>a.institute.localeCompare(b.institute));}
export function maharashtraUgManagementInstitutes(rows:MaharashtraUgManagementRow[],programme:MaharashtraUgManagementProgramme){return [...new Set(rows.filter(r=>r.programme===programme).map(r=>r.institute))].sort();}
export type MaharashtraUgManagementPackedRow=[number,string,string,MaharashtraUgManagementProgramme,'AI-AI','AI',string,number,number];
export function packMaharashtraUgManagementRows(rows:MaharashtraUgManagementRow[]):MaharashtraUgManagementPackedRow[]{return rows.map(r=>[r.sourceSerial,r.choiceCode,r.institute,r.programme,r.type,r.seatType,r.meritRaw,r.page,r.tableRow]);}
export function unpackMaharashtraUgManagementRows(rows:MaharashtraUgManagementPackedRow[]):MaharashtraUgManagementRow[]{return rows.map(([sourceSerial,choiceCode,institute,programme,type,seatType,meritRaw,page,tableRow])=>({sourceSerial,choiceCode,institute,programme,type,seatType,meritRaw,page,tableRow}));}
