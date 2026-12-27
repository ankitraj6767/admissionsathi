import 'server-only';
import {niftUgData,niftUgRound12Data,niftUgRound3Data} from './nift-ug-cutoffs';
import {niftUgOptions,type NiftUgRow,type NiftUgRound} from './nift-ug-filters';
export const NIFT_MOVEMENT_PATH='/nift-ug-round-movement';
export const NIFT_MOVEMENT_PAIRS=['1-2','1-3','2-3'] as const;
type Pair=(typeof NIFT_MOVEMENT_PAIRS)[number];
const rounds:Record<Pair,readonly [NiftUgRound,NiftUgRound]>={'1-2':['Round 1','Round 2'],'1-3':['Round 1','Round 3'],'2-3':['Round 2','Round 3']};
export const niftMovementOptions={
    programme:niftUgOptions(niftUgData.records,'programme'),
    quota:niftUgOptions(niftUgData.records,'quota'),
    category:niftUgOptions(niftUgData.records,'category'),
};
export const defaultNiftMovementScope={pair:'1-3' as Pair,programme:'Bachelor of Design (Fashion Design)',quota:'All India Quota',category:'Open'};
type Scope=typeof defaultNiftMovementScope;
export const niftMovementSources={reviewedOn:niftUgData.reviewedOn,source:niftUgData.source,portal:niftUgData.portal,round12Hash:niftUgRound12Data.canonicalMatrixSha256,round3Hash:niftUgRound3Data.tableSha256};
type Movement={target:NiftUgRow;prior:NiftUgRow|null;change:number|null;status:'matched'|'missing prior'|'ambiguous scope'|'noninteger or invalid rank'};
const exactKey=(r:NiftUgRow)=>JSON.stringify([r.campus,r.programme,r.quota,r.category]);
function closing(r:NiftUgRow){
    // The archive prints integral ranks as e.g. "313.0", but 1406.5 is literal
    // noninteger source evidence. Do not round or reinterpret either endpoint.
    const numeric=/^[1-9]\d*(?:\.0+)?$/;
    const a=Number(r.openingRankRaw),b=Number(r.closingRankRaw);
    return numeric.test(r.openingRankRaw)&&numeric.test(r.closingRankRaw)&&Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a<=b?b:null;
}
export function evaluateNiftMovement(prior:readonly NiftUgRow[],target:readonly NiftUgRow[]){
    const bucket=(rows:readonly NiftUgRow[])=>{
        const m=new Map<string,NiftUgRow[]>();
        for(const r of rows){const k=exactKey(r);const values=m.get(k)??[];values.push(r);m.set(k,values);}
        return m;
    };
    const p=bucket(prior),t=bucket(target);
    const results:Movement[]=target.map(r=>{
        const k=exactKey(r),matches=p.get(k)??[];
        if((t.get(k)?.length??0)!==1||matches.length>1)return {target:r,prior:null,change:null,status:'ambiguous scope'};
        if(!matches.length)return {target:r,prior:null,change:null,status:'missing prior'};
        const before=closing(matches[0]),after=closing(r);
        if(before===null||after===null)return {target:r,prior:matches[0],change:null,status:'noninteger or invalid rank'};
        return {target:r,prior:matches[0],change:after-before,status:'matched'};
    });
    return {results,priorOnly:prior.filter(r=>!t.has(exactKey(r))),priorCount:prior.length};
}
const all=Object.fromEntries(NIFT_MOVEMENT_PAIRS.map(pair=>{
    const [earlier,later]=rounds[pair];
    return [pair,evaluateNiftMovement(niftUgData.records.filter(r=>r.round===earlier),niftUgData.records.filter(r=>r.round===later))];
})) as Record<Pair,ReturnType<typeof evaluateNiftMovement>>;
export function parseNiftMovementScope(query:Record<string,string|string[]|undefined>):Scope|null{
    const value=(key:keyof Scope,options:readonly string[])=>{
        const v=query[key]===undefined?defaultNiftMovementScope[key]:query[key];
        return typeof v==='string'&&options.includes(v)?v:null;
    };
    const pair=value('pair',NIFT_MOVEMENT_PAIRS),programme=value('programme',niftMovementOptions.programme),quota=value('quota',niftMovementOptions.quota),category=value('category',niftMovementOptions.category);
    return pair&&programme&&quota&&category?{pair:pair as Pair,programme,quota,category}:null;
}
function counts(results:Movement[]){
    const matched=results.filter(r=>r.status==='matched').length;
    return {target:results.length,matched,abstained:results.length-matched,missing:results.filter(r=>r.status==='missing prior').length,noninteger:results.filter(r=>r.status==='noninteger or invalid rank').length,ambiguous:results.filter(r=>r.status==='ambiguous scope').length};
}
export function getNiftMovementCoverage(pair:Pair){
    const d=all[pair];
    return {...counts(d.results),priorCount:d.priorCount,priorOnly:d.priorOnly.length,rounds:rounds[pair]};
}
export function getNiftScopedMovement(scope:Scope){
    const d=all[scope.pair],within=(r:NiftUgRow)=>r.programme===scope.programme&&r.quota===scope.quota&&r.category===scope.category;
    const results=d.results.filter(r=>within(r.target)).sort((a,b)=>a.target.campus.localeCompare(b.target.campus,'en-IN'));
    const priorOnly=d.priorOnly.filter(within);
    // Every exact programme + quota + category has at most the 20 source campuses.
    // Refuse unexpected cardinality rather than silently dropping evidence.
    if(results.length>24||priorOnly.length>24)throw new Error('Unexpected NIFT round-movement scope cardinality');
    const changes=results.flatMap(r=>r.change===null?[]:[r.change]),absolute=changes.map(Math.abs).sort((a,b)=>a-b),n=absolute.length;
    const mean=(a:number[])=>a.length?a.reduce((sum,v)=>sum+v,0)/a.length:null;
    return {...counts(results),results,priorOnly,rounds:rounds[scope.pair],medianAbsolute:n?(absolute[Math.floor((n-1)/2)]+absolute[Math.floor(n/2)])/2:null,meanAbsolute:mean(absolute),meanSigned:mean(changes),maxAbsolute:n?absolute[n-1]:null,increased:changes.filter(x=>x>0).length,unchanged:changes.filter(x=>x===0).length,decreased:changes.filter(x=>x<0).length};
}
