import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import manifest from '../../data/verified/ipu-mba-2026-round3-cutoffs.json';
import {IPU_MBA_SOURCE_PINS} from './ipu-mba-source-pins';
export const IPU_MBA_ROUTE='/ipu-mba-historical-ranks';
export const IPU_MBA_ARCHIVE='https://ipu.admissions.nic.in/cut-off-2026-27/';
export const IPU_MBA_EXAMS=['CAT','CMAT','CET'] as const;
const rank=z.number().int().min(1).max(9999999);
const cell=z.tuple([rank,z.string().max(80),rank,z.string().max(80),z.string().min(1).max(300)]);
const row=z.object({serial:z.number().int().min(1).max(23),institute:z.string().min(1).max(450),course:z.string().min(1).max(300),page:z.number().int().min(1).max(2),cells:z.array(cell.nullable()).min(7).max(14)}).strict();
const doc=z.object({route:z.enum(IPU_MBA_EXAMS),sourceUrl:z.string().url(),sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),pageCount:z.number().int().min(1).max(2),columns:z.array(z.string().regex(/^[A-Z]{6}$/)),numericPairs:z.number().int().min(1),annotatedPairs:z.number().int().min(0),rows:z.array(row)}).strict();
const schema=z.object({schemaVersion:z.literal(1),issuer:z.literal('Guru Gobind Singh Indraprastha University'),cycle:z.literal('2026-27'),round:z.literal(3),programmeCode:z.literal(101),listedOn:z.literal('2026-08-03'),reviewedOn:z.literal('2026-12-27'),archive:z.literal(IPU_MBA_ARCHIVE),documents:z.array(doc).length(3)}).strict();
export type IpuMbaCell={id:string;serial:number;institute:string;course:string;page:number;category:string;minRank:number;maxRank:number;minAnnotation:string;maxAnnotation:string;printed:string;comparable:boolean};
export function readIpuMbaSource(input:unknown){
    const m=schema.parse(input),seen=new Set<string>();
    const documents=m.documents.map(d=>{
        if(seen.has(d.route))throw new Error('Duplicate MBA source route');seen.add(d.route);
        const pin=IPU_MBA_SOURCE_PINS[d.route];
        for(const k of ['sourceUrl','sourceSha256','pageCount','numericPairs','annotatedPairs'] as const)if(d[k]!==pin[k])throw new Error('MBA source identity drift');
        if(JSON.stringify(d.columns)!==JSON.stringify(pin.columns)||d.rows.length!==pin.rowCount||createHash('sha256').update(JSON.stringify(d.rows)).digest('hex')!==pin.rowsSha256)throw new Error('MBA source matrix drift');
        const entries:IpuMbaCell[]=[];let annotations=0;let lastPage=0;
        for(const [i,r] of d.rows.entries()){
            if(r.serial!==i+1||r.page>pin.pageCount||r.page<lastPage||r.cells.length!==d.columns.length)throw new Error('MBA row scope drift');lastPage=r.page;
            r.cells.forEach((c,j)=>{
                if(c===null)return;
                const [minRank,minAnnotation,maxRank,maxAnnotation,printed]=c;
                const p=/^Min Rank\s*-\s*(\d+)\s*(.*?)\s*Max Rank\s*-\s*(\d+)\s*(.*)$/.exec(printed);
                if(!p||Number(p[1])!==minRank||Number(p[3])!==maxRank||p[2]!==minAnnotation||p[4]!==maxAnnotation||minRank>maxRank)throw new Error('MBA source cell mismatch');
                const category=d.columns[j];const comparable=!minAnnotation&&!maxAnnotation;if(!comparable)annotations++;
                entries.push({id:d.route+'|'+r.serial+'|'+category,serial:r.serial,institute:r.institute,course:r.course,page:r.page,category,minRank,maxRank,minAnnotation,maxAnnotation,printed,comparable});
            });
        }
        if(entries.length!==d.numericPairs||annotations!==d.annotatedPairs)throw new Error('MBA populated count drift');
        const {rows,...summary}=d;
        return {...summary,sourceRows:rows.length,blankCells:rows.length*d.columns.length-d.numericPairs,entries};
    });
    return {...m,documents};
}
const source=readIpuMbaSource(manifest);
export const IPU_MBA_REVIEWED=source.reviewedOn;
export const IPU_MBA_COUNTS={sourceRows:source.documents.reduce((n,d)=>n+d.sourceRows,0),numericPairs:source.documents.reduce((n,d)=>n+d.numericPairs,0),annotatedPairs:source.documents.reduce((n,d)=>n+d.annotatedPairs,0),blankCells:source.documents.reduce((n,d)=>n+d.blankCells,0)};
export const IPU_MBA_CODES=[...new Set(source.documents.flatMap(d=>d.columns))].sort();
type Raw=Record<string,string|string[]|undefined>;
export type IpuMbaFilters={exam:typeof IPU_MBA_EXAMS[number];category:string;q:string;page:number};
export function parseIpuMbaFilters(p:Raw):IpuMbaFilters{
    const exam=IPU_MBA_EXAMS.find(v=>v===p.exam)??'CAT';
    const d=source.documents.find(d=>d.route===exam)!;
    const category=d.columns.find(c=>c===p.category)??'';
    const q=typeof p.q==='string'&&p.q.length<=80?p.q.normalize('NFKC').trim().replace(/\s+/g,' '):'';
    return {exam,category,q:q.length<=80&&/^[\p{L}\p{N} .&(),'/\-]*$/u.test(q)?q:'',page:typeof p.page==='string'&&/^[1-9]\d{0,3}$/.test(p.page)?Number(p.page):1};
}
export function ipuMbaHref(f:IpuMbaFilters,page:number){const p=new URLSearchParams({exam:f.exam});if(f.category)p.set('category',f.category);if(f.q)p.set('q',f.q);if(page>1)p.set('page',String(page));return IPU_MBA_ROUTE+'?'+p;}
export function searchIpuMba(f:IpuMbaFilters){
    f=parseIpuMbaFilters({exam:f.exam,category:f.category,q:f.q,page:String(f.page)});
    const d=source.documents.find(d=>d.route===f.exam)!;
    const terms=f.q.toLowerCase().split(' ').filter(Boolean);
    const matches=d.entries.filter(e=>(!f.category||e.category===f.category)&&terms.every(t=>(e.institute+' '+e.course+' '+e.serial).toLowerCase().includes(t)));
    const pageCount=Math.max(1,Math.ceil(matches.length/24)),page=Math.min(pageCount,f.page),start=(page-1)*24;
    const {entries:_all,...document}=d;
    return {document,rows:matches.slice(start,start+24),total:matches.length,page,pageCount,start:matches.length?start+1:0,end:Math.min(start+24,matches.length)};
}
