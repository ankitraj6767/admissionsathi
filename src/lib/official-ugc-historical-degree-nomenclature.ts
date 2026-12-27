import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/ugc-nontechnical-degree-nomenclature-2014-2022-review.json';
export const UGC_HISTORY_ROUTE='/official-historical-degree-nomenclature';
const pinned='756b427794b371c25eb7c8003b0461b7fb73f4a02ed28a28f7eae49a9c9e85bf';
type Manifest=typeof raw;
export function validateUgcHistoricalDegreeNomenclature(input:unknown):Manifest {
    const serialized=JSON.stringify(input);
    if(!serialized||createHash('sha256').update(serialized).digest('hex')!==pinned)throw new Error('Reviewed historical UGC nomenclature snapshot differs');
    return structuredClone(raw);
}
const reviewed=validateUgcHistoricalDegreeNomenclature(raw);
export const ugcHistorySummary={counts:reviewed.counts,sources:reviewed.sources,reviewedOn:reviewed.reviewedOn,laterStandardsContext:reviewed.laterStandardsContext};
export const ugcHistoryLevels={bachelor:'BACHELOR’S',master:'MASTER’S',postPhd:'Post PhD'} as const;
export const ugcHistoryDisciplines=Object.keys(reviewed.counts.byDiscipline);
type Query=Record<string,string|string[]|undefined>;
export type UgcHistoryFilters={q:string;level:''|keyof typeof ugcHistoryLevels;discipline:string;page:number;invalid:boolean};
const norm=(s:string)=>s.trim().replace(/\./g,'').replace(/\s+/g,' ').toLowerCase();
export function parseUgcHistoryFilters(query:Query):UgcHistoryFilters{
    const {q='',level='',discipline='',page='1'}=query;
    const validQ=typeof q==='string'&&q.length<=160;
    const validLevel=level===''||level==='bachelor'||level==='master'||level==='postPhd';
    const validDiscipline=typeof discipline==='string'&&(discipline===''||ugcHistoryDisciplines.includes(discipline));
    const validPage=typeof page==='string'&&/^[1-9]\d{0,4}$/.test(page);
    return {q:validQ?q.trim():'',level:validLevel?level:'',discipline:validDiscipline?discipline:'',page:validPage?Number(page):1,invalid:!(validQ&&validLevel&&validDiscipline&&validPage)};
}
export function searchUgcHistory(filters:UgcHistoryFilters){
    const words=norm(filters.q).split(' ').filter(Boolean);
    const rows=filters.invalid?[]:reviewed.records.filter(r=>(!filters.discipline||r.printedDiscipline===filters.discipline)&&r.editionHistory.some(e=>(!filters.level||e.level===ugcHistoryLevels[filters.level])&&words.every(w=>norm(`${e.abbreviated} ${e.expanded}`).includes(w))));
    const size=12,pageCount=Math.max(1,Math.ceil(rows.length/size)),page=Math.min(pageCount,Math.max(1,filters.page)),start=(page-1)*size;
    return {rows:rows.slice(start,start+size),total:rows.length,page,pageCount,first:rows.length?start+1:0,last:Math.min(start+size,rows.length)};
}
export function ugcHistoryPageHref(filters:UgcHistoryFilters,page:number){
    const p=new URLSearchParams();if(filters.q)p.set('q',filters.q);if(filters.level)p.set('level',filters.level);if(filters.discipline)p.set('discipline',filters.discipline);if(page>1)p.set('page',String(page));return p.size?UGC_HISTORY_ROUTE+'?'+p.toString():UGC_HISTORY_ROUTE;
}
export function ugcHistorySourceHref(sourceId:string,pdfPage:number){
    const source=reviewed.sources.find(s=>s.id===sourceId);
    return source&&Number.isInteger(pdfPage)&&pdfPage>=1&&pdfPage<=source.pdfPageCount?source.url+'#page='+pdfPage:null;
}
