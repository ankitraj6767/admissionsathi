import 'server-only';
import manifest from '../../data/verified/jac-chandigarh-2026-orcr.json';

export const JAC_CHD_PATH='/jac-chandigarh-historical-ranks';
export const jacChdSource={source:manifest.source,index:manifest.sourceIndex,rounds:manifest.rounds,institutes:manifest.institutes,programs:manifest.programs,quotas:manifest.quotas,categories:manifest.categories};
const allowed={round:manifest.rounds,institute:manifest.institutes,program:manifest.programs,quota:manifest.quotas,category:manifest.categories};
const keys=['round','institute','program','quota','category'] as const;
const PAGE_SIZE=24;
export function queryJacChdRanks(params:Record<string,string|string[]|undefined>){
    if(Object.keys(params).some(k=>k!=='page'&&!keys.some(v=>v===k)))return null;
    const selected=keys.map(k=>params[k]??(k==='round'?'Round 1':''));
    if(selected.some((v,i)=>typeof v!=='string'||(!v&&i===0)||(v!==''&&!allowed[keys[i]].includes(String(v)))))return null;
    const indexes=selected.map((v,i)=>v===''?-1:allowed[keys[i]].indexOf(String(v)));
    const requested=params.page??'1';
    if(typeof requested!=='string'||!/^([1-9]\d{0,2})$/.test(requested))return null;
    const matched=manifest.records.filter(r=>indexes.every((idx,i)=>idx===-1||r[i+1]===idx));
    const pages=Math.max(1,Math.ceil(matched.length/PAGE_SIZE));
    const page=Number(requested);
    if(page>pages)return null;
    return {selected:selected.map(String),page,pages,total:matched.length,rows:matched.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(r=>({serial:r[0],round:manifest.rounds[Number(r[1])],institute:manifest.institutes[Number(r[2])],program:manifest.programs[Number(r[3])],quota:manifest.quotas[Number(r[4])],category:manifest.categories[Number(r[5])],opening:String(r[6]),closing:String(r[7])}))};
}
export function jacChdHref(selected:string[],page:number){
    const params=new URLSearchParams();
    keys.forEach((k,i)=>{if(selected[i])params.set(k,selected[i]);});
    if(page!==1)params.set('page',String(page));
    return JAC_CHD_PATH+'?'+params.toString()+'#results';
}
