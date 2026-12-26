export const JECA_MCA_PATH='/jeca-mca-historical-ranks';
export const JECA_MCA_SOURCE='https://admissions.nic.in/wbjeeb/Applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdc/atI4W7u6T2Q/jXKzKKRVbdqsSp7eM91vL2eVk1Di+l';
export const JECA_MCA_PORTAL='https://wbjeeb.nic.in/jeca-2/';
export type JecaMcaRound='Round 1'|'Round 2'|'Round 3';
export const JECA_MCA_ROUNDS:JecaMcaRound[]=['Round 1','Round 2','Round 3'];
export type JecaMcaRow={sourceSerial:number;round:JecaMcaRound;institute:string;programme:string;stream:string;seatType:string;quota:string;category:string;openingRankRaw:string;closingRankRaw:string};
export type JecaMcaFilters={round:JecaMcaRound;institute:string;programme:string;quota:string;category:string};
export const DEFAULT_JECA_MCA_FILTERS:JecaMcaFilters={round:'Round 1',institute:'all',programme:'all',quota:'All India',category:'Open'};
export function filterJecaMcaRows(rows:JecaMcaRow[],f:JecaMcaFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&r.quota===f.quota&&(f.institute==='all'||r.institute===f.institute)&&(f.programme==='all'||r.programme===f.programme)).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function jecaMcaOptions(rows:JecaMcaRow[],key:'institute'|'programme'|'quota'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
export type JecaMcaPackedRow=[number,JecaMcaRound,string,string,string,string,string,string,string,string];
export function packJecaMcaRows(rows:JecaMcaRow[]):JecaMcaPackedRow[]{return rows.map(r=>[r.sourceSerial,r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);}
export function unpackJecaMcaRows(rows:JecaMcaPackedRow[]):JecaMcaRow[]{return rows.map(([sourceSerial,round,institute,programme,stream,seatType,quota,category,openingRankRaw,closingRankRaw])=>({sourceSerial,round,institute,programme,stream,seatType,quota,category,openingRankRaw,closingRankRaw}));}
