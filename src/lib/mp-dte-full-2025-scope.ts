export const MP_DTE_FULL_PATH='/mp-dte-full-2025-historical-ranks';
export const MP_DTE_FULL_PAGE_SIZE=24;
export type MpDteFullRow=readonly [page:number,serial:number,institute:string,type:string,fw:string,branch:string,nationalPlayer:string,opening:number,closing:number,eligible:string,allotted:string,domicile:string,total:number];
export type MpDteFullScope={institute:string,branch:string,page:number};
export function parseMpDteFullScope(q:Record<string,string|string[]|undefined>,institutes:readonly string[],branches:readonly string[]):MpDteFullScope|null{
 if(Object.keys(q).some(k=>!['institute','branch','page'].includes(k)))return null;
 const institute=q.institute??'',branch=q.branch??'',page=q.page??'1';
 if(typeof institute!=='string'||typeof branch!=='string'||typeof page!=='string'||(institute!==''&&!institutes.includes(institute))||(branch!==''&&!branches.includes(branch))||! /^[1-9][0-9]{0,2}$/.test(page))return null;
 const n=Number(page);return n<=117?{institute,branch,page:n}:null;
}
export function mpDteFullHref(s:MpDteFullScope){const q=new URLSearchParams();if(s.institute)q.set('institute',s.institute);if(s.branch)q.set('branch',s.branch);if(s.page!==1)q.set('page',String(s.page));return MP_DTE_FULL_PATH+(q.size?'?'+q.toString():'');}
