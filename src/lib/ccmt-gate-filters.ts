export const CCMT_GATE_PATH='/ccmt-gate-historical-scores';
export const CCMT_GATE_SOURCE='https://admissions.nic.in/CCMT/Applicant/report/orcrreport.aspx?enc=Nm7QwHILXclJQSv2YVS+7hkjtb+BA6IrXvgE0h+kRTL3bpk/0+kbOxNpu5D9SRDa';
export const CCMT_GATE_PORTAL='https://ccmt.admissions.nic.in/or-cr/';
export type CcmtGateRow={sourceSerial:number;round:'Round 3';institute:string;programme:string;group:string;category:string;maxGateScore:number;minGateScore:number};
export type CcmtGateFilters={institute:string;programme:string;group:string;category:string};
export const DEFAULT_CCMT_GATE_FILTERS:CcmtGateFilters={institute:'all',programme:'all',group:'Group 1',category:'OPEN'};
export function filterCcmtGateRows(rows:CcmtGateRow[],f:CcmtGateFilters){return rows.filter(r=>r.category===f.category&&r.group===f.group&&(f.institute==='all'||r.institute===f.institute)&&(f.programme==='all'||r.programme===f.programme)).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function ccmtGateOptions(rows:CcmtGateRow[],key:'institute'|'programme'|'group'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
export type CcmtGatePackedRow=[CcmtGateRow['sourceSerial'], CcmtGateRow['round'], CcmtGateRow['institute'], CcmtGateRow['programme'], CcmtGateRow['group'], CcmtGateRow['category'], CcmtGateRow['maxGateScore'], CcmtGateRow['minGateScore']];
export function packCcmtGateRows(rows:CcmtGateRow[]):CcmtGatePackedRow[]{return rows.map(r=>[r.sourceSerial,r.round,r.institute,r.programme,r.group,r.category,r.maxGateScore,r.minGateScore]);}
export function unpackCcmtGateRows(rows:CcmtGatePackedRow[]):CcmtGateRow[]{return rows.map(([sourceSerial,round,institute,programme,group,category,maxGateScore,minGateScore])=>({sourceSerial,round,institute,programme,group,category,maxGateScore,minGateScore}));}
