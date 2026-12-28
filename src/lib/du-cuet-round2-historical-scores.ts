import 'server-only';
import {createHash} from 'node:crypto';
import part1 from '../../data/verified/du-cuet-2026-round2-part1.json';
import part2 from '../../data/verified/du-cuet-2026-round2-part2.json';
const raw={...part1,rows:[...part1.rows,...part2]};
const digest='811162fc82be9b2f127dd7e53f646617b92f4fa85e1810eb38724fa6b9b42451';
type Row={serial:number;sourcePage:number;continuationPage?:number;college:string;programme:string;scores:(string|null)[]};
type Filters={college:string;programme:string;category:string;page:number;invalid:boolean};
export const DU_ROUND2_SOURCE={url:raw.source,sha256:raw.sourceSha256,pages:raw.pages,round:raw.round};
export const DU_ROUND2_OPTIONS={colleges:raw.colleges,programmes:raw.programmes,categories:raw.categories};
export const DU_ROUND2_COUNTS={rows:1393,colleges:67,programmes:221,numeric:6953,blanks:8370,cells:19502,physicalCells:19516,continuations:1};
function load():Row[]{
    if(createHash('sha256').update(JSON.stringify(raw)+'\n').digest('hex')!==digest||raw.rows.length!==1393||raw.categories.length!==11||raw.colleges.length!==67||raw.programmes.length!==221)throw new Error('DU Round II source changed');
    const ids=new Set<string>();
    return raw.rows.map((row,i)=>{
        const [serial,sourcePage,c,p,...scores]=row;
        if(serial!==i+1||typeof sourcePage!=='number'||!Number.isInteger(sourcePage)||sourcePage<1||sourcePage>48||typeof c!=='number'||!Number.isInteger(c)||!raw.colleges[c]||typeof p!=='number'||!Number.isInteger(p)||!raw.programmes[p]||scores.length!==11||!scores.every(v=>v===null||typeof v==='string'&&/^\d+(?:\.\d{1,4})?$/.test(v)&&Number(v)>0)||scores.every(v=>v===null))throw new Error('Invalid DU Round II source row');
        const id=JSON.stringify([c,p]);if(ids.has(id))throw new Error('Duplicate DU Round II scope');ids.add(id);
        return {serial,sourcePage,...(serial===54?{continuationPage:3}:{}),college:raw.colleges[c],programme:raw.programmes[p],scores:scores as (string|null)[]};
    });
}
const rows=load();
export function parseDuRound2Filters(input:Record<string,string|string[]|undefined>):Filters{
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
export function queryDuRound2Scores(filters:Filters){
    if(filters.invalid)return null;
    const categoryIndex=raw.categories.indexOf(filters.category);
    const found=rows.filter(r=>(!filters.college||r.college===filters.college)&&(!filters.programme||r.programme===filters.programme)&&(!filters.category||r.scores[categoryIndex]!==null));
    const pageCount=Math.max(1,Math.ceil(found.length/24)),page=Math.min(filters.page,pageCount);
    return {total:found.length,pageCount,page,rows:found.slice((page-1)*24,page*24)};
}
export function duRound2Href(filters:Filters,page:number){
    const params=new URLSearchParams();
    for(const k of ['college','programme','category'] as const)if(filters[k])params.set(k,filters[k]);
    if(page>1)params.set('page',String(page));
    const q=params.toString();return '/du-cuet-round2-historical-scores'+(q?'?'+q:'');
}
