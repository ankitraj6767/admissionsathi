export const ANM_GNM_PATH='/anm-gnm-historical-ranks';
export const ANM_GNM_SOURCE='https://admissions.nic.in/wbjeeb/applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdc529ugMvi2JNNbSKat58BEhAwfZDxzydp1VwwhcHnTZO';
export const ANM_GNM_PORTAL='https://wbjeeb.nic.in/anm-gnm-2/';
export type AnmGnmRound='Round 1'|'Round 2'|'Round 3';
export const ANM_GNM_ROUNDS:AnmGnmRound[]=['Round 1','Round 2','Round 3'];
export type AnmGnmRow={sourceSerial:number;round:AnmGnmRound;institute:string;programme:string;stream:string;seatType:string;quota:string;category:string;openingRankRaw:string;closingRankRaw:string};
export type AnmGnmFilters={round:AnmGnmRound;institute:string;programme:string;quota:string;category:string};
export const DEFAULT_ANM_GNM_FILTERS:AnmGnmFilters={round:'Round 1',institute:'all',programme:'General Nursing and Midwifery (GNM)',quota:'Home State',category:'Open'};
export function filterAnmGnmRows(rows:AnmGnmRow[],f:AnmGnmFilters){return rows.filter(r=>r.round===f.round&&r.category===f.category&&r.quota===f.quota&&(f.institute==='all'||r.institute===f.institute)&&r.programme===f.programme).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function anmGnmOptions(rows:AnmGnmRow[],key:'institute'|'programme'|'quota'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
// Dictionary transport keeps repeating institution, programme, stream and category strings out of each row.
export type AnmGnmPackedRow={dictionary:string[];rows:[number,0|1|2,number,number,number,number,number,number,string,string][]};
export function packAnmGnmRows(rows:AnmGnmRow[]):AnmGnmPackedRow{const dictionary:string[]=[],indices=new Map<string,number>();const index=(v:string)=>{const saved=indices.get(v);if(saved!==undefined)return saved;const i=dictionary.length;dictionary.push(v);indices.set(v,i);return i;};return {dictionary,rows:rows.map(r=>[r.sourceSerial,ANM_GNM_ROUNDS.indexOf(r.round) as 0|1|2,index(r.institute),index(r.programme),index(r.stream),index(r.seatType),index(r.quota),index(r.category),r.openingRankRaw,r.closingRankRaw])};}
export function unpackAnmGnmRows(packed:AnmGnmPackedRow):AnmGnmRow[]{const {dictionary,rows}=packed;return rows.map(([sourceSerial,round,institute,programme,stream,seatType,quota,category,openingRankRaw,closingRankRaw])=>({sourceSerial,round:ANM_GNM_ROUNDS[round],institute:dictionary[institute],programme:dictionary[programme],stream:dictionary[stream],seatType:dictionary[seatType],quota:dictionary[quota],category:dictionary[category],openingRankRaw,closingRankRaw}));}
