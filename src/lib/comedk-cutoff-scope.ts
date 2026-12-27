export const COMEDK_PATH='/comedk-historical-cutoffs';
export const COMEDK_PORTAL='https://www.comedk.org/counselling-document-2026';
export const COMEDK_R1='https://comedk.org/uploads/Engineering_Round-1_Cutoff_Ranks.%20Notified_on_27.07.2026.pdf';
export const COMEDK_R4='https://www.comedk.org/uploads/Engineering-Cut-Off-Ranks-after-Round-4-Allotment-Notified-on%20-01.09.2026.pdf';
export const COMEDK_MODES=['gm-movement','gm-r1','gm-r4','kkr-r1'] as const;
export type ComedkMode=typeof COMEDK_MODES[number];
export const COMEDK_MODE_LABELS:Record<ComedkMode,string>={'gm-movement':'GM · exact R1/R4 comparison','gm-r1':'GM · Round 1 source','gm-r4':'GM · Round 4 source','kkr-r1':'KKR · Round 1 only'};
export type ComedkScope={mode:ComedkMode;branch:string;page:number};
export type ComedkCell={rank:number;page:number;row:number;column:number};
export type ComedkViewRow={collegeCode:string;college:string;branchCode:string;branch:string;category:'GM'|'KKR';r1:ComedkCell|null;r4:ComedkCell|null};
export const COMEDK_PAGE_SIZE=24;
export function parseComedkScope(q:Record<string,string|string[]|undefined>,branchCodes:readonly string[]):ComedkScope|null{
 if(Object.keys(q).length===0)return {mode:'gm-movement',branch:'CS',page:1};
 if(Object.keys(q).length!==3||typeof q.mode!=='string'||typeof q.branch!=='string'||typeof q.page!=='string'||!COMEDK_MODES.includes(q.mode as ComedkMode)||!branchCodes.includes(q.branch)||! /^[1-7]$/.test(q.page))return null;
 return {mode:q.mode as ComedkMode,branch:q.branch,page:Number(q.page)};
}
export function comedkHref(s:ComedkScope){return COMEDK_PATH+'?mode='+s.mode+'&branch='+s.branch+'&page='+s.page;}
export function parseComedkRank(raw:string):number|null{
 const s=raw.trim();return raw.length<=64&&/^[1-9]\d{0,7}$/.test(s)?Number(s):null;
}
export function compareComedkRank(cell:ComedkCell|null,rank:number|null,confirmed:boolean){
 if(cell===null||rank===null||!Number.isSafeInteger(rank)||rank<1||!confirmed)return 'uncompared';
 return rank<cell.rank?'lower':rank>cell.rank?'higher':'equal';
}
