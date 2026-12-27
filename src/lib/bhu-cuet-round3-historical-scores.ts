import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/bhu-cuet-2026-round3.json';

const digest='24b738d56ceab35c6048c696ec63dac948aa3841ed666ef4266d5b794eeb7265';
const pageSize=24;
type Row={sourceRow:number;unit:string;programme:string;category:string;score:string};
type Filters={unit:string;programme:string;category:string;page:number;invalid:boolean};
export const BHU_SOURCE={portal:raw.portal,csv:raw.csv,csvSha256:raw.csvSha256,round:raw.round,note:raw.note,csvRows:raw.csvRows,withheldWard:raw.withheldWard,nonDataRecord:raw.nonDataRecord,roundCounts:raw.roundCounts,csvLeadingSpaceRows:raw.csvLeadingSpaceRows,reviewed:'28 December 2026 (IST)'};
export const BHU_OPTIONS={units:raw.units,programmes:raw.programmes,categories:raw.categories};
function load():Row[]{
    if(createHash('sha256').update(JSON.stringify(raw)+'\n').digest('hex')!==digest || raw.rows.length!==3424 || raw.csvRows!==3520 || raw.withheldWard!==95 || raw.nonDataRecord!==3521 || raw.units.length!==27 || raw.programmes.length!==333 || raw.categories.length!==6 || raw.csvLeadingSpaceRows.length!==215) throw new Error('BHU official aggregate source changed');
    const ids=new Set<string>();
    let prior=1;
    return raw.rows.map(row=>{
        const [serial,u,p,c,score]=row;
        if(typeof serial!=='number'||!Number.isInteger(serial)||serial<=prior||serial>3520||typeof u!=='number'||!Number.isInteger(u)||!raw.units[u]||typeof p!=='number'||!Number.isInteger(p)||!raw.programmes[p]||typeof c!=='number'||!Number.isInteger(c)||!raw.categories[c]||typeof score!=='string'||!/^\d+(?:\.\d{1,7})?$/.test(score)||Number(score)<=0) throw new Error('Invalid BHU aggregate row');
        prior=serial;
        const id=JSON.stringify([u,p,c]);
        if(ids.has(id)) throw new Error('Duplicate BHU scoped row');
        ids.add(id);
        return {sourceRow:serial,unit:raw.units[u],programme:raw.programmes[p],category:raw.categories[c],score};
    });
}
const rows=load();
export const BHU_COUNTS={rows:rows.length,units:raw.units.length,programmes:raw.programmes.length,categories:raw.categories.length,portalTotal:raw.roundCounts.reduce((n,r)=>n+Number(r[1]),0)};
export function parseBhuFilters(input:Record<string,string|string[]|undefined>):Filters{
    let invalid=false;
    function exact(key:string,options:string[]){
        const v=input[key];
        if(v===undefined||v==='')return '';
        if(typeof v!=='string'||!options.includes(v)){invalid=true;return '';}
        return v;
    }
    const unit=exact('unit',raw.units),programme=exact('programme',raw.programmes),category=exact('category',raw.categories);
    const requested=input.page;
    let page=1;
    if(requested!==undefined){
        if(typeof requested!=='string'||!/^\d{1,4}$/.test(requested)||Number(requested)<1)invalid=true;
        else page=Number(requested);
    }
    return {unit,programme,category,page,invalid};
}
export function queryBhuScores(filters:Filters){
    if(filters.invalid)return null;
    const found=rows.filter(r=>(!filters.unit||r.unit===filters.unit)&&(!filters.programme||r.programme===filters.programme)&&(!filters.category||r.category===filters.category));
    const pageCount=Math.max(1,Math.ceil(found.length/pageSize));
    const page=Math.min(filters.page,pageCount);
    return {total:found.length,page,pageCount,rows:found.slice((page-1)*pageSize,page*pageSize)};
}
export function bhuScoresHref(filters:Filters,page:number){
    const params=new URLSearchParams();
    for(const key of ['unit','programme','category'] as const) if(filters[key])params.set(key,filters[key]);
    if(page>1)params.set('page',String(page));
    const q=params.toString();
    return '/bhu-cuet-round3-historical-scores'+(q?'?'+q:'');
}
