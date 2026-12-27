export const KERALA_LLB_PATH='/kerala-llb-historical-ranks';
export const KERALA_LLB_PAGE_SIZE=24;
export const KERALA_LLB_SOURCES=['3-1','3-2','5-1','5-2'] as const;
export type KeralaLlbSource=typeof KERALA_LLB_SOURCES[number];
export const KERALA_LLB_LABELS:Record<KeralaLlbSource,string>={'3-1':'Three-year LL.B. · First Phase','3-2':'Three-year LL.B. · Second Phase','5-1':'Integrated five-year LL.B. · First Phase (Provisional)','5-2':'Integrated five-year LL.B. · Second Phase'};
export const KERALA_LLB_COUNTS:Record<KeralaLlbSource,number>={'3-1':24,'3-2':24,'5-1':62,'5-2':62};
export const KERALA_LLB_CATEGORIES=['SM','EZ','MU','BH','LA','DV','VK','BX','KN','KU','SC','ST','EW'] as const;
export type KeralaLlbScope={source:KeralaLlbSource,page:number};
export function parseKeralaLlbScope(q:Record<string,string|string[]|undefined>):KeralaLlbScope|null{
 if(Object.keys(q).length===0)return {source:'3-2',page:1};
 if(Object.keys(q).length!==2||typeof q.source!=='string'||typeof q.page!=='string'||!KERALA_LLB_SOURCES.includes(q.source as KeralaLlbSource)||! /^[1-3]$/.test(q.page))return null;
 const source=q.source as KeralaLlbSource,page=Number(q.page);
 return page<=Math.ceil(KERALA_LLB_COUNTS[source]/KERALA_LLB_PAGE_SIZE)?{source,page}:null;
}
export function keralaLlbHref(s:KeralaLlbScope){return KERALA_LLB_PATH+'?source='+s.source+'&page='+s.page;}
