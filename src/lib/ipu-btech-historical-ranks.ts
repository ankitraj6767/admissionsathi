import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import data from '../../data/verified/ipu-btech-2026-round2-3-cutoffs.json';
import {IPU_BTECH_SOURCE_PINS} from './ipu-btech-source-pins';

export const IPU_BTECH_HISTORY_ROUTE='/ipu-btech-historical-ranks';
export const IPU_BTECH_PAGE_SIZE=36;
export const IPU_BTECH_ROUNDS=['2','3'] as const;
export const IPU_BTECH_ARCHIVE='https://ipu.admissions.nic.in/cut-off-2026-27/page/2/';
export const IPU_BTECH_PROGRAMME_SOURCE='https://ipu.ac.in/Pubinfo2026/nt290126515%20%289%29.pdf#page=1';
const nonempty=(n:number)=>z.string().min(1).max(n);
const rank=z.number().int().min(1).max(9999999);
const cell=z.tuple([rank,z.string().max(80),rank,z.string().max(80),nonempty(300)]);
const sourceRow=z.object({serial:z.number().int().min(1).max(120),institute:nonempty(450),course:nonempty(300),page:z.number().int().min(1).max(6),cells:z.array(cell.nullable()).min(21).max(23)}).strict();
const sourceDoc=z.object({id:z.enum(['round-2','round-3']),round:z.union([z.literal(2),z.literal(3)]),listedOn:z.string().date(),sourceUrl:z.string().url(),sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),pageCount:z.number().int().min(1).max(6),columns:z.array(z.string().regex(/^[A-Z]{5,8}$/)),cells:z.number().int().min(1),annotatedCells:z.number().int().min(0),reversedCells:z.number().int().min(0),rows:z.array(sourceRow).length(120)}).strict();
const manifest=z.object({schemaVersion:z.literal(1),reviewedOn:z.string().date(),issuer:z.literal('Guru Gobind Singh Indraprastha University'),academicCycle:z.literal('2026-27'),programmeCode:z.literal(131),archive:z.literal(IPU_BTECH_ARCHIVE),programmeSource:z.literal(IPU_BTECH_PROGRAMME_SOURCE),documents:z.array(sourceDoc).length(2)}).strict();
export type IpuBtechRankCell={id:string;serial:number;institute:string;course:string;page:number;category:string;minRank:number;minAnnotation:string;maxRank:number;maxAnnotation:string;printed:string;comparable:boolean};
export function readIpuBtechSource(input:unknown){
    const d=manifest.parse(input),seen=new Set<string>();
    const documents=d.documents.map(doc=>{
        if(seen.has(doc.id))throw new Error('Duplicate IPU source document');
        seen.add(doc.id);
        const pin=IPU_BTECH_SOURCE_PINS[doc.id];
        for(const k of ['round','listedOn','sourceUrl','sourceSha256','pageCount','cells','annotatedCells','reversedCells'] as const)if(doc[k]!==pin[k])throw new Error('IPU source identity drift');
        if(JSON.stringify(doc.columns)!==JSON.stringify(pin.columns)||doc.rows.length!==pin.rowCount||createHash('sha256').update(JSON.stringify(doc.rows)).digest('hex')!==pin.rowsSha256)throw new Error('IPU printed matrix drift');
        const entries:IpuBtechRankCell[]=[];let annotations=0,reversed=0,lastPage=0;
        for(const [i,row] of doc.rows.entries()){
            if(row.serial!==i+1||row.page>doc.pageCount||row.page<lastPage||row.cells.length!==doc.columns.length)throw new Error('IPU serial or source page mismatch');
            lastPage=row.page;
            row.cells.forEach((v,index)=>{
                if(v===null)return;
                const [minRank,minAnnotation,maxRank,maxAnnotation,printed]=v;
                const m=/^Min Rank\s*-\s*(\d+)\s*(.*?)\s*Max Rank\s*-\s*(\d+)\s*(.*)$/.exec(printed);
                if(!m||Number(m[1])!==minRank||m[2]!==minAnnotation||Number(m[3])!==maxRank||m[4]!==maxAnnotation)throw new Error('IPU literal source cell drift');
                const annotated=!!minAnnotation||!!maxAnnotation;
                if(annotated)annotations++;
                if(minRank>maxRank){if(!annotated)throw new Error('Unannotated reversed IPU endpoint');reversed++;}
                const category=doc.columns[index];
                entries.push({id:doc.id+'|'+row.serial+'|'+category,serial:row.serial,institute:row.institute,course:row.course,page:row.page,category,minRank,minAnnotation,maxRank,maxAnnotation,printed,comparable:!annotated&&minRank<=maxRank});
            });
        }
        if(entries.length!==doc.cells||annotations!==doc.annotatedCells||reversed!==doc.reversedCells)throw new Error('IPU cell count mismatch');
        const {rows,...summary}=doc;
        return {...summary,sourceRows:rows.length,entries,missingCells:rows.length*doc.columns.length-doc.cells};
    });
    return {...d,documents};
}
const source=readIpuBtechSource(data);
export const IPU_BTECH_REVIEWED=source.reviewedOn;
export const IPU_BTECH_COUNTS={
    documents:source.documents.length,sourceRows:source.documents.reduce((n,d)=>n+d.sourceRows,0),
    numericPairs:source.documents.reduce((n,d)=>n+d.cells,0),
    annotatedPairs:source.documents.reduce((n,d)=>n+d.annotatedCells,0),
    reversedAnnotatedPairs:source.documents.reduce((n,d)=>n+d.reversedCells,0),
    missingCells:source.documents.reduce((n,d)=>n+d.missingCells,0),
    plainOrderedPairs:source.documents.reduce((n,d)=>n+d.entries.filter(e=>e.comparable).length,0),
};
export const IPU_BTECH_CATEGORY_CODES=[...new Set(source.documents.flatMap(d=>d.columns))].sort();
type Params=Record<string,string|string[]|undefined>;
export type IpuBtechFilters={round:'2'|'3';category:string;q:string;unannotated:boolean;page:number};
const query=(raw:unknown):string=>{
    if(typeof raw!=='string'||raw.length>80)return '';
    const q=raw.normalize('NFKC').trim().replace(/\s+/g,' ');
    return q.length<=80&&/^[\p{L}\p{N} .&(),'/\-]*$/u.test(q)&&!q.includes('://')?q:'';
};
export function parseIpuBtechFilters(params:Params):IpuBtechFilters{
    const round=IPU_BTECH_ROUNDS.find(v=>v===params.round)??'3';
    const doc=source.documents.find(v=>v.round===Number(round))!;
    const category=doc.columns.find(v=>v===params.category)??'';
    const page=typeof params.page==='string'&&/^[1-9]\d{0,3}$/.test(params.page)?Number(params.page):1;
    return {round,category,q:query(params.q),unannotated:params.unannotated==='1',page};
}
export function ipuBtechHref(input:IpuBtechFilters,page=1):string{
    const f=parseIpuBtechFilters({...input,unannotated:input.unannotated?'1':undefined,page:String(page)});
    const q=new URLSearchParams();
    if(f.round!=='3')q.set('round',f.round);
    if(f.category)q.set('category',f.category);
    if(f.q)q.set('q',f.q);
    if(f.unannotated)q.set('unannotated','1');
    if(f.page>1)q.set('page',String(f.page));
    return IPU_BTECH_HISTORY_ROUTE+(q.size?'?'+q.toString():'');
}
export function searchIpuBtech(input:IpuBtechFilters){
    const f=parseIpuBtechFilters({...input,unannotated:input.unannotated?'1':undefined,page:String(input.page)});
    const doc=source.documents.find(d=>d.round===Number(f.round))!;
    const terms=f.q.toLowerCase().split(' ').filter(Boolean);
    const matched=doc.entries.filter(e=>(!f.category||e.category===f.category)&&(!f.unannotated||e.comparable)&&terms.every(q=>(e.institute+' '+e.course+' '+e.serial).toLowerCase().includes(q)));
    const pageCount=Math.max(1,Math.ceil(matched.length/IPU_BTECH_PAGE_SIZE)),page=Math.min(pageCount,f.page),offset=(page-1)*IPU_BTECH_PAGE_SIZE;
    const {entries:_all,...document}=doc;
    return {document,total:matched.length,pageCount,page,start:matched.length?offset+1:0,end:Math.min(offset+IPU_BTECH_PAGE_SIZE,matched.length),rows:matched.slice(offset,offset+IPU_BTECH_PAGE_SIZE)};
}
