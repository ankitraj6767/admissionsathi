export const XAT_XLRI_PATH='/xat-xlri-historical-thresholds';
export const XAT_XLRI_YEARS=['2024','2025'] as const;
export type XatYear=typeof XAT_XLRI_YEARS[number];
export type XatProgramme='BM'|'HRM';
export type XatScope={year:XatYear,programme:XatProgramme};
export type XatThresholdRow=readonly [stream:string,gender:string,total:string,qa:string,valr:string,dm:string];
export const XAT_METRICS=['TOTAL','QA','VALR','DM'] as const;
export function parseXatScope(q:Record<string,string|string[]|undefined>):XatScope|null{
 if(Object.keys(q).length===0)return {year:'2025',programme:'BM'};
 if(Object.keys(q).length!==2||typeof q.year!=='string'||typeof q.programme!=='string'||!XAT_XLRI_YEARS.includes(q.year as XatYear)||!['BM','HRM'].includes(q.programme))return null;
 return {year:q.year as XatYear,programme:q.programme as XatProgramme};
}
export function xatXlriHref(s:XatScope){return XAT_XLRI_PATH+'?year='+s.year+'&programme='+s.programme;}
export function parseXatPercentile(raw:string):number|null{
 const m=/^(0|[1-9][0-9]{0,2})(?:\.([0-9]{1,6}))?$/.exec(raw);
 if(!m)return null;
 const n=Number(m[1])*1000000+Number((m[2]??'').padEnd(6,'0'));
 return n<=100000000?n:null;
}
export function compareXatPercentiles(row:XatThresholdRow|undefined,raw:string[],confirmed:boolean):boolean[]|null{
 if(!row||!confirmed||raw.length!==4)return null;
 const values=raw.map(parseXatPercentile);
 const minima=row.slice(2).map(v=>/^>=(?:[1-9][0-9]?|100)$/.test(v)?Number(v.slice(2))*1000000:null);
 if(values.some(v=>v===null)||minima.some(v=>v===null))return null;
 return values.map((v,i)=>v!==null&&minima[i]!==null&&v>=minima[i]);
}
