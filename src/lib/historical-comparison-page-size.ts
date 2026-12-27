/** Preserve normal browsing pagination. Load an entire bounded exact source
 * pool only when it can fit safely on one page; otherwise keep the page limit. */
export const MAX_EXACT_COMPARISON_ROWS=64;
export function historicalComparisonPageSize(exact:boolean,total:number,normalPageSize:number){
    return exact&&total>normalPageSize&&total<=MAX_EXACT_COMPARISON_ROWS?total:normalPageSize;
}
