export const COMEDK_GM_DRIFT_PATH='/comedk-gm-historical-drift';
export const DRIFT_PAGE_SIZE=24;
export const DRIFT_STATUSES=['exact','label-conflict','prior-blank','prior-code-absent'] as const;
export type DriftStatus=typeof DRIFT_STATUSES[number];
export const DRIFT_COUNTS:Record<DriftStatus,number>={exact:199,'label-conflict':86,'prior-blank':67,'prior-code-absent':16};
export const DRIFT_LABELS:Record<DriftStatus,string>={exact:'Exact literal matches','label-conflict':'Literal label conflict','prior-blank':'Prior blank, exact labels','prior-code-absent':'Prior code absent'};
export type DriftScope={status:DriftStatus;page:number};
export function parseDriftScope(q:Record<string,string|string[]|undefined>):DriftScope|null{
 if(Object.keys(q).length===0)return {status:'exact',page:1};
 if(Object.keys(q).length!==2||typeof q.status!=='string'||typeof q.page!=='string'||!DRIFT_STATUSES.includes(q.status as DriftStatus)||! /^[1-9]$/.test(q.page))return null;
 const status=q.status as DriftStatus,page=Number(q.page);
 return page<=Math.ceil(DRIFT_COUNTS[status]/DRIFT_PAGE_SIZE)?{status,page}:null;
}
export function driftHref(s:DriftScope){return COMEDK_GM_DRIFT_PATH+'?status='+s.status+'&page='+s.page;}
