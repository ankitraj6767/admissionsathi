import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import raw from '../../data/verified/josaa-2025-round5-nit-cse.json';
import { josaaNitCseData } from './josaa-nit-ranks';
import { JOSAA_NIT_PROGRAMME, JOSAA_NIT_RANK_LISTS, JOSAA_NIT_PORTAL, type JosaaNitRow } from './josaa-nit-filters';

export const JOSAA_DRIFT_PATH = '/josaa-historical-drift';
export const JOSAA_PRIOR_SOURCE = 'https://josaa.admissions.nic.in/Applicant/seatmatrix/OpeningClosingRankArchieve.aspx';
const PRIOR_DIGEST = '53b47eb879128dcf753d27c9e194e3c24129b64b8ca25f4b0d0a8882d0f15d02';
const seatTypes = ['OPEN','EWS','OBC-NCL','SC','ST','OPEN (PwD)','EWS (PwD)','OBC-NCL (PwD)','SC (PwD)','ST (PwD)'] as const;
const genders = ['Gender-Neutral','Female-only (including Supernumerary)'] as const;
const quotas = ['GO','HS','JK','LA','OS'] as const;
const rank = z.string().regex(/^[1-9]\d*P?$/);
const row = z.object({
    sourceTableRow: z.number().int().min(1).max(6263),
    institute: z.string(), programme:z.literal(JOSAA_NIT_PROGRAMME),
    quota:z.enum(quotas), seatType:z.enum(seatTypes), genderPool:z.enum(genders),
    openingRankRaw:rank, closingRankRaw:rank, openingRankList:z.enum(JOSAA_NIT_RANK_LISTS), closingRankList:z.enum(JOSAA_NIT_RANK_LISTS)
}).strict();
const manifest = z.object({
    year:z.literal(2025), round:z.literal(5), academicCycle:z.literal('2025-26'),
    issuer:z.literal('Joint Seat Allocation Authority (JoSAA), hosted by NIC'),
    reviewedOn:z.literal('2026-12-27'), source:z.literal(JOSAA_PRIOR_SOURCE), portal:z.literal(JOSAA_NIT_PORTAL),
    sourceFilter:z.object({year:z.literal(2025),round:z.literal(5),instituteType:z.literal('National Institute of Technology'),institute:z.literal('ALL'),programme:z.literal('ALL'),seatType:z.literal('ALL')}).strict(),
    sourceTableRowCount:z.literal(6263), tableSha256:z.literal('6837753d21a18ca330717169345d30b37203c0da1f110facc26e91294f393f3b'),
    programme:z.literal(JOSAA_NIT_PROGRAMME), selectedInstitutes:z.array(z.string()).length(10),records:z.array(row).length(244)
}).strict();

function exactKey(r:JosaaNitRow) {
    return JSON.stringify([r.institute,r.programme,r.quota,r.seatType,r.genderPool,r.closingRankList]);
}
function ordinaryClosingRank(r:JosaaNitRow) {
    const expected = r.seatType.endsWith(' (PwD)') ? 'PwD category rank' : r.seatType==='OPEN' ? 'Common Rank List' : 'Category rank';
    const closing = Number(r.closingRankRaw), opening = Number(r.openingRankRaw);
    return r.openingRankList===expected && r.closingRankList===expected && /^[1-9]\d*$/.test(r.openingRankRaw) && /^[1-9]\d*$/.test(r.closingRankRaw) && Number.isSafeInteger(closing) && Number.isSafeInteger(opening) && opening<=closing ? closing : null;
}
export function parsePriorJosaaDrift(input:unknown) {
    const d=manifest.parse(input);
    if(createHash('sha256').update(JSON.stringify(input)).digest('hex')!==PRIOR_DIGEST) throw new Error('Prior JoSAA manifest differs from pinned archive extraction');
    if(d.selectedInstitutes.some((v,i)=>v!==josaaNitCseData.selectedInstitutes[i])) throw new Error('Different institution cohort');
    const keys=new Set<string>(), coordinates=new Set<number>();
    for(const r of d.records) {
        const k=exactKey(r);
        if(keys.has(k)||coordinates.has(r.sourceTableRow)||!d.selectedInstitutes.includes(r.institute)||ordinaryClosingRank(r)===null) throw new Error('Unverified prior JoSAA scope or rank');
        keys.add(k); coordinates.add(r.sourceTableRow);
    }
    return d;
}
export const josaaPriorDriftData=parsePriorJosaaDrift(raw);
type MatchResult={target:JosaaNitRow;prior:JosaaNitRow|null;change:number|null;status:'matched'|'missing prior'|'ambiguous scope'|'nonordinary rank'};
export function evaluateJosaaDrift(prior:readonly JosaaNitRow[],target:readonly JosaaNitRow[]) {
    const bucket=(rows:readonly JosaaNitRow[])=>{
        const map=new Map<string,JosaaNitRow[]>();
        for(const r of rows){const k=exactKey(r);const values=map.get(k)??[];values.push(r);map.set(k,values);}
        return map;
    };
    const p=bucket(prior),t=bucket(target);
    const results:MatchResult[]=target.map(r=>{
        const k=exactKey(r), matches=p.get(k)??[];
        const unavailable=(status:MatchResult['status']):MatchResult=>({target:r,prior:null,change:null,status});
        if((t.get(k)?.length??0)!==1||matches.length>1)return unavailable('ambiguous scope');
        if(!matches.length)return unavailable('missing prior');
        const before=ordinaryClosingRank(matches[0]),after=ordinaryClosingRank(r);
        if(before===null||after===null)return unavailable('nonordinary rank');
        return {target:r,prior:matches[0],change:after-before,status:'matched'};
    });
    const priorOnly=prior.filter(r=>!t.has(exactKey(r)));
    return {results,priorOnly};
}
export const josaaDrift=evaluateJosaaDrift(josaaPriorDriftData.records,josaaNitCseData.records);
type DriftScope={quota:string;seatType:string;genderPool:string};
export const driftOptions={quota:quotas,seatType:seatTypes,genderPool:genders};
export const defaultDriftScope={quota:'OS',seatType:'OPEN',genderPool:'Gender-Neutral'};
export function parseDriftScope(query:Record<string,string|string[]|undefined>):DriftScope|null {
    const valid=(k:keyof DriftScope,opts:readonly string[])=>query[k]===undefined ? defaultDriftScope[k] : typeof query[k]==='string' && opts.includes(query[k]) ? query[k] : null;
    const quota=valid('quota',quotas),seatType=valid('seatType',seatTypes),genderPool=valid('genderPool',genders);
    return quota&&seatType&&genderPool ? {quota,seatType,genderPool}:null;
}
export function scopedJosaaDrift(scope:DriftScope) {
    const within=(r:JosaaNitRow)=>r.quota===scope.quota&&r.seatType===scope.seatType&&r.genderPool===scope.genderPool;
    const results=josaaDrift.results.filter(x=>within(x.target));
    const priorOnly=josaaDrift.priorOnly.filter(within);
    const changes=results.flatMap(x=>x.change===null?[]:[x.change]);
    const absolute=changes.map(Math.abs).sort((a,b)=>a-b);
    const n=absolute.length;
    const mean=(a:number[])=>a.length?a.reduce((sum,v)=>sum+v,0)/a.length:null;
    return {results,priorOnly,matched:n,abstained:results.length-n,medianAbsolute:n?(absolute[Math.floor((n-1)/2)]+absolute[Math.floor(n/2)])/2:null,meanAbsolute:mean(absolute),meanSigned:mean(changes),maxAbsolute:n?absolute[n-1]:null};
}
