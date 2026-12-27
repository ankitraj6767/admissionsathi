import 'server-only';
import {createHash} from 'node:crypto';
import data from '../../data/verified/ipmat-historical-thresholds.json';
import {IPMAT_SOURCES,type IpmatSource,type IpmatThreshold} from './ipmat-threshold-scope';
export const IPMAT_FACTS_HASH='cbcfc7d53250c768f159ab8e1ece9b002ec5a9a765d88907f295c82b2132ed84';
const assert=(condition:boolean)=>{if(!condition)throw new Error('IPMAT aggregate source evidence mismatch');};
assert(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')===IPMAT_FACTS_HASH);
assert(data.sources.length===5);
const indoreLabels=['Applicants with positive raw score in all three sections','Minimum sectional cut-off marks and counts meeting them','Observed Aptitude Test Score (ATS) minimum and maximum'];
const rohtakLabels=['Applicants called for Aptitude Test','Applicants who attended Aptitude Test','Attendees in DAP category, separate breakdown','Minimum cut-off marks and counts meeting them','Applicants shortlisted for Personal Interview'];
for(const [i,s] of data.sources.entries()){
 assert(s.id===IPMAT_SOURCES[i]&&s.tables.length===(s.id==='indore26'?3:5));
 for(const t of s.tables){
  const h=t[0];assert(t.every(r=>r.length===h.length));
  const body=t.slice(1);
  const total=body.at(-1)!;
  for(const [j,label] of h.entries()){
   if(total[0]==='Total'||total[0]==='Grand Total'){
    if(['Total','Female','Male','Transgender','Count'].includes(label??'')&&total[j]!==null)assert(body.slice(0,-1).reduce((n,r)=>n+Number(r[j]),0)===Number(total[j]));
   }
  }
  if(h.includes('Female')&&h.includes('Male')){
   const col=h.includes('Total')?h.indexOf('Total'):h.indexOf('Total Candidates');assert(col>=0);
   for(const r of body)assert(['Female','Male','Transgender'].filter(c=>h.includes(c)).reduce((n,c)=>n+Number(r[h.indexOf(c)]),0)===Number(r[col]));
  }
 }
}
const tables=data.sources.flatMap(s=>s.tables);
const allCells=tables.flatMap(t=>t.flat());
assert(tables.length===23&&allCells.filter(c=>c!==null).length===786&&allCells.filter(c=>c===null).length===5);
export const IPMAT_SUMMARY={sources:data.sources.length,tables:tables.length,cells:allCells.filter(c=>c!==null).length,mergedNoncells:allCells.filter(c=>c===null).length,reviewedOn:data.reviewedOn,indorePolicy:data.indorePolicy,rohtakScoreBasis:data.rohtakScoreBasis};
export function getIpmatSource(id:IpmatSource){
 const s=data.sources.find(s=>s.id===id);
 if(!s)return null;
 const labels=id==='indore26'?indoreLabels:rohtakLabels;
 let thresholds:IpmatThreshold[]=[];
 if(id==='indore26')thresholds=s.tables[1].slice(1).map(r=>({category:r[0]!,minimum:r.slice(1,4).map(Number)}));
 else if(id==='rohtak26')thresholds=s.tables[3].slice(1,-1).map(r=>({category:r[0]!,minimum:[Number(r[1])]}));
 return {...s,tables:s.tables.map((rows,i)=>({label:labels[i],rows})),thresholds};
}
