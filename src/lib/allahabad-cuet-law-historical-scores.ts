import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/allahabad-cuet-law-2026.json';
const digest='66ae5d4f62fe886827c5d9c4e741ffdb9f854ef4955bc4aa3730550f5df74712';
const counts=[4,4,5,5,4,3,3,4,5,3,3,2];
type Row={sourceRow:number;category:string;score:string;start:string;end:string};
type Filters={notice:string;category:string;page:number;invalid:boolean};
export const ALLAHABAD_SOURCE=raw.index;
export const ALLAHABAD_CATEGORIES=['UR','EWS','OBC','SC','ST'];
export const ALLAHABAD_COUNTS={notices:12,aggregate:45,nonAggregate:4,digitalCells:185,scanCells:32};
function load(){
    if(createHash('sha256').update(JSON.stringify(raw)+'\n').digest('hex')!==digest||raw.notices.length!==12)throw new Error('Allahabad law source manifest changed');
    return raw.notices.map((notice,i)=>{
        if(notice.rows.length!==counts[i]||notice.pdfHeading!==(i===4?'4th':notice.indexOrdinal))throw new Error('Allahabad law source scope changed');
        const rows:Row[]=notice.rows.map(row=>{
            const [sourceRow,category,score,start,end]=row;
            if(typeof sourceRow!=='number'||!Number.isInteger(sourceRow)||sourceRow<1||typeof category!=='string'||!ALLAHABAD_CATEGORIES.includes(category)||typeof score!=='string'||!/^\d+(?:\.\d+)?(?: to \d+(?:\.\d+)?| & Above)?$/.test(score)||typeof start!=='string'||typeof end!=='string')throw new Error('Invalid Allahabad law source row');
            return {sourceRow,category,score,start,end};
        });
        return {...notice,rows};
    });
}
const notices=load();
export const ALLAHABAD_NOTICES=notices.map(({indexOrdinal,pdfHeading,date,url,sha256,sourceMethod,excludedCategories,rows})=>({indexOrdinal,pdfHeading,date,url,sha256,sourceMethod,excludedCategories,count:rows.length}));
export function parseAllahabadFilters(input:Record<string,string|string[]|undefined>):Filters{
    let invalid=false;
    const n=input.notice,cat=input.category,p=input.page;
    let notice='',category='',page=1;
    if(n!==undefined&&n!==''){
        if(typeof n!=='string'||!notices.some(x=>x.indexOrdinal===n))invalid=true;else notice=n;
    }
    if(cat!==undefined&&cat!==''){
        if(typeof cat!=='string'||!ALLAHABAD_CATEGORIES.includes(cat))invalid=true;else category=cat;
    }
    if(p!==undefined){
        if(typeof p!=='string'||!/^\d{1,4}$/.test(p)||Number(p)<1)invalid=true;else page=Number(p);
    }
    return {notice,category,page,invalid};
}
export function queryAllahabadScores(filters:Filters){
    if(filters.invalid)return null;
    const found=notices.flatMap(n=>(!filters.notice||n.indexOrdinal===filters.notice)?n.rows.filter(r=>!filters.category||r.category===filters.category).map(r=>({...r,indexOrdinal:n.indexOrdinal,pdfHeading:n.pdfHeading,date:n.date,url:n.url})):[]);
    const pageCount=Math.max(1,Math.ceil(found.length/24)),page=Math.min(filters.page,pageCount);
    return {total:found.length,pageCount,page,rows:found.slice((page-1)*24,page*24)};
}
export function allahabadHref(filters:Filters,page:number){
    const params=new URLSearchParams();
    if(filters.notice)params.set('notice',filters.notice);
    if(filters.category)params.set('category',filters.category);
    if(page>1)params.set('page',String(page));
    const q=params.toString();return '/allahabad-cuet-law-historical-scores'+(q?'?'+q:'');
}
