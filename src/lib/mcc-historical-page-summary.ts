export type MccHistoricalPageInfo={total:number;page:number;pageCount:number;search:string;institution?:string};
export type MccHistoricalRankStatus='at-or-better'|'beyond'|'invalid';

/** Both published MCC guides deliver 24 groups per page. Inconsistent or
 * incomplete metadata is not silently treated as a complete shortlist. */
const PAGE_SIZE=24;
export function mccHistoricalPageSummary(statuses:readonly MccHistoricalRankStatus[], info:MccHistoricalPageInfo) {
    const {total,page,pageCount}=info;
    if (![total,page,pageCount].every(Number.isSafeInteger)||total<1||pageCount!==Math.ceil(total/PAGE_SIZE)||
        page<1||page>pageCount||statuses.length!==Math.min(PAGE_SIZE,total-(page-1)*PAGE_SIZE)) return null;
    const atOrBetter=statuses.filter(status=>status==='at-or-better').length;
    const beyond=statuses.filter(status=>status==='beyond').length;
    return {displayed:statuses.length,atOrBetter,beyond,notComparable:statuses.length-atOrBetter-beyond,
        complete:pageCount===1&&page===1&&statuses.length===total};
}
