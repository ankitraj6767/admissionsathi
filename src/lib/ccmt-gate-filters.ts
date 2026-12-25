export const CCMT_GATE_PATH='/ccmt-gate-historical-scores';
export const CCMT_GATE_SOURCE='https://admissions.nic.in/CCMT/Applicant/report/orcrreport.aspx?enc=Nm7QwHILXclJQSv2YVS+7hkjtb+BA6IrXvgE0h+kRTL3bpk/0+kbOxNpu5D9SRDa';
export const CCMT_GATE_PORTAL='https://ccmt.admissions.nic.in/or-cr/';
export type CcmtGateRound='Round 1'|'Round 2'|'Round 3';
export const CCMT_GATE_ROUNDS:CcmtGateRound[]=['Round 1','Round 2','Round 3'];
export type CcmtGateRow={sourceSerial:number;round:CcmtGateRound;institute:string;programme:string;group:string;category:string;maxGateScore:number;minGateScore:number};
export type CcmtGateFilters={round:CcmtGateRound;institute:string;programme:string;group:string;category:string};
export const DEFAULT_CCMT_GATE_FILTERS:CcmtGateFilters={round:'Round 3',institute:'all',programme:'all',group:'Group 1',category:'OPEN'};
export function filterCcmtGateRows(rows:CcmtGateRow[],f:CcmtGateFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&r.group===f.group&&(f.institute==='all'||r.institute===f.institute)&&(f.programme==='all'||r.programme===f.programme)).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function ccmtGateOptions(rows:CcmtGateRow[],key:'institute'|'programme'|'group'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
type PackedRow=[number,number,number,number,number,number,number,number];
export type CcmtGatePackedRows={institutes:string[];programmes:string[];groups:string[];categories:string[];rows:PackedRow[]};
export function packCcmtGateRows(rows:CcmtGateRow[]):CcmtGatePackedRows{
 const institutes=ccmtGateOptions(rows,'institute'),programmes=ccmtGateOptions(rows,'programme'),groups=ccmtGateOptions(rows,'group'),categories=ccmtGateOptions(rows,'category');
 const indices=(v:string[])=>new Map(v.map((s,i)=>[s,i]));
 const i=indices(institutes),p=indices(programmes),g=indices(groups),c=indices(categories);
 return {institutes,programmes,groups,categories,rows:rows.map(r=>[r.sourceSerial,CCMT_GATE_ROUNDS.indexOf(r.round),i.get(r.institute)!,p.get(r.programme)!,g.get(r.group)!,c.get(r.category)!,r.maxGateScore,r.minGateScore])};
}
export function unpackCcmtGateRows(p:CcmtGatePackedRows):CcmtGateRow[]{
 return p.rows.map(([sourceSerial,round,institute,programme,group,category,maxGateScore,minGateScore])=>({sourceSerial,round:CCMT_GATE_ROUNDS[round],institute:p.institutes[institute],programme:p.programmes[programme],group:p.groups[group],category:p.categories[category],maxGateScore,minGateScore}));
}
