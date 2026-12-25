import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { comparableNirfSource } from '@/lib/comparison-rank-evidence';
import { validPublicEvidenceUrl } from '@/lib/public-evidence-url';

export type RankingScopeRow = {
    _id:unknown; publisher:string; categoryName:string; year:number;
    rank:unknown; count:number; collegeName:unknown; sourceUrl?:unknown; sourceRetrievedAt?:unknown;
};
export type PublicRankingRow = {
    _id:string; publisher:string; categoryName:string; year:number; rank:number|null;
    state:'recorded'|'multiple'|'invalid';
    sourceKind:'official-table'|'recorded-source'|'none';
    sourceUrl?:string; checkedOn?:string;
};
function checkedDay(value:unknown,now:Date):string|undefined{
    const date=value instanceof Date?value:typeof value==='string'&&/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)?new Date(value):undefined;
    if(!date||!Number.isFinite(date.getTime()))return undefined;
    const day=date.toISOString().slice(0,10);
    if(typeof value==='string'&&value.slice(0,10)!==day)return undefined;
    const today=new Date(now.getTime()+330*60_000).toISOString().slice(0,10);
    return day>='2000-01-01'&&day<=today?day:undefined;
}
/** No rank or arbitrary representative source can be selected from competing
 * active records in the same institution/publisher/edition/category scope. */
export function publicRankingRow(row:RankingScopeRow,collegeName:string,now=new Date()):PublicRankingRow{
    const base={_id:String(row._id),publisher:row.publisher,categoryName:row.categoryName,year:row.year};
    if(row.count!==1)return {...base,rank:null,state:'multiple',sourceKind:'none'};
    if(typeof row.rank!=='number'||!Number.isSafeInteger(row.rank)||row.rank<1)return {...base,rank:null,state:'invalid',sourceKind:'none'};
    const recorded={...base,rank:row.rank,state:'recorded' as const};
    // A mismatching denormalised institution label may be historic or erroneous.
    // Keep its rank explicitly recorded, but do not claim issuer attribution.
    if(row.collegeName!==collegeName||!validPublicEvidenceUrl(row.sourceUrl))return {...recorded,sourceKind:'none'};
    const url=safeCatalogueEvidenceUrl(row.sourceUrl);
    if(!url)return {...recorded,sourceKind:'none'};
    const isNirf=row.publisher.trim().toLowerCase()==='nirf';
    const source=isNirf?comparableNirfSource(url,row.year,row.categoryName):url;
    if(!source)return {...recorded,sourceKind:'none'};
    const checkedOn=checkedDay(row.sourceRetrievedAt,now);
    return {...recorded,sourceKind:isNirf?'official-table':'recorded-source',sourceUrl:source,...(checkedOn?{checkedOn}:{})};
}
