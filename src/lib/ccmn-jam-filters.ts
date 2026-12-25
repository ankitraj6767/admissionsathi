export const CCMN_JAM_PATH='/ccmn-jam-historical-results';
export const CCMN_JAM_SOURCE='https://admissions.nic.in/CCMT/CCMNApplicant/report/orcrreport.aspx?enc=Nm7QwHILXclJQSv2YVS+7gW9lji47fOv4ZdbBeAIC1yntx8LIjFV0V/uGHsP9oqQ';
export const CCMN_JAM_PORTAL='https://ccmn.admissions.nic.in/opening-score-closing-score/';
export type CcmnJamRound='Round 1'|'Round 2'|'Round 3';
export const CCMN_JAM_ROUNDS:CcmnJamRound[]=['Round 1','Round 2','Round 3'];
export type CcmnJamRow={sourceSerial:number;round:CcmnJamRound;institute:string;programme:string;jamPaper:string;category:string;closingAIR:number;closingMarksRaw:string};
export type CcmnJamFilters={round:CcmnJamRound;institute:string;programme:string;jamPaper:string;category:string};
export const DEFAULT_CCMN_JAM_FILTERS:CcmnJamFilters={round:'Round 3',institute:'all',programme:'all',jamPaper:'Physics',category:'OPEN'};
export function filterCcmnJamRows(rows:CcmnJamRow[],f:CcmnJamFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&r.jamPaper===f.jamPaper&&(f.institute==='all'||r.institute===f.institute)&&(f.programme==='all'||r.programme===f.programme)).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function ccmnJamOptions(rows:CcmnJamRow[],key:'institute'|'programme'|'jamPaper'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
export type CcmnJamPackedRow=[CcmnJamRow['sourceSerial'], CcmnJamRow['round'], CcmnJamRow['institute'], CcmnJamRow['programme'], CcmnJamRow['jamPaper'], CcmnJamRow['category'], CcmnJamRow['closingAIR'], CcmnJamRow['closingMarksRaw']];
export function packCcmnJamRows(rows:CcmnJamRow[]):CcmnJamPackedRow[]{return rows.map(r=>[r.sourceSerial,r.round,r.institute,r.programme,r.jamPaper,r.category,r.closingAIR,r.closingMarksRaw]);}
export function unpackCcmnJamRows(rows:CcmnJamPackedRow[]):CcmnJamRow[]{return rows.map(([sourceSerial,round,institute,programme,jamPaper,category,closingAIR,closingMarksRaw])=>({sourceSerial,round,institute,programme,jamPaper,category,closingAIR,closingMarksRaw}));}
