/** Small browser-only DTO for official precomputed historical evidence.
 * No official source manifest, score input, network, storage or candidate rows. */
export const JEE_CATEGORY_RANK_LISTS=['GEN-EWS','OBC-NCL','SC','ST','CRL-PwD'] as const;
export type CategoryRankList=typeof JEE_CATEGORY_RANK_LISTS[number];
export type RangeRow=readonly [minScore:number,maxScore:number,lower:number,upper:number];
export type CalibratedRow=readonly [minScore:number,maxScore:number,lower:number,upper:number,tested:number,covered:number];
export type BrowserCategoryEvidence={
 rankList:CategoryRankList;
 calibrated:readonly CalibratedRow[];
 editions:readonly {year:number;minimumEachSubject:number;minimumAggregate:number;anchorCount:number;sourceUrl:string;sourceStartPage:number;sourceEndPage:number;qualifyingSourceUrl:string;ranges:readonly RangeRow[]}[];
};
export function parseCategoryMarks(raw:string):number|null{
 if(raw.length>64)return null;
 const value=raw.trim(),score=/^\d{1,3}$/.test(value)?Number(value):NaN;
 return Number.isInteger(score)&&score<=360?score:null;
}
export function findScoreRow<T extends readonly [number,number,...number[]]>(rows:readonly T[],score:number):T|undefined{
 return Number.isInteger(score)&&score>=0&&score<=360?rows.find(row=>row[0]<=score&&row[1]>=score):undefined;
}
