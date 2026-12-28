import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/du-cuet-2026-spot.json';
const digest='128c2c7f3b9f8f3cd72aeb3da403de9ae255910cb78dcd2253bcf4d1f6a98c85';
type Row={serial:number;sourcePage:number;college:string;programme:string;scores:(string|null)[]};
type Filters={college:string;programme:string;category:string;page:number;invalid:boolean};
export const DU_SPOT_SOURCE={url:raw.source,sha256:raw.sourceSha256,pages:raw.pages,round:raw.round};
export const DU_SPOT_OPTIONS={colleges:raw.colleges,programmes:raw.programmes,categories:raw.categories};
export const DU_SPOT_COUNTS={rows:1029,colleges:66,programmes:174,numeric:2087,blanks:9232,cells:14406};
function load():Row[]{
    if(createHash('sha256').update(JSON.stringify(raw)+'\n').digest('hex')!==digest||raw.rows.length!==1029||raw.categories.length!==11||raw.colleges.length!==66||raw.programmes.length!==174)throw new Error('DU spot source changed');
    const ids=new Set<string>();
    return raw.rows.map((row,i)=>{
        const [serial,sourcePage,c,p,...scores]=row;
        if(serial!==i+1||typeof sourcePage!=='number'||!Number.isInteger(sourcePage)||sourcePage<1||sourcePage>35||typeof c!=='number'||!Number.isInteger(c)||!raw.colleges[c]||typeof p!=='number'||!Number.isInteger(p)||!raw.programmes[p]||scores.length!==11||!scores.every(v=>v===null||typeof v==='string'&&/^\d+(?:\.\d{1,4})?$/.test(v)&&Number(v)>0)||scores.every(v=>v===null))throw new Error('Invalid DU spot source row');
        const id=JSON.stringify([c,p]);if(ids.has(id))throw new Error('Duplicate DU spot scope');ids.add(id);
        return {serial,sourcePage,college:raw.colleges[c],programme:raw.programmes[p],scores:scores as (string|null)[]};
    });
}
const rows=load();
export function parseDuSpotFilters(input:Record<string,string|string[]|undefined>):Filters{
    let invalid=false;
    const exact=(key:string,options:string[])=>{
        const v=input[key];
        if(v===undefined||v==='')return '';
        if(typeof v!=='string'||!options.includes(v)){invalid=true;return '';}
        return v;
    };
    const college=exact('college',raw.colleges),programme=exact('programme',raw.programmes),category=exact('category',raw.categories);
    let page=1;
    if(input.page!==undefined){
        if(typeof input.page!=='string'||!/^\d{1,4}$/.test(input.page)||Number(input.page)<1)invalid=true;else page=Number(input.page);
    }
    return {college,programme,category,page,invalid};
}
export function queryDuSpotScores(filters:Filters){
    if(filters.invalid)return null;
    const categoryIndex=raw.categories.indexOf(filters.category);
    const found=rows.filter(r=>(!filters.college||r.college===filters.college)&&(!filters.programme||r.programme===filters.programme)&&(!filters.category||r.scores[categoryIndex]!==null));
    const pageCount=Math.max(1,Math.ceil(found.length/24)),page=Math.min(filters.page,pageCount);
    return {total:found.length,pageCount,page,rows:found.slice((page-1)*24,page*24)};
}
export function duSpotHref(filters:Filters,page:number){
    const params=new URLSearchParams();
    for(const k of ['college','programme','category'] as const)if(filters[k])params.set(k,filters[k]);
    if(page>1)params.set('page',String(page));
    const q=params.toString();return '/du-cuet-spot-historical-scores'+(q?'?'+q:'');
}
