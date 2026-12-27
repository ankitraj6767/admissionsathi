import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/ugc-ncahp-degree-nomenclature-2026-amendment5.json';
export const UGC_NCAHP_ROUTE='/official-allied-health-degree-nomenclature';
export const UGC_NCAHP_SOURCE='https://www.ugc.gov.in/pdfnews/3b94684bb3344fd5aa26ee2035ad23c3.pdf';
const pinned='bb59a3dfb6493efbe01ab2f7000b8e783876f924986a1097c6f5cb1249df6c97';
type Manifest=typeof raw;
/** Fixed public Gazette snapshot. No institution offerings or canonical catalogue entries may be inferred. */
export function validateUgcNcahpNomenclature(input:unknown):Manifest {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==pinned)throw new Error('Reviewed UGC/NCAHP nomenclature snapshot differs');
    return structuredClone(raw);
}
const reviewed=validateUgcNcahpNomenclature(raw);
export const ugcNcahpSummary={source:reviewed.source,countsByLevel:reviewed.countsByLevel,countsBySection:reviewed.countsBySection,total:reviewed.records.length,specializationRule:reviewed.specializationRule,revisionNotes:reviewed.revisionNotes};
export const ugcNcahpLevels={bachelor:'BACHELOR’S',master:'MASTER’S'} as const;
export const ugcNcahpSections={specified:'Specified Degrees',new:'NEW SPECIFIED DEGREES'} as const;
type Query=Record<string,string|string[]|undefined>;
export type UgcNcahpFilters={q:string;level:''|keyof typeof ugcNcahpLevels;section:''|keyof typeof ugcNcahpSections;page:number;invalid:boolean};
const norm=(s:string)=>s.trim().replace(/\./g,'').replace(/\s+/g,' ').toLowerCase();
export function parseUgcNcahpFilters(query:Query):UgcNcahpFilters {
    const {q='',level='',section='',page='1'}=query;
    const validLevel=level===''||level==='bachelor'||level==='master';
    const validSection=section===''||section==='specified'||section==='new';
    const validPage=typeof page==='string'&&/^[1-9]\d{0,4}$/.test(page);
    const validQ=typeof q==='string'&&q.length<=160;
    return {q:validQ?q.trim():'',level:validLevel?level:'',section:validSection?section:'',page:validPage?Number(page):1,invalid:!(validLevel&&validSection&&validPage&&validQ)};
}
export function searchUgcNcahpNomenclature(filters:UgcNcahpFilters){
    const words=norm(filters.q).split(' ').filter(Boolean);
    const rows=filters.invalid?[]:reviewed.records.filter(row=>(!filters.level||row.level===ugcNcahpLevels[filters.level])&&(!filters.section||row.section===ugcNcahpSections[filters.section])&&words.every(word=>norm(`${row.abbreviated} ${row.expanded}`).includes(word)));
    const size=12,pageCount=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(pageCount,Math.max(1,filters.page));
    const start=(page-1)*size;
    return {rows:rows.slice(start,start+size),total:rows.length,page,pageCount,first:rows.length?start+1:0,last:Math.min(start+size,rows.length)};
}
export function ugcNcahpPageHref(filters:UgcNcahpFilters,page:number){
    const params=new URLSearchParams();
    if(filters.q)params.set('q',filters.q);
    if(filters.level)params.set('level',filters.level);
    if(filters.section)params.set('section',filters.section);
    if(page>1)params.set('page',String(page));
    return params.size?UGC_NCAHP_ROUTE+'?'+params.toString():UGC_NCAHP_ROUTE;
}
