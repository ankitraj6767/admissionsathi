import 'server-only';
import {historicalComparisonPageSize} from './historical-comparison-page-size';
import data from '../../data/verified/clat-2026-pg-round1-cutoffs.json';

export const CLAT_ROUND_SOURCE=data.sourceIndex;
export const CLAT_ROUND_REVIEWED=data.reviewedOn;
const types=['vertical','horizontal'] as const;
type ReservationType=typeof types[number];
export type ClatRankRow={entryId:number;programme:string;reservation:string;type:ReservationType;seats:number;air:string|null;categoryRank:string|null;sourceUrl:string;sourcePage:number};
const allRows:ClatRankRow[]=data.entries.flatMap(entry=>entry.cutoffs.map(cutoff=>({
    entryId:entry.id,programme:entry.label,reservation:cutoff.reservation,type:cutoff.type as ReservationType,
    seats:cutoff.seats,air:cutoff.air,categoryRank:cutoff.categoryRank,sourceUrl:entry.sourceUrl,sourcePage:cutoff.sourcePage,
})));
export const CLAT_PROGRAMMES=data.entries.map(entry=>({id:entry.id,label:entry.label}));
const reservationKey=(type:ReservationType,label:string)=>type+'|'+label;
export const CLAT_RESERVATIONS=[...new Map(allRows.map(row=>[reservationKey(row.type,row.reservation),
    {key:reservationKey(row.type,row.reservation),type:row.type,label:row.reservation}])).values()]
    .sort((a,b)=>a.type.localeCompare(b.type)||a.label.localeCompare(b.label,'en-IN'));
export const CLAT_COUNTS={
    programmes:CLAT_PROGRAMMES.length,
    reservationRows:allRows.length,
    airValues:allRows.filter(row=>row.air!==null&&/^\d+$/.test(row.air)).length,
    categoryRankValues:allRows.filter(row=>row.categoryRank!==null&&/^\d+$/.test(row.categoryRank)).length,
    deemedFulfilled:allRows.filter(row=>row.air==='**').length,
    unlisted:allRows.filter(row=>row.air===null).length,
};
type Query=Record<string,string|string[]|undefined>;
type Filters={entryId:number|null;reservation:string;type:ReservationType|'';page:number;invalid:boolean};
const one=(value:Query[string],maxLength=220)=>typeof value==='string'&&value.length<=maxLength?value:'';
export const CLAT_PAGE_SIZE=24;
export function parseClatFilters(query:Query):Filters{
    // Some literal issuer reservation keys exceed 220 characters (up to 245 in the current table).
    // The larger bound applies only to that field; exact allowlist validation still follows.
    const entry=one(query.programme),reservation=one(query.reservation,512),type=one(query.type),page=one(query.page);
    const selection=CLAT_PROGRAMMES.find(x=>String(x.id)===entry);
    return {
        entryId:selection?.id??null,
        reservation:CLAT_RESERVATIONS.some(x=>x.key===reservation)?reservation:'',
        type:types.find(t=>t===type)??'',
        page:/^[1-9]\d{0,2}$/.test(page)?Number(page):1,
        invalid:(query.programme!==undefined&&query.programme!==''&&!selection)||
            (query.reservation!==undefined&&query.reservation!==''&&!CLAT_RESERVATIONS.some(x=>x.key===reservation))||
            (query.type!==undefined&&query.type!==''&&!types.some(x=>x===type))||
            (query.page!==undefined&&!/^[1-9]\d{0,2}$/.test(page)),
    };
}
export function queryClatRows(filters:Filters){
    if(filters.invalid)throw new Error('Invalid or repeated CLAT filter');
    const filtered=allRows.filter(row=>(filters.entryId===null||row.entryId===filters.entryId)&&
        (!filters.reservation||reservationKey(row.type,row.reservation)===filters.reservation)&&
        (!filters.type||row.type===filters.type));
    const pageSize=historicalComparisonPageSize(Boolean(filters.reservation),filtered.length,CLAT_PAGE_SIZE);
    const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize));
    const page=Math.min(Math.max(1,filters.page),pageCount);
    return {rows:filtered.slice((page-1)*pageSize,page*pageSize),total:filtered.length,page,pageCount,
        numeric:filtered.filter(x=>x.air!==null&&/^\d+$/.test(x.air)).length};
}
export function clatHref(filters:Filters,page:number){
    const q=new URLSearchParams();
    if(filters.entryId!==null)q.set('programme',String(filters.entryId));
    if(filters.reservation)q.set('reservation',filters.reservation);
    if(filters.type)q.set('type',filters.type);
    if(page>1)q.set('page',String(page));
    return '/clat-pg-historical-ranks'+(q.size?'?'+q.toString():'');
}
