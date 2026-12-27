export const MP_MBA_PATH='/mp-mba-2025-historical-ranks';
export const MP_MBA_PAGE_SIZE=24;
export const MP_MBA_RECORDS=198;
export const MP_MBA_PAGES=Math.ceil(MP_MBA_RECORDS/MP_MBA_PAGE_SIZE);
export type MpMbaRow=readonly [page:number,serial:number,institute:string,type:string,fw:string,branch:string,opening:number,closing:number,eligible:string,allotted:string,domicile:string,total:number];
export function parseMpMbaPage(params:Record<string,string|string[]|undefined>):number|null{
 if(Object.keys(params).some(k=>k!=='page'))return null;
 if(params.page===undefined)return 1;
 if(typeof params.page!=='string'||! /^[1-9][0-9]?$/.test(params.page))return null;
 const n=Number(params.page);return n<=MP_MBA_PAGES?n:null;
}
export function mpMbaHref(page:number){return page===1?MP_MBA_PATH:MP_MBA_PATH+'?page='+page;}
export function parseMpMbaRank(raw:string):number|null{
 if(!/^[1-9][0-9]{0,7}$/.test(raw))return null;
 return Number(raw);
}
export function compareMpMbaRank(row:MpMbaRow|undefined,raw:string,confirmed:boolean):'below'|'within'|'above'|null{
 const n=parseMpMbaRank(raw);
 if(!confirmed||!row||n===null)return null;
 return n<row[6]?'below':n>row[7]?'above':'within';
}
