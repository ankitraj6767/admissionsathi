import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import manifestData from '../../data/verified/karnataka-pgcet-2025-mba-mca-cutoffs.json';
import {KEA_PGCET_SOURCE_PINS} from './karnataka-pgcet-source-pins';

export const KEA_PGCET_HISTORY_ROUTE='/karnataka-pgcet-historical-ranks';
export const KEA_PGCET_PAGE_SIZE=36;
export const KEA_PGCET_ROUNDS=['first','second','final'] as const;
export const KEA_PGCET_PROGRAMMES=['mba','mca'] as const;
export const KEA_PGCET_SEATS=['r','h'] as const;
export const KEA_PGCET_SCOPE_LABEL={r:'Rest Of Karnataka',h:'371(j) Kalyana Karnataka'} as const;
export const KEA_PGCET_ROUND_LABEL={first:'First Round',second:'Second Round',final:'Final Round'} as const;
export const KEA_PGCET_CATEGORY_CODES={r:['1G','2AG','2BG','3AG','3BG','GM','NKN','SCG','STG'],h:['1H','2AH','2BH','3AH','3BH','GMH','SCH','STH']} as const;
const text=(n:number)=>z.string().min(1).max(n);
const dataRow=z.object({code:z.string().regex(/^[BbCc]\d{3}$/),name:text(250),course:text(240),ranks:z.array(z.number().int().min(1).max(999999).nullable()).min(8).max(9),page:z.number().int().min(1).max(24),ordinal:z.number().int().min(1).max(20)}).strict();
const document=z.object({id:text(30),round:z.enum(['First Round','Second Round','Final Round']),programme:z.enum(['MBA','MCA']),seatType:z.enum(['Rest Of karnataka','371(j) Kalyana karnataka']),sourceUrl:z.string().url(),sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),generatedOn:z.string().regex(/^\d{2}-\d{2}-2025 \d{2}:\d{2}:\d{2}$/),pageCount:z.number().int(),columns:z.array(text(8)),rows:z.array(dataRow).min(1).max(400),numericCells:z.number().int().min(0)}).strict();
const manifest=z.object({schemaVersion:z.literal(1),reviewedOn:z.string().date(),issuer:z.literal('Karnataka Examinations Authority'),exam:z.literal('PGCET 2025'),academicCycle:z.literal('2025-26'),portal:z.literal('https://cetonline.karnataka.gov.in/kea/pgcet2025'),documents:z.array(document).length(12)}).strict();
type BaseRow=z.infer<typeof dataRow>;
export type KeaPgcetRow=BaseRow&{id:string;ambiguous:boolean};
export type KeaPgcetDocument=Omit<z.infer<typeof document>,'rows'>&{rows:KeaPgcetRow[]};

