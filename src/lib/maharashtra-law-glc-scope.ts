export const LAW_GLC_PATH='/maharashtra-law-glc-historical-cutoffs';
export const LAW_GLC_SOURCE3='https://llb3cap26.mahacet.org/Public/InstituteWiseCutOffList.aspx';
export const LAW_GLC_SOURCE5='https://llb5cap26.mahacet.org/Public/InstituteWiseCutOffList.aspx';
export const LAW_GLC_DIVISIONS=['2401710112','2401310112','2401310212'] as const;
export type LawGlcDivision=typeof LAW_GLC_DIVISIONS[number];
export const LAW_GLC_DIVISION_LABELS:Record<LawGlcDivision,string>={'2401710112':'LL.B. (3 Yrs.), Government, English, Co-Education','2401310112':'B.A. LL.B., Government, English, Co-Education','2401310212':'B.A. LL.B., Government Self Financed, English, Co-Education'};
export const LAW_GLC_ROUNDS=['1','2','3'] as const;
export const LAW_GLC_ROUND_LABELS={'1':'Round-I','2':'Round-II','3':'Round-III'} as const;
export type LawGlcRound=typeof LAW_GLC_ROUNDS[number];
export type LawGlcScope={division:LawGlcDivision;round:LawGlcRound};
export const LAW_GLC_COLUMNS=['Phase','Quota','Category','General','Female','PH','Defence','Orphan'] as const;
export const LAW_GLC_CELL_COLUMNS=LAW_GLC_COLUMNS.slice(3);
export function parseGlcScope(q:Record<string,string|string[]|undefined>):LawGlcScope|null{
 if(Object.keys(q).length===0)return {division:'2401710112',round:'1'};
 if(Object.keys(q).length!==2||typeof q.division!=='string'||typeof q.round!=='string'||!LAW_GLC_DIVISIONS.includes(q.division as LawGlcDivision)||!LAW_GLC_ROUNDS.includes(q.round as LawGlcRound))return null;
 return {division:q.division as LawGlcDivision,round:q.round as LawGlcRound};
}
export function glcHref(s:LawGlcScope){return LAW_GLC_PATH+'?division='+s.division+'&round='+s.round;}
export function parseGlcScore(raw:string):number|null{
 const v=raw.trim();if(raw.length>64||! /^(?:100(?:\.0{1,7})?|(?:0|[1-9]\d?)(?:\.\d{1,7})?)$/.test(v))return null;
 const [whole,decimal='']=v.split('.');return Number(whole)*10000000+Number(decimal.padEnd(7,'0'));
}
export function parseGlcRank(raw:string):number|null{
 const v=raw.trim();return raw.length<=64&&/^[1-9]\d{0,7}$/.test(v)?Number(v):null;
}
export function parseGlcCell(raw:string){
 if(raw==='--')return {status:'blank'} as const;
 const m=/^(\d{1,2}\.\d{7})\((MH|OMS) - (0|[1-9]\d*)\)$/.exec(raw);
 if(!m||parseGlcScore(m[1])===null)return {status:'invalid'} as const;
 const rank=Number(m[3]);if(!Number.isSafeInteger(rank))return {status:'invalid'} as const;
 return {status:'printed',score:m[1],rankPrefix:m[2] as 'MH'|'OMS',rank} as const;
}
export function compareGlcCell(raw:string,quota:string,metric:'rank'|'score'|'',value:string,confirmed:boolean){
 const source=parseGlcCell(raw);
 if(source.status!=='printed'||source.rank===0||!['MS','MH','OMS'].includes(quota)||!metric||!confirmed)return null;
 const entered=metric==='rank'?parseGlcRank(value):parseGlcScore(value),ref=metric==='rank'?source.rank:parseGlcScore(source.score);
 return entered===null||ref===null?null:entered===ref?'equal':entered<ref?'lower':'higher';
}
