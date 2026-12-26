export const JENPAS_UG_PATH='/jenpas-ug-historical-ranks';
export const JENPAS_UG_SOURCE='https://admissions.nic.in/wbjeeb/applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdc1g2ISS6uvcbD8bPFNs+fxgRhTSCfS1t4emWCWIvF9uH';
export const JENPAS_UG_PORTAL='https://wbjeeb.nic.in/jenpas-ug-2/';
export type JenpasUgRound='Round 1'|'Round 2'|'Round 3';
export const JENPAS_UG_ROUNDS:JenpasUgRound[]=['Round 1','Round 2','Round 3'];
export type JenpasUgRow={sourceSerial:number;round:JenpasUgRound;institute:string;programme:string;stream:string;quota:string;category:string;openingRankRaw:string;closingRankRaw:string};
export type JenpasUgFilters={round:JenpasUgRound;institute:string;programme:string;quota:string;category:string};
export const DEFAULT_JENPAS_UG_FILTERS:JenpasUgFilters={round:'Round 1',institute:'all',programme:'all',quota:'Home State',category:'Open'};
export function filterJenpasUgRows(rows:JenpasUgRow[],f:JenpasUgFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&r.quota===f.quota&&(f.institute==='all'||r.institute===f.institute)&&(f.programme==='all'||r.programme===f.programme)).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function jenpasUgOptions(rows:JenpasUgRow[],key:'institute'|'programme'|'quota'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
// Dictionary transport keeps repeating institution, programme, stream and category strings out of each row.
export type JenpasUgPackedRow={dictionary:string[];rows:[number,0|1|2,number,number,number,number,number,string,string][]};
export function packJenpasUgRows(rows:JenpasUgRow[]):JenpasUgPackedRow{const dictionary:string[]=[],indices=new Map<string,number>();const index=(v:string)=>{const saved=indices.get(v);if(saved!==undefined)return saved;const i=dictionary.length;dictionary.push(v);indices.set(v,i);return i;};return {dictionary,rows:rows.map(r=>[r.sourceSerial,JENPAS_UG_ROUNDS.indexOf(r.round) as 0|1|2,index(r.institute),index(r.programme),index(r.stream),index(r.quota),index(r.category),r.openingRankRaw,r.closingRankRaw])};}
export function unpackJenpasUgRows(packed:JenpasUgPackedRow):JenpasUgRow[]{const {dictionary,rows}=packed;return rows.map(([sourceSerial,round,institute,programme,stream,quota,category,openingRankRaw,closingRankRaw])=>({sourceSerial,round:JENPAS_UG_ROUNDS[round],institute:dictionary[institute],programme:dictionary[programme],stream:dictionary[stream],quota:dictionary[quota],category:dictionary[category],openingRankRaw,closingRankRaw}));}
