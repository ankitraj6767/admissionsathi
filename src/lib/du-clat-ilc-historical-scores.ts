import 'server-only';
import {createHash} from 'node:crypto';
import raw from '../../data/verified/du-clat-ilc-2026.json';
const digest='ebc209b51927a6ea2b074f78766d7f6028b5e66a0a1efff908990e602ded34da';
const sizes=[[7,7],[7,7],[7,7],[7],[7,7],[1,7]];
const cats=['UR','OBC','SC','ST','EWS','PwBD','CW'];
export const DU_ILC_SOURCE={index:raw.index,bulletin:raw.bulletin,bulletinSha256:raw.bulletinSha256};
export const DU_ILC_COUNTS={notices:6,rows:71,numeric:38,vacancy:30,priority:3,cells:142};
export type CellKind='score'|'vacancy'|'priority';
export function ilcCellKind(value:string):CellKind|null{
    if(/^\d+(?:\.\d+)?$/.test(value))return 'score';
    if(value==='NO VACANCY'||value==='No Vacancy')return 'vacancy';
    if(['Upto Priority IV','Upto Priority V (viii)','Upto Priority VI'].includes(value))return 'priority';
    return null;
}
function load(){
    if(createHash('sha256').update(JSON.stringify(raw)+'\n').digest('hex')!==digest||raw.notices.length!==6)throw new Error('DU ILC source changed');
    return raw.notices.map((n,i)=>{
        if(n.groups.length!==sizes[i].length)throw new Error('Invalid ILC scope');
        for(const [j,g] of n.groups.entries()){
            if(g.sourceTable!==j+1||g.rows.length!==sizes[i][j])throw new Error('Invalid ILC source table');
            for(const [k,row] of g.rows.entries())if(row.length!==2||row[0]!==cats[k]||!ilcCellKind(row[1])||ilcCellKind(row[1])==='priority'&&row[0]!=='CW')throw new Error('Invalid ILC source cell');
        }
        return n;
    });
}
const notices=load();
export const DU_ILC_NOTICES=notices.map(({key,indexLabel,heading,date,url,sha256,groups})=>({key,indexLabel,heading,date,url,sha256,count:groups.reduce((n,g)=>n+g.rows.length,0)}));
export function queryIlcNotice(input:Record<string,string|string[]|undefined>){
    if(input.notice===undefined)return notices[0];
    if(typeof input.notice!=='string')return null;
    return notices.find(n=>n.key===input.notice)??null;
}
export function ilcNoticeHref(key:string){return '/du-clat-ilc-historical-scores?'+new URLSearchParams({notice:key}).toString();}