export function readKeaPgcetSource(input:unknown){
    const d=manifest.parse(input),seen=new Set<string>();
    const documents=d.documents.map(doc=>{
        if(!Object.hasOwn(KEA_PGCET_SOURCE_PINS,doc.id)||seen.has(doc.id))throw new Error('Unknown or duplicate KEA document');
        seen.add(doc.id);
        const pin=KEA_PGCET_SOURCE_PINS[doc.id as keyof typeof KEA_PGCET_SOURCE_PINS];
        for(const key of ['round','programme','seatType','sourceUrl','sourceSha256','generatedOn','pageCount','numericCells'] as const)if(doc[key]!==pin[key])throw new Error('KEA source scope drift');
        if(doc.rows.length!==pin.rowCount||JSON.stringify(doc.columns)!==JSON.stringify(pin.columns)||createHash('sha256').update(JSON.stringify(doc.rows)).digest('hex')!==pin.rowsSha256)throw new Error('KEA table shape or printed row drift');
        const grouped=new Map<string,number>(),ordinals=new Map<string,number>();
        let numeric=0,lastPage=0;
        for(const row of doc.rows){
            const expectedPrefix=doc.programme==='MBA'?'B':'C';
            if(!row.code.toUpperCase().startsWith(expectedPrefix)||row.ranks.length!==doc.columns.length||row.page>doc.pageCount||row.page<lastPage)throw new Error('Invalid KEA row scope');
            lastPage=row.page;
            const key=row.code.toUpperCase();
            const next=(ordinals.get(key)??0)+1;
            if(row.ordinal!==next)throw new Error('Invalid KEA source row ordinal');
            ordinals.set(key,next);
            const programme=key+'|'+row.course;
            grouped.set(programme,(grouped.get(programme)??0)+1);
            numeric+=row.ranks.filter(v=>v!==null).length;
        }
        if(numeric!==doc.numericCells)throw new Error('KEA numeric cell count drift');
        return {...doc,rows:doc.rows.map(row=>({...row,id:doc.id+'|'+row.code.toUpperCase()+'|'+row.ordinal,ambiguous:(grouped.get(row.code.toUpperCase()+'|'+row.course)??0)>1}))};
    });
    return {...d,documents};
}
const source=readKeaPgcetSource(manifestData);
const docs=new Map<string,KeaPgcetDocument>(source.documents.map(d=>[d.id,d]));
export const KEA_PGCET_REVIEWED=source.reviewedOn;
export const KEA_PGCET_PORTAL=source.portal;
export const KEA_PGCET_COUNTS={
    documents:source.documents.length,pages:source.documents.reduce((sum,d)=>sum+d.pageCount,0),
    rows:source.documents.reduce((sum,d)=>sum+d.rows.length,0),numericCells:source.documents.reduce((sum,d)=>sum+d.numericCells,0),
    missingCells:source.documents.reduce((sum,d)=>sum+d.rows.length*d.columns.length-d.numericCells,0),
    collegeCodes:new Set(source.documents.flatMap(d=>d.rows.map(r=>r.code.toUpperCase()))).size,
};
type Params=Record<string,string|string[]|undefined>;
export type KeaPgcetFilters={round:typeof KEA_PGCET_ROUNDS[number];programme:typeof KEA_PGCET_PROGRAMMES[number];seat:typeof KEA_PGCET_SEATS[number];category:string;q:string;missing:boolean;sort:'source'|'rank-asc'|'rank-desc';page:number};
const query=(raw:unknown):string=>{
    if(typeof raw!=='string'||raw.length>80)return '';
    const q=raw.normalize('NFKC').trim().replace(/\s+/g,' ');
    return q.length<=80&&/^[\p{L}\p{N} .&(),'/\-]*$/u.test(q)&&!q.includes('://')?q:'';
};
export function parseKeaPgcetFilters(params:Params):KeaPgcetFilters{
    const round=KEA_PGCET_ROUNDS.find(v=>v===params.round)??'first';
    const programme=KEA_PGCET_PROGRAMMES.find(v=>v===params.programme)??'mba';
    const seat=KEA_PGCET_SEATS.find(v=>v===params.seat)??'r';
    const category=KEA_PGCET_CATEGORY_CODES[seat].find(v=>v===params.category)??'';
    const sort=category&&(params.sort==='rank-asc'||params.sort==='rank-desc')?params.sort:'source';
    const page=typeof params.page==='string'&&/^[1-9]\d{0,3}$/.test(params.page)?Number(params.page):1;
    return {round,programme,seat,category,q:query(params.q),missing:!!category&&params.missing==='1',sort,page};
}
export function keaPgcetHref(input:KeaPgcetFilters,page=1):string{
    const f=parseKeaPgcetFilters({...input,missing:input.missing?'1':undefined,page:String(page)});
    const qs=new URLSearchParams();
    if(f.round!=='first')qs.set('round',f.round);
    if(f.programme!=='mba')qs.set('programme',f.programme);
    if(f.seat!=='r')qs.set('seat',f.seat);
    if(f.category)qs.set('category',f.category);
    if(f.q)qs.set('q',f.q);
    if(f.missing)qs.set('missing','1');
    if(f.sort!=='source')qs.set('sort',f.sort);
    if(f.page>1)qs.set('page',String(f.page));
    return KEA_PGCET_HISTORY_ROUTE+(qs.size?'?'+qs.toString():'');
}
export function searchKeaPgcet(input:KeaPgcetFilters){
    const f=parseKeaPgcetFilters({...input,missing:input.missing?'1':undefined,page:String(input.page)});
    const doc=docs.get(f.round+'-'+f.seat+'-'+f.programme);
    if(!doc)throw new Error('Unreviewed KEA source combination');
    const index=doc.columns.indexOf(f.category),terms=f.q.toLowerCase().split(' ').filter(Boolean);
    const matched=doc.rows.filter(r=>terms.every(q=>(r.code+' '+r.name+' '+r.course).toLowerCase().includes(q)));
    const numericMatches=index<0?undefined:matched.filter(r=>r.ranks[index]!==null).length;
    const rows=matched.filter(r=>index<0||f.missing||r.ranks[index]!==null);
    if(index>=0&&f.sort!=='source')rows.sort((a,b)=>{
        const x=a.ranks[index],y=b.ranks[index];
        if(x===null)return y===null?0:1;
        if(y===null)return -1;
        return f.sort==='rank-asc'?x-y:y-x;
    });
    const count=Math.max(1,Math.ceil(rows.length/KEA_PGCET_PAGE_SIZE));
    const page=Math.min(f.page,count),start=(page-1)*KEA_PGCET_PAGE_SIZE;
    const {rows:_allRows,...document}=doc;
    return {document,categoryIndex:index,matched:matched.length,numericMatches,total:rows.length,page,pageCount:count,start:rows.length?start+1:0,end:Math.min(start+KEA_PGCET_PAGE_SIZE,rows.length),rows:rows.slice(start,start+KEA_PGCET_PAGE_SIZE)};
}
