export const JELET_PATH='/jelet-lateral-entry-historical-ranks';
export const JELET_SOURCE='https://admissions.nic.in/wbjeeb/applicant/report/orcrreport.aspx?enc=yVQCIiq12npg+pcvNJRdcwEjzW0nFmD/oy6B1HKHGEe8X+Kgx6bceqo9iPD+86W/';
export const JELET_PORTAL='https://wbjeeb.nic.in/jelet-2/';
export type JeletRound='Round 1'|'Round 2'|'Round 3';
export const JELET_ROUNDS:JeletRound[]=['Round 1','Round 2','Round 3'];
export type JeletRow={sourceSerial:number;round:JeletRound;institute:string;programme:string;stream:string;seatType:string;quota:string;category:string;openingRankRaw:string;closingRankRaw:string};
export type JeletFilters={round:JeletRound;stream:string;institute:string;programme:string;quota:string;category:string};
export const DEFAULT_JELET_FILTERS:JeletFilters={round:'Round 1',stream:'B.E./B. Tech (Lateral Entry)',institute:'all',programme:'Computer Science & Engineering',quota:'All India',category:'Open'};
export function filterJeletRows(rows:JeletRow[],f:JeletFilters){return rows.filter(r=>r.round===f.round&&r.stream===f.stream&&r.category===f.category&&r.quota===f.quota&&(f.institute==='all'||r.institute===f.institute)&&r.programme===f.programme).sort((a,b)=>a.institute.localeCompare(b.institute)||a.programme.localeCompare(b.programme));}
export function jeletOptions(rows:JeletRow[],key:'institute'|'programme'|'stream'|'quota'|'category',institute='all'){return [...new Set(rows.filter(r=>institute==='all'||r.institute===institute).map(r=>r[key]))].sort();}
// Dictionary transport keeps repeating institution, programme, stream and category strings out of each row.
export type JeletPackedRow={dictionary:string[];rows:[number,0|1|2,number,number,number,number,number,number,string,string][]};
export function packJeletRows(rows:JeletRow[]):JeletPackedRow{const dictionary:string[]=[],indices=new Map<string,number>();const index=(v:string)=>{const saved=indices.get(v);if(saved!==undefined)return saved;const i=dictionary.length;dictionary.push(v);indices.set(v,i);return i;};return {dictionary,rows:rows.map(r=>[r.sourceSerial,JELET_ROUNDS.indexOf(r.round) as 0|1|2,index(r.institute),index(r.programme),index(r.stream),index(r.seatType),index(r.quota),index(r.category),r.openingRankRaw,r.closingRankRaw])};}
export function unpackJeletRows(packed:JeletPackedRow):JeletRow[]{const {dictionary,rows}=packed;return rows.map(([sourceSerial,round,institute,programme,stream,seatType,quota,category,openingRankRaw,closingRankRaw])=>({sourceSerial,round:JELET_ROUNDS[round],institute:dictionary[institute],programme:dictionary[programme],stream:dictionary[stream],seatType:dictionary[seatType],quota:dictionary[quota],category:dictionary[category],openingRankRaw,closingRankRaw}));}
