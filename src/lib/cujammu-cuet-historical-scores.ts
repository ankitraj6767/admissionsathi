import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/cujammu-cuet-2026.json';
const digest='2214d8ea72606544919eba5b8329e0921d34e57916d97344c44820476b43ecb6';
const sizes=[10,7,6,9,4,9,4,9,6,2,8];
export const CUJ_SOURCE={index:raw.index,withheld:raw.withheldSource};
export const CUJ_COUNTS={sources:11,indexed:12,rows:74,numeric:254,star:109,dash:7,digitalCells:413,ocrCells:90};
export const CUJ_CATEGORIES=raw.categories;
type Row={sourceRow:number;programme:string;scores:string[]};
function load(){
    if(createHash('sha256').update(JSON.stringify(raw)+'\n').digest('hex')!==digest||raw.notices.length!==11||raw.categories.join('|')!=='UR|OBC|EwS|SC|ST')throw new Error('CU Jammu source changed');
    return raw.notices.map((notice,i)=>{
        if(notice.rows.length!==sizes[i]||!['subject','average'].includes(notice.basis))throw new Error('Invalid CU Jammu notice scope');
        const rows:Row[]=notice.rows.map((r,j)=>{
            const [sourceRow,programme,...scores]=r;
            if(sourceRow!==j+1||typeof programme!=='string'||!programme||scores.length!==5||!scores.every(v=>typeof v==='string'&&(v==='*'||v==='-'||/^\d+(?:\.\d+)?$/.test(v))))throw new Error('Invalid CU Jammu score cell');
            return {sourceRow,programme,scores:scores as string[]};
        });
        return {...notice,rows};
    });
}
const notices=load();
export const CUJ_NOTICES=notices.map(({reference,round,basis,date,source,sha256,method,rows})=>({reference,round,basis,date,source,sha256,method,count:rows.length}));
export function queryCujNotice(input:Record<string,string|string[]|undefined>){
    if(input.notice===undefined)return notices[0];
    if(typeof input.notice!=='string')return null;
    return notices.find(n=>n.reference===input.notice)??null;
}
export function cujNoticeHref(reference:string){
    return '/cujammu-cuet-historical-scores?'+new URLSearchParams({notice:reference}).toString();
}
export function cujBasisLabel(basis:string){
    return basis==='average'?'Average marks across the subjects in which the candidates appeared':'Marks in the respective subject of the programme';
}
