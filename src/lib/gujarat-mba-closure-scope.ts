export const GUJ_MBA_PATH='/gujarat-mba-historical-closure';
export const GUJ_MBA_PAGE_SIZE=24;
export const GUJ_MBA_CATEGORIES=['OPEN','OPEN-PH','EWS','SEBC','SC','ST','DS'] as const;
export type GujMbaCategory=typeof GUJ_MBA_CATEGORIES[number];
export type GujMbaQuota='HS'|'AI';
export type GujMbaScope={quota:GujMbaQuota,category:GujMbaCategory,page:number};
export type GujMbaCell=readonly [openingRank:string,openingScore:string,closingRank:string,closingScore:string];
export type GujMbaRow=readonly [page:number,tableRow:number,instituteCode:string,instituteName:string,type:string,programme:string,quota:GujMbaQuota,identity:'identity'|'merged identity',groups:GujMbaCell[]];
export const GUJ_MBA_QUOTA_COUNTS:Record<GujMbaQuota,number>={HS:83,AI:4};
export function parseGujMbaScope(q:Record<string,string|string[]|undefined>):GujMbaScope|null{
 if(Object.keys(q).length===0)return {quota:'HS',category:'OPEN',page:1};
 if(Object.keys(q).length!==3||typeof q.quota!=='string'||typeof q.category!=='string'||typeof q.page!=='string'||!['HS','AI'].includes(q.quota)||!GUJ_MBA_CATEGORIES.includes(q.category as GujMbaCategory)||! /^[1-4]$/.test(q.page))return null;
 const quota=q.quota as GujMbaQuota,category=q.category as GujMbaCategory,page=Number(q.page);
 return page<=Math.ceil(GUJ_MBA_QUOTA_COUNTS[quota]/GUJ_MBA_PAGE_SIZE)?{quota,category,page}:null;
}
export function gujMbaHref(s:GujMbaScope){return GUJ_MBA_PATH+'?quota='+s.quota+'&category='+s.category+'&page='+s.page;}
export function parseGujMbaDecimal(raw:string):bigint|null{
 const m=/^(0|[1-9][0-9]{0,8})(?:\.([0-9]{1,7}))?$/.exec(raw);
 return m?BigInt(m[1])*BigInt(10000000)+BigInt((m[2]??'').padEnd(7,'0')):null;
}
export function gujMbaRange(cell:GujMbaCell|undefined,metric:'rank'|'score'):readonly[bigint,bigint]|null{
 if(!cell||cell.some(v=>parseGujMbaDecimal(v)===null))return null;
 const start=parseGujMbaDecimal(cell[metric==='rank'?0:3])!,end=parseGujMbaDecimal(cell[metric==='rank'?2:1])!;
 return start<=end?[start,end]:null;
}
export function compareGujMbaCell(cell:GujMbaCell|undefined,metric:'rank'|'score'|'',raw:string,confirmed:boolean):'below'|'within'|'above'|null{
 if(!confirmed||!metric)return null;
 const range=gujMbaRange(cell,metric),n=parseGujMbaDecimal(raw);
 if(!range||n===null||(metric==='rank'&&n===BigInt(0)))return null;
 return n<range[0]?'below':n>range[1]?'above':'within';
}
