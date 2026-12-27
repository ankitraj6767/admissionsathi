import 'server-only';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import raw23 from '../../data/verified/josaa-2023-round6-final-nit-cse.json';
import raw24 from '../../data/verified/josaa-2024-round5-final-nit-cse.json';
import raw25 from '../../data/verified/josaa-2025-round6-final-nit-cse.json';
import {josaaNitCseData} from './josaa-nit-ranks';
import {JOSAA_NIT_PROGRAMME,JOSAA_NIT_RANK_LISTS,JOSAA_NIT_PORTAL,JOSAA_NIT_SOURCE,type JosaaNitRow} from './josaa-nit-filters';

export const JOSAA_FINAL_STAGE_PATH='/josaa-final-stage-backtest';
export const JOSAA_FINAL_ARCHIVE='https://josaa.admissions.nic.in/Applicant/seatmatrix/OpeningClosingRankArchieve.aspx';
const scheduleBase='https://cdnbbsr.s3waas.gov.in/s313111c20aee51aeb480ecbd988cd8cc9/uploads/';
export const FINAL_STAGE_SCHEDULES=[
 {year:2023,round:6,url:scheduleBase+'2023/07/2023072790.pdf#page=2'},
 {year:2024,round:5,url:scheduleBase+'2024/06/2024062757.pdf#page=1'},
 {year:2025,round:6,url:scheduleBase+'2025/05/2025062099.pdf#page=2'},
 {year:2026,round:5,url:scheduleBase+'2026/06/202606011735423571.pdf#page=2'},
] as const;
const pins={
 2023:{round:6,cycle:'2023-24',tableRows:5550,rows:241,tableHash:'f047a1abef23c8c3444ef4c1d80d7d61b28bf200503c7ccb27861f3342d8646f',digest:'a25fcc6a08446e67240a80d0422957e29789cb726004d0d032b8f5741b392524'},
 2024:{round:5,cycle:'2024-25',tableRows:6045,rows:249,tableHash:'595c5f3baaf7b97e044f11132400c2c511b355df4a268d3191c69e37bc42b727',digest:'baf64116aaa251841da028dcffd3e38a607b7cbce8f0e904238280c050e250d9'},
 2025:{round:6,cycle:'2025-26',tableRows:6256,rows:243,tableHash:'b3bb73bfef761798da199c7c9ea213c0f22c9df8ead6bb1a068cccc9249e26cf',digest:'868fa924d5d9e5e7b89f05d9d399372290c4f4838fb2576c9b026e636aca4a88'},
} as const;
const seatTypes=['OPEN','EWS','OBC-NCL','SC','ST','OPEN (PwD)','EWS (PwD)','OBC-NCL (PwD)','SC (PwD)','ST (PwD)'] as const;
const genders=['Gender-Neutral','Female-only (including Supernumerary)'] as const;
const quotas=['GO','HS','JK','LA','OS'] as const;
export const finalStageOptions={quota:quotas,seatType:seatTypes,genderPool:genders};
export const defaultFinalStageScope={quota:'OS',seatType:'OPEN',genderPool:'Gender-Neutral'};
type Scope={quota:string;seatType:string;genderPool:string};
export function parseFinalStageScope(query:Record<string,string|string[]|undefined>):Scope|null {
    const valid=(key:keyof Scope,opts:readonly string[])=>query[key]===undefined?defaultFinalStageScope[key]:typeof query[key]==='string'&&opts.includes(query[key])?query[key]:null;
    const quota=valid('quota',quotas),seatType=valid('seatType',seatTypes),genderPool=valid('genderPool',genders);
    return quota&&seatType&&genderPool?{quota,seatType,genderPool}:null;
}
type ArchiveYear=keyof typeof pins;
const rank=z.string().regex(/^[1-9]\d*P?$/);
const row=z.object({
 sourceTableRow:z.number().int().positive(),institute:z.string(),programme:z.literal(JOSAA_NIT_PROGRAMME),
 quota:z.enum(quotas),seatType:z.enum(seatTypes),genderPool:z.enum(genders),
 openingRankRaw:rank,closingRankRaw:rank,openingRankList:z.enum(JOSAA_NIT_RANK_LISTS),closingRankList:z.enum(JOSAA_NIT_RANK_LISTS),
}).strict();
const groupKey=(r:JosaaNitRow)=>JSON.stringify([r.programme,r.quota,r.seatType,r.genderPool,r.closingRankList]);
const identityKey=(r:JosaaNitRow)=>JSON.stringify([r.institute,groupKey(r)]);
function ordinaryRank(r:JosaaNitRow) {
    const expected=r.seatType.endsWith(' (PwD)')?'PwD category rank':r.seatType==='OPEN'?'Common Rank List':'Category rank';
    const open=Number(r.openingRankRaw),close=Number(r.closingRankRaw);
    return r.openingRankList===expected&&r.closingRankList===expected&&/^[1-9]\d*$/.test(r.openingRankRaw)&&/^[1-9]\d*$/.test(r.closingRankRaw)&&Number.isSafeInteger(open)&&Number.isSafeInteger(close)&&open<=close?close:null;
}
export function parseFinalStageArchive(year:ArchiveYear,input:unknown) {
    const p=pins[year],schedule=FINAL_STAGE_SCHEDULES.find(s=>s.year===year)!;
    const schema=z.object({
        year:z.literal(year),round:z.literal(p.round),academicCycle:z.literal(p.cycle),
        issuer:z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),reviewedOn:z.literal('2026-12-28'),
        source:z.literal(JOSAA_FINAL_ARCHIVE),portal:z.literal(JOSAA_NIT_PORTAL),
        sourceFilter:z.object({year:z.literal(year),round:z.literal(p.round),instituteType:z.literal('National Institute of Technology'),institute:z.literal('ALL'),programme:z.literal('ALL'),seatType:z.literal('ALL')}).strict(),
        sourceTableRowCount:z.literal(p.tableRows),tableSha256:z.literal(p.tableHash),programme:z.literal(JOSAA_NIT_PROGRAMME),
        selectedInstitutes:z.array(z.string()).length(10),records:z.array(row).length(p.rows),scheduleSource:z.literal(schedule.url),
    }).strict();
    const d=schema.parse(input);
    if(createHash('sha256').update(JSON.stringify(input)).digest('hex')!==p.digest)throw new Error('Final-stage archive differs from pinned source extraction');
    if(d.selectedInstitutes.some((s,i)=>s!==josaaNitCseData.selectedInstitutes[i]))throw new Error('Final-stage NIT cohort mismatch');
    const keys=new Set<string>(),coords=new Set<number>();
    for(const r of d.records){
        const key=identityKey(r);
        if(keys.has(key)||coords.has(r.sourceTableRow)||r.sourceTableRow>p.tableRows||!d.selectedInstitutes.includes(r.institute))throw new Error('Final-stage archive scope mismatch');
        keys.add(key);coords.add(r.sourceTableRow);
    }
    return d;
}
export const finalStageArchives=[parseFinalStageArchive(2023,raw23),parseFinalStageArchive(2024,raw24),parseFinalStageArchive(2025,raw25)] as const;
type Match={target:JosaaNitRow;prior:JosaaNitRow|null;change:number|null;reason:'missing prior'|'ambiguous scope'|'nonordinary rank'|null};
function exactMatches(before:readonly JosaaNitRow[],after:readonly JosaaNitRow[]):Match[]{
    const bucket=(rows:readonly JosaaNitRow[])=>{
        const map=new Map<string,JosaaNitRow[]>();
        for(const r of rows){const k=identityKey(r),list=map.get(k)??[];list.push(r);map.set(k,list);}
        return map;
    };
    const p=bucket(before),t=bucket(after);
    return after.map(target=>{
        const k=identityKey(target),matches=p.get(k)??[];
        const without=(reason:NonNullable<Match['reason']>):Match=>({target,prior:null,change:null,reason});
        if((t.get(k)?.length??0)!==1||matches.length>1)return without('ambiguous scope');
        if(!matches.length)return without('missing prior');
        const prior=matches[0],a=ordinaryRank(prior),b=ordinaryRank(target);
        if(a===null||b===null)return without('nonordinary rank');
        return {target,prior,change:b-a,reason:null};
    });
}
type Calibration={radius:number;support:readonly [number,number]};
export function calibrateFinalStage(a:readonly JosaaNitRow[],b:readonly JosaaNitRow[],c:readonly JosaaNitRow[]){
    const transitions=[exactMatches(a,b),exactMatches(b,c)] as const;
    const buckets=transitions.map(rows=>{
        const map=new Map<string,{institutes:Set<string>;max:number}>();
        for(const r of rows){
            if(r.change===null)continue;
            const k=groupKey(r.target),v=map.get(k)??{institutes:new Set<string>(),max:0};
            v.institutes.add(r.target.institute);v.max=Math.max(v.max,Math.abs(r.change));map.set(k,v);
        }
        return map;
    });
    const groups=new Map<string,Calibration>();
    for(const [key,first] of buckets[0]){
        const second=buckets[1].get(key);
        if(!second||first.institutes.size<8||second.institutes.size<8)continue;
        groups.set(key,{radius:Math.max(first.max,second.max),support:[first.institutes.size,second.institutes.size]});
    }
    return {groups,matched:transitions.map(t=>t.filter(r=>r.change!==null).length),totals:transitions.map(t=>t.length)};
}
type Outcome=Match & {status:'inside'|'outside'|'missing prior'|'ambiguous scope'|'nonordinary rank'|'insufficient calibration support';lower:number|null;upper:number|null;calibration:Calibration|null};
export function backtestFinalStage(calibration:ReadonlyMap<string,Calibration>,previous:readonly JosaaNitRow[],target:readonly JosaaNitRow[]):Outcome[]{
    return exactMatches(previous,target).map(r=>{
        const group=calibration.get(groupKey(r.target))??null;
        if(r.reason||!r.prior||r.change===null)return {...r,status:r.reason??'nonordinary rank',lower:null,upper:null,calibration:group};
        if(!group)return {...r,status:'insufficient calibration support',lower:null,upper:null,calibration:null};
        const center=ordinaryRank(r.prior)!,actual=ordinaryRank(r.target)!;
        const lower=Math.max(1,center-group.radius),upper=center+group.radius;
        return {...r,status:actual>=lower&&actual<=upper?'inside':'outside',lower,upper,calibration:group};
    });
}
const [oldest,middle,previous]=finalStageArchives;
export const frozenFinalStageCalibration=calibrateFinalStage(oldest.records,middle.records,previous.records);
const outcomes=backtestFinalStage(frozenFinalStageCalibration.groups,previous.records,josaaNitCseData.records);
const count=(r:readonly Outcome[],status:Outcome['status'])=>r.filter(x=>x.status===status).length;
function coverage(rows:readonly Outcome[]){
    const inside=count(rows,'inside'),outside=count(rows,'outside');
    return {total:rows.length,eligible:inside+outside,inside,outside,abstained:rows.length-inside-outside,missingPrior:count(rows,'missing prior'),insufficient:count(rows,'insufficient calibration support'),ambiguous:count(rows,'ambiguous scope'),nonordinary:count(rows,'nonordinary rank')};
}
export const finalStageCoverage=coverage(outcomes);
const mean=(values:number[])=>values.length?values.reduce((s,v)=>s+v,0)/values.length:null;
const median=(values:number[])=>{const a=[...values].sort((x,y)=>x-y);return a.length?(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2:null;};
export function scopedFinalStage(scope:Scope){
    const rows=outcomes.filter(r=>r.target.quota===scope.quota&&r.target.seatType===scope.seatType&&r.target.genderPool===scope.genderPool);
    const evaluated=rows.filter(r=>r.status==='inside'||r.status==='outside');
    const errors=evaluated.map(r=>r.change!),widths=evaluated.map(r=>r.upper!-r.lower!);
    return {rows,coverage:coverage(rows),calibration:evaluated[0]?.calibration??null,meanAbsolute:mean(errors.map(Math.abs)),medianAbsolute:median(errors.map(Math.abs)),meanSigned:mean(errors),medianWidth:median(widths)};
}
export const FINAL_STAGE_CURRENT_SOURCE=JOSAA_NIT_SOURCE;

// This descriptive history is separate from the frozen holdout evaluator.
// Never mix seat/rank-list bases, fill missing years or treat source presence
// as a candidate admission outcome. Include prior-only scopes as well.
type HistoryInputs=readonly [readonly JosaaNitRow[],readonly JosaaNitRow[],readonly JosaaNitRow[],readonly JosaaNitRow[]];
type HistoryYear={year:number;round:number;status:'observed'|'missing source row'|'ambiguous scope'|'nonordinary rank';closingRank:number|null;sourceTableRow:number|null};
export type FinalStageHistory={identity:JosaaNitRow;years:HistoryYear[];observedYears:number;complete:boolean;priorOnly:boolean;observedMin:number|null;observedMax:number|null};
export function buildFinalStageHistories(input:HistoryInputs):FinalStageHistory[]{
    const all=new Map<string,JosaaNitRow>();
    const buckets=input.map(rows=>{
        const map=new Map<string,JosaaNitRow[]>();
        for(const row of rows){
            const key=identityKey(row),list=map.get(key)??[];
            list.push(row);map.set(key,list);
            if(!all.has(key))all.set(key,row);
        }
        return map;
    });
    return [...all].map(([key,identity])=>{
        const years:HistoryYear[]=FINAL_STAGE_SCHEDULES.map(({year,round},index)=>{
            const matches=buckets[index]!.get(key)??[];
            if(matches.length!==1)return {year,round,status:matches.length?'ambiguous scope':'missing source row',closingRank:null,sourceTableRow:null};
            const row=matches[0]!,rank=ordinaryRank(row);
            return {year,round,status:rank===null?'nonordinary rank':'observed',closingRank:rank,sourceTableRow:row.sourceTableRow};
        });
        const values=years.flatMap(y=>y.closingRank===null?[]:[y.closingRank]);
        const complete=values.length===4;
        return {identity,years,observedYears:values.length,complete,priorOnly:years[3]!.status==='missing source row',observedMin:complete?Math.min(...values):null,observedMax:complete?Math.max(...values):null};
    }).sort((a,b)=>a.identity.institute.localeCompare(b.identity.institute,'en-IN')||identityKey(a.identity).localeCompare(identityKey(b.identity),'en-IN'));
}
const histories=buildFinalStageHistories([oldest.records,middle.records,previous.records,josaaNitCseData.records]);
function historyCoverage(rows:readonly FinalStageHistory[]){
    return {total:rows.length,complete:rows.filter(r=>r.complete).length,partial:rows.filter(r=>!r.complete).length,
        priorOnly:rows.filter(r=>r.priorOnly).length,currentObserved:rows.filter(r=>r.years[3]!.status==='observed').length,
        observedCounts:[0,1,2,3,4].map(count=>rows.filter(r=>r.observedYears===count).length)};
}
export const finalStageHistoryCoverage=historyCoverage(histories);
export function scopedFinalStageHistories(scope:Scope){
    const rows=histories.filter(({identity:r})=>r.quota===scope.quota&&r.seatType===scope.seatType&&r.genderPool===scope.genderPool);
    // A single exact rank group across ten pinned institutes gives at most ten
    // rows per filter. Fail closed rather than silently clip unexpected data.
    if(rows.length>josaaNitCseData.selectedInstitutes.length)return null;
    return {rows,coverage:historyCoverage(rows)};
}
