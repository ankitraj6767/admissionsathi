import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import facts from '../../data/verified/comedk-architecture-2026-ranks.json';
import {COMEDK_ARCH_PORTAL,COMEDK_ARCH_NOTICE,COMEDK_ARCH_SOURCES,ARCH_BRANCHES,ARCH_BRANCH_LABELS,ARCH_VIEWS,ARCH_VIEW_SCOPE,type ArchScope,type ArchRow,type ArchCell} from './comedk-architecture-scope';
const source=z.object({round:z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4)]),publishedOn:z.string().date(),url:z.string().url(),sha256:z.string().regex(/^[a-f0-9]{64}$/),pages:z.number().int().positive(),matrixCells:z.number().int().positive(),numeric:z.number().int().nonnegative(),blank:z.number().int().nonnegative()}).strict();
const school=z.object({code:z.string().regex(/^E\d{3}$/),label:z.string().min(1).max(180)}).strict();
const branch=z.object({code:z.enum(ARCH_BRANCHES),label:z.string().min(1).max(100)}).strict();
const cell=z.tuple([z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(4)]),z.string().regex(/^E\d{3}$/),z.enum(ARCH_BRANCHES),z.enum(['GM','KKR']),z.number().int().positive().nullable(),z.number().int().min(1).max(2),z.number().int().min(2).max(40),z.number().int().min(4).max(7)]);
const schema=z.object({schemaVersion:z.literal(1),year:z.literal(2026),reviewedOn:z.literal('2026-12-28'),issuer:z.literal('COMEDK'),portal:z.literal(COMEDK_ARCH_PORTAL),rankNotice:z.literal(COMEDK_ARCH_NOTICE),rankNoticeSha256:z.literal('30ec51284d67eb9ca9e4e3a9140f43051cc3817a5620662f34057759c7586474'),sources:z.array(source).length(4),branches:z.array(branch).length(4),colleges:z.array(school).length(19),cells:z.array(cell).length(380)}).strict();
export const ARCH_FACTS_HASH='f4fa5ee57560a17bbb9abb94fd14c211a2538b551ed8763b7a578d1563e21fa1';
const expected=[
 [1,'2026-08-12','16843990b6d1ae028231eade82cf9341b5cd8f3aee3b6ac63371ee8176fdbc21',2,152,30,122],
 [2,'2026-08-20','e5297ba2d26c8917e6a30b4183c869dd27bc288ae763c0b5f7e0ac5117ef028a',1,76,4,72],
 [3,'2026-09-02','b64eec4ef9e77b92f60cfe9d444693a3e50c54edc4b946519069fbf7f8687807',1,76,17,59],
 [4,'2026-09-09','a98d897314ac07d73681f327f725ed67baa2762f7d432dc13d92600e6d603e52',1,76,8,68],
] as const;
export function parseArchFacts(input:unknown){
 if(createHash('sha256').update(JSON.stringify(input)+'\n','utf8').digest('hex')!==ARCH_FACTS_HASH)throw new Error('COMEDK architecture source facts changed');
 const d=schema.parse(input),schools=new Set(d.colleges.map(r=>r.code)),branches=new Set(d.branches.map(r=>r.code)),keys=new Set<string>(),pins=new Set<string>();
 if(schools.size!==19||branches.size!==4||d.branches.some(b=>b.label!==ARCH_BRANCH_LABELS[b.code]))throw new Error('COMEDK architecture identity changed');
 d.sources.forEach((s,i)=>{const [r,date,sha,pages,matrixCells,numeric,blank]=expected[i];if(s.round!==r||s.publishedOn!==date||s.sha256!==sha||s.url!==COMEDK_ARCH_SOURCES[r]||s.pages!==pages||s.matrixCells!==matrixCells||s.numeric!==numeric||s.blank!==blank)throw new Error('COMEDK arch source identity changed');});
 let numeric=0;
 for(const [r,c,b,cat,rank,page,row,col] of d.cells){
  const key=[r,c,b,cat].join('|'),pin=[r,page,row,col].join('|');
  if(!schools.has(c)||!branches.has(b)||keys.has(key)||pins.has(pin)||(r===2&&cat!=='KKR')||(r>=3&&cat!=='GM')||(r>1&&page!==1))throw new Error('Invalid architecture scope');
  keys.add(key);pins.add(pin);if(rank!==null)numeric++;
 }
 if(numeric!==59)throw new Error('Architecture denominator changed');
 return d;
}
const d=parseArchFacts(facts);
const schoolMap=new Map(d.colleges.map(x=>[x.code,x.label]));
const baseline=new Map(d.cells.filter(c=>c[0]===1).map(c=>[[c[1],c[2],c[3]].join('|'),c]));
const viewCell=(c:typeof d.cells[number]):ArchCell=>({rank:c[4],page:c[5],row:c[6],column:c[7]});
export const ARCH_SUMMARY={reviewedOn:d.reviewedOn,schools:d.colleges.length,cells:d.cells.length,numeric:59,blank:321,sourcePages:5};
export function getArchRows(s:ArchScope):ArchRow[]{
 if(!ARCH_VIEWS.includes(s.view)||!ARCH_BRANCHES.includes(s.branch))return [];
 const {round,category}=ARCH_VIEW_SCOPE[s.view];
 return d.cells.filter(c=>c[0]===round&&c[2]===s.branch&&c[3]===category).map(c=>{
  const b=baseline.get([c[1],c[2],c[3]].join('|'));
  return {collegeCode:c[1],college:schoolMap.get(c[1])!,current:viewCell(c),prior:round>1&&b?viewCell(b):null};
 });
}
