export const WBJEE_PHARMACY_PATH='/wbjee-pharmacy-historical-ranks';
export const WBJEE_PHARMACY_SOURCE='https://admissions.nic.in/wbjeeb/Applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdc9JHLZUYuMnwm0pj6qSl6F+UtfdcI5XT77c0SeQX0CEy';
export const WBJEE_PHARMACY_PORTAL='https://wbjeeb.nic.in/ewbjee/';
export type WbjeePharmacyRound='Round 1'|'Round 2'|'Round 3';
export const WBJEE_PHARMACY_ROUNDS:WbjeePharmacyRound[]=['Round 1','Round 2','Round 3'];
export type WbjeePharmacyRow={sourceSerial:number;round:WbjeePharmacyRound;institute:string;programme:string;stream:string;seatType:string;quota:string;category:string;openingRankRaw:string;closingRankRaw:string};
export const WBJEE_PHARMACY_POOL_SEPARATOR=' | ';
export function wbjeePharmacyPool(r:WbjeePharmacyRow){return `${r.seatType}${WBJEE_PHARMACY_POOL_SEPARATOR}${r.stream}`;}
export type WbjeePharmacyFilters={pool:string;round:WbjeePharmacyRound;institute:string;programme:string;quota:string;category:string};
export const DEFAULT_WBJEE_PHARMACY_FILTERS:WbjeePharmacyFilters={pool:'WBJEE Seats | B. Pharma',round:'Round 1',institute:'all',programme:'all',quota:'All India',category:'Open'};
export function filterWbjeePharmacyRows(rows:WbjeePharmacyRow[],f:WbjeePharmacyFilters){return rows.filter(r=>r.round===f.round&&wbjeePharmacyPool(r)===f.pool&&r.category===f.category&&r.quota===f.quota&&(f.institute==='all'||r.institute===f.institute)&&(f.programme==='all'||r.programme===f.programme)).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function wbjeePharmacyOptions(rows:WbjeePharmacyRow[],key:'institute'|'programme'|'quota'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
export type WbjeePharmacyPackedRow=[number,WbjeePharmacyRound,string,string,string,string,string,string,string,string];
export function packWbjeePharmacyRows(rows:WbjeePharmacyRow[]):WbjeePharmacyPackedRow[]{return rows.map(r=>[r.sourceSerial,r.round,r.institute,r.programme,r.stream,r.seatType,r.quota,r.category,r.openingRankRaw,r.closingRankRaw]);}
export function unpackWbjeePharmacyRows(rows:WbjeePharmacyPackedRow[]):WbjeePharmacyRow[]{return rows.map(([sourceSerial,round,institute,programme,stream,seatType,quota,category,openingRankRaw,closingRankRaw])=>({sourceSerial,round,institute,programme,stream,seatType,quota,category,openingRankRaw,closingRankRaw}));}
