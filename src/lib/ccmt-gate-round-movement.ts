import 'server-only';
import {ccmtGateData,ccmtGateRound3Data} from './ccmt-gate-scores';
import {ccmtGateOptions,type CcmtGateRow} from './ccmt-gate-filters';
export const CCMT_MOVEMENT_PATH='/ccmt-gate-round-movement';
export const CCMT_PROGRAMME_MAPPING='https://ccmt.admissions.nic.in/document/view-mapping-of-institute-department-pg-program-vs-gate-paper-qualifying-degree/';
const regular=ccmtGateData.records.filter(r=>r.round==='Round 2'||r.round==='Round 3');
export const ccmtMovementOptions={
    institute:ccmtGateOptions(regular,'institute'),
    programme:ccmtGateOptions(regular,'programme'),
    group:ccmtGateOptions(regular,'group'),
    category:ccmtGateOptions(regular,'category'),
};
export const ccmtMovementDefault={institute:'National Institute of Technology, Tiruchirappalli',programme:'all',group:'Group 1',category:'OPEN',page:1};
type Filters=typeof ccmtMovementDefault;
type Match={target:CcmtGateRow;prior:CcmtGateRow|null;change:number|null;status:'matched'|'missing prior'|'ambiguous scope'|'invalid source score'};
const key=(r:CcmtGateRow)=>JSON.stringify([r.institute,r.programme,r.group,r.category]);
const validScore=(r:CcmtGateRow)=>Number.isSafeInteger(r.minGateScore)&&Number.isSafeInteger(r.maxGateScore)&&r.minGateScore>0&&r.maxGateScore>=r.minGateScore;
export function evaluateCcmtMovement(prior:readonly CcmtGateRow[],target:readonly CcmtGateRow[]){
    const bucket=(rows:readonly CcmtGateRow[])=>{
        const map=new Map<string,CcmtGateRow[]>();
        for(const r of rows){const k=key(r);const values=map.get(k)??[];values.push(r);map.set(k,values);}
        return map;
    };
    const p=bucket(prior),t=bucket(target);
    const results:Match[]=target.map(r=>{
        const k=key(r),matches=p.get(k)??[];
        if((t.get(k)?.length??0)!==1||matches.length>1)return {target:r,prior:null,change:null,status:'ambiguous scope'};
        if(!matches.length)return {target:r,prior:null,change:null,status:'missing prior'};
        if(!validScore(r)||!validScore(matches[0]))return {target:r,prior:matches[0],change:null,status:'invalid source score'};
        return {target:r,prior:matches[0],change:r.minGateScore-matches[0].minGateScore,status:'matched'};
    });
    return {results,priorOnly:prior.filter(r=>!t.has(key(r))),priorCount:prior.length};
}
const prior=regular.filter(r=>r.round==='Round 2'),target=regular.filter(r=>r.round==='Round 3');
const comparison=evaluateCcmtMovement(prior,target);
function counts(results:Match[]){
    const matched=results.filter(r=>r.status==='matched').length;
    return {target:results.length,matched,abstained:results.length-matched,missing:results.filter(r=>r.status==='missing prior').length,ambiguous:results.filter(r=>r.status==='ambiguous scope').length,invalid:results.filter(r=>r.status==='invalid source score').length};
}
export const ccmtCoverage={...counts(comparison.results),priorCount:comparison.priorCount,priorOnly:comparison.priorOnly.length,round1Count:ccmtGateData.records.filter(r=>r.round==='Round 1').length};
export const ccmtMovementSource={source:ccmtGateData.source,portal:ccmtGateData.portal,reviewedOn:ccmtGateData.reviewedOn,sourceHash:ccmtGateRound3Data.tableSha256};
export function parseCcmtMovementFilters(q:Record<string,string|string[]|undefined>):Filters|null{
    const select=(k:'institute'|'programme'|'group'|'category',opts:readonly string[])=>{
        const v=q[k]===undefined?ccmtMovementDefault[k]:q[k];
        return typeof v==='string'&&opts.includes(v)?v:null;
    };
    const institute=select('institute',ccmtMovementOptions.institute),programme=select('programme',['all',...ccmtMovementOptions.programme]),group=select('group',ccmtMovementOptions.group),category=select('category',ccmtMovementOptions.category);
    const page=q.page===undefined?'1':q.page;
    return institute&&programme&&group&&category&&typeof page==='string'&&/^[1-9]\d{0,2}$/.test(page)?{institute,programme,group,category,page:Number(page)}:null;
}
type Display={kind:'target';match:Match}|{kind:'prior-only';prior:CcmtGateRow};
const PAGE_SIZE=24;
export function queryCcmtMovement(f:Filters){
    const within=(r:CcmtGateRow)=>r.institute===f.institute&&r.group===f.group&&r.category===f.category&&(f.programme==='all'||r.programme===f.programme);
    const results=comparison.results.filter(r=>within(r.target)).sort((a,b)=>a.target.programme.localeCompare(b.target.programme,'en-IN'));
    const priorOnly=comparison.priorOnly.filter(within).sort((a,b)=>a.programme.localeCompare(b.programme,'en-IN'));
    const rows:Display[]=[...results.map(match=>({kind:'target' as const,match})),...priorOnly.map(prior=>({kind:'prior-only' as const,prior}))];
    const pageCount=Math.max(1,Math.ceil(rows.length/PAGE_SIZE)),page=Math.min(f.page,pageCount);
    return {...counts(results),priorOnly:priorOnly.length,pageCount,page,rows:rows.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE)};
}
export function ccmtMovementHref(f:Filters,page:number){const q=new URLSearchParams({institute:f.institute,programme:f.programme,group:f.group,category:f.category});if(page>1)q.set('page',String(page));return CCMT_MOVEMENT_PATH+'?'+q.toString();}
