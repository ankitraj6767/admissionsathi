import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/bhu-cuet-2026-arts.json';

const digest='869061821fbf08cb9830c05c569816d1462fffc0718ee8b4131cf51843c89398';
const pageSize=24;
type Row={sourceRow:number;unit:string;programme:string;category:string;score:string};
type Filters={round:string;unit:string;programme:string;category:string;page:number;invalid:boolean};
export const BHU_ARTS_ROUNDS=['BFA - BPA Round 1','BFA - BPA Round 2','BPA-BFA MOP-UP Round 1 '] as const;
export const BHU_PORTAL=raw.portal;
export const BHU_ARTS_COUNTS={rows:410,portalTotal:18586,rounds:3,withheldWard:6};
function load(){
    if(createHash('sha256').update(JSON.stringify(raw)+'\n').digest('hex')!==digest || raw.groups.length!==3)throw new Error('BHU arts official source changed');
    return raw.groups.map((group,i)=>{
        if(group.round!==BHU_ARTS_ROUNDS[i]||group.rows.length!==[198,189,23][i]||group.csvRows!==[201,192,23][i]||group.withheldWardRows.length!==[3,3,0][i])throw new Error('BHU arts source scope changed');
        const ids=new Set<string>();
        let prior=1;
        const rows:Row[]=group.rows.map(r=>{
            const [serial,u,p,c,score]=r;
            if(typeof serial!=='number'||!Number.isInteger(serial)||serial<=prior||serial>group.csvRows+1||group.withheldWardRows.includes(serial)||typeof u!=='number'||!Number.isInteger(u)||!group.units[u]||typeof p!=='number'||!Number.isInteger(p)||!group.programmes[p]||typeof c!=='number'||!Number.isInteger(c)||!group.categories[c]||typeof score!=='string'||!/^\d+(?:\.\d{1,7})?$/.test(score)||Number(score)<=0)throw new Error('Invalid BHU arts aggregate row');
            prior=serial;
            const id=JSON.stringify([u,p,c]);if(ids.has(id))throw new Error('Duplicate BHU arts scoped row');ids.add(id);
            return {sourceRow:serial,unit:group.units[u],programme:group.programmes[p],category:group.categories[c],score};
        });
        return {...group,rows};
    });
}
const groups=load();
export const BHU_ARTS_SOURCES=groups.map(({round,csv,csvSha256,note,csvRows,withheldWardRows,units,programmes,categories,rows})=>({round,csv,csvSha256,note,csvRows,withheldWardRows,units,programmes,categories,count:rows.length}));
export function parseBhuArtsFilters(input:Record<string,string|string[]|undefined>):Filters{
    const requested=input.round;
    let invalid=false;
    const group=requested===undefined?groups[0]:typeof requested==='string'?groups.find(g=>g.round===requested):undefined;
    if(!group)invalid=true;
    function exact(key:string,options:string[]){
        const v=input[key];
        if(v===undefined||v==='')return '';
        if(typeof v!=='string'||!options.includes(v)){invalid=true;return '';}
        return v;
    }
    const unit=exact('unit',group?.units??[]),programme=exact('programme',group?.programmes??[]),category=exact('category',group?.categories??[]);
    let page=1;
    if(input.page!==undefined){
        if(typeof input.page!=='string'||!/^\d{1,4}$/.test(input.page)||Number(input.page)<1)invalid=true;
        else page=Number(input.page);
    }
    return {round:group?.round??'',unit,programme,category,page,invalid};
}
export function queryBhuArtsScores(filters:Filters){
    const group=groups.find(g=>g.round===filters.round);
    if(filters.invalid||!group)return null;
    const found=group.rows.filter(r=>(!filters.unit||r.unit===filters.unit)&&(!filters.programme||r.programme===filters.programme)&&(!filters.category||r.category===filters.category));
    const pageCount=Math.max(1,Math.ceil(found.length/pageSize));
    const page=Math.min(filters.page,pageCount);
    return {total:found.length,page,pageCount,rows:found.slice((page-1)*pageSize,page*pageSize)};
}
export function bhuArtsHref(filters:Pick<Filters,'round'|'unit'|'programme'|'category'>,page:number){
    const params=new URLSearchParams({round:filters.round});
    for(const k of ['unit','programme','category'] as const)if(filters[k])params.set(k,filters[k]);
    if(page>1)params.set('page',String(page));
    return '/bhu-cuet-arts-historical-scores?'+params.toString();
}
