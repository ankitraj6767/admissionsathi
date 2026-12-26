export const JEMSCN_PATH='/jemscn-historical-ranks';
export const JEMSCN_SOURCE='https://admissions.nic.in/wbjeeb/applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdc3skemVANN1b22xKZnD/LHwOFmLpfA/IvmQhaepkxZ1j';
export const JEMSCN_PORTAL='https://wbjeeb.nic.in/jemscn-2/';
export type JemscnRound='Round 1'|'Round 2'|'Round 3';
export const JEMSCN_ROUNDS:JemscnRound[]=['Round 1','Round 2','Round 3'];
export type JemscnRow={sourceSerial:number;round:JemscnRound;institute:string;programme:string;stream:string;seatType:string;quota:string;category:string;openingRankRaw:string;closingRankRaw:string};
export type JemscnFilters={round:JemscnRound;institute:string;programme:string;quota:string;category:string};
export const DEFAULT_JEMSCN_FILTERS:JemscnFilters={round:'Round 1',institute:'all',programme:'MSc-Medical Surgical Nursing',quota:'All India',category:'Open'};
export function filterJemscnRows(rows:JemscnRow[],f:JemscnFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&r.quota===f.quota&&(f.institute==='all'||r.institute===f.institute)&&r.programme===f.programme).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function jemscnOptions(rows:JemscnRow[],key:'institute'|'programme'|'quota'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
export type JemscnPackedRow=[number,JemscnRound,string,string,string,string,string,string,string,string];
export function packJemscnRows(rows:JemscnRow[]):JemscnPackedRow[]{return rows.map(r=>[r.sourceSerial,r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);}
export function unpackJemscnRows(rows:JemscnPackedRow[]):JemscnRow[]{return rows.map(([sourceSerial,round,institute,programme,stream,seatType,quota,category,openingRankRaw,closingRankRaw])=>({sourceSerial,round,institute,programme,stream,seatType,quota,category,openingRankRaw,closingRankRaw}));}
