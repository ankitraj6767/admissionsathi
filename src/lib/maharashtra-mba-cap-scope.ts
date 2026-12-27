export const MH_MBA_PATH='/maharashtra-mba-cap-historical-cutoffs';
export const MH_MBA_SOURCE='https://mbaproject26api.4pindia.com/platform_api_26/common/getFile?filename=PG_MBA_CAP2_Cutoff_All_Institutes_2026_27.pdf&flag=11&round=cap2&course_name=mba';
export const MH_MBA_PORTAL='https://mba2026.mahacet.org.in/mba_26/home';
export const MH_MBA_AUTHORITY='https://cetcell.mahacet.org/cap-_2026-27/';
export const MH_MBA_POOLS=['GOPENH','GOPENO','GOPENS'] as const;
export type MhMbaPool=typeof MH_MBA_POOLS[number];
export const MH_MBA_POOL_LABELS:Record<MhMbaPool,string>={GOPENH:'Home University seats · Home University candidates',GOPENO:'Other Than Home University seats · Other Than Home University candidates',GOPENS:'State Level seats'};
export const MH_MBA_PAGE_SIZE=24;
export const MH_MBA_COUNTS:Record<MhMbaPool,number>={GOPENH:306,GOPENO:239,GOPENS:103};
export type MhMbaScope={pool:MhMbaPool;page:number};
export type MhMbaRow={page:number;instituteCode:string;institute:string;choiceCode:string;programme:string;category:MhMbaPool;rank:number;score:string;xCenterPt:number;stageYCenterPt:number};
export function parseMhMbaScope(q:Record<string,string|string[]|undefined>):MhMbaScope|null{
 if(Object.keys(q).length===0)return {pool:'GOPENS',page:1};
 if(Object.keys(q).length!==2||typeof q.pool!=='string'||typeof q.page!=='string'||!MH_MBA_POOLS.includes(q.pool as MhMbaPool)||! /^(?:[1-9]|1[0-3])$/.test(q.page))return null;
 const pool=q.pool as MhMbaPool,page=Number(q.page);
 if(page>Math.ceil(MH_MBA_COUNTS[pool]/MH_MBA_PAGE_SIZE))return null;
 return {pool,page};
}
export function mhMbaHref(s:MhMbaScope){return MH_MBA_PATH+'?pool='+s.pool+'&page='+s.page;}
export function parseMhMbaMerit(raw:string):number|null{
 const s=raw.trim();return raw.length<=64&&/^[1-9]\d{0,7}$/.test(s)?Number(s):null;
}
/** Seven-place fixed-point string representation; no rounding or number-prefix parsing. */
export function parseMhMbaScore(raw:string):number|null{
 const s=raw.trim();
 if(raw.length>64||! /^(?:100(?:\.0{1,7})?|(?:0|[1-9]\d?)(?:\.\d{1,7})?)$/.test(s))return null;
 const [whole,decimal='']=s.split('.');
 return Number(whole)*10000000+Number(decimal.padEnd(7,'0'));
}
export function compareMhMba(row:MhMbaRow,metric:'merit'|'score'|'',value:string,confirmed:boolean){
 if(!confirmed||!metric)return 'uncompared';
 const actual=metric==='merit'?parseMhMbaMerit(value):parseMhMbaScore(value),reference=metric==='merit'?row.rank:parseMhMbaScore(row.score);
 if(actual===null||reference===null)return 'uncompared';
 return actual===reference?'equal':actual<reference?'lower':'higher';
}
