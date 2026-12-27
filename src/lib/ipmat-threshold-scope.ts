export const IPMAT_HISTORY_PATH='/ipmat-historical-thresholds';
export const IPMAT_SOURCES=['indore26','rohtak23','rohtak24','rohtak25','rohtak26'] as const;
export type IpmatSource=typeof IPMAT_SOURCES[number];
export const IPMAT_LABELS:Record<IpmatSource,string>={indore26:'IIM Indore · IPM 2026–31',rohtak23:'IIM Rohtak · IPM 2023',rohtak24:'IIM Rohtak · IPM 2024',rohtak25:'IIM Rohtak · IPM 2025',rohtak26:'IIM Rohtak · IPM 2026'};
export type IpmatThreshold={category:string,minimum:number[]};
export function parseIpmatScope(q:Record<string,string|string[]|undefined>):IpmatSource|null{
 if(Object.keys(q).length===0)return 'indore26';
 return Object.keys(q).length===1&&typeof q.source==='string'&&IPMAT_SOURCES.includes(q.source as IpmatSource)?q.source as IpmatSource:null;
}
export function ipmatHref(source:IpmatSource){return IPMAT_HISTORY_PATH+'?source='+source;}
export function parseIpmatMark(raw:string,cap:number):number|null{
 if(!/^(0|[1-9][0-9]{0,2})$/.test(raw))return null;
 const n=Number(raw);return n<=cap?n:null;
}
export function compareIpmatMarks(source:'indore26'|'rohtak26',threshold:IpmatThreshold|undefined,raw:string[],confirmed:boolean):boolean[]|null{
 if(!confirmed||!threshold||threshold.minimum.length!==(source==='indore26'?3:1)||raw.length!==threshold.minimum.length)return null;
 const scores=raw.map(v=>parseIpmatMark(v,source==='rohtak26'?472:999));
 if(scores.some(v=>v===null))return null;
 return scores.map((v,i)=>v!==null&&v>=threshold.minimum[i]);
}
