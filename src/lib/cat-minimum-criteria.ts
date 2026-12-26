import 'server-only';
import {z} from 'zod';
import data from '../../data/verified/cat-2026-minimum-percentile-criteria.json';
import historicalData from '../../data/verified/cat-2025-minimum-percentile-criteria.json';

const hosts=new Set(['iima.ac.in','www.iiml.ac.in','iimidr.ac.in','iimk.ac.in','www.iimcal.ac.in','www.iimg.ac.in','www.iimamritsar.ac.in','iimamritsar.ac.in','www.iimrohtak.ac.in','www.iimshillong.ac.in','iimranchi.ac.in','iimmumbai.ac.in','iimv.ac.in','www.iimj.ac.in','www.iimnagpur.ac.in','iimsambalpur.ac.in']);
const issuerUrl=z.string().url().refine(value=>{
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.search&&hosts.has(url.hostname);
});
const pct=z.number().min(0).max(100);
const criteria=z.object({
    categoryLabel:z.string().min(1).max(160),sourceColumn:z.string().max(160).optional(),
    varc:pct.nullable(),dilr:pct.nullable(),qa:pct.nullable(),overall:pct.nullable(),class10Minimum:pct.optional(),class12Minimum:pct.optional(),
 }).strict().refine(r=>[r.varc,r.dilr,r.qa].every(v=>v===null)||[r.varc,r.dilr,r.qa].every(v=>v!==null),'Sectional thresholds must be fully specified or entirely unlisted').refine(r=>r.overall!==null||r.varc!==null,'At least one numerical threshold is required');
const policy=z.object({
    id:z.string().regex(/^[a-z0-9-]+$/),institution:z.string().min(1),programme:z.string().min(1),
    examYear:z.union([z.literal(2026),z.literal(2025)]),academicCycle:z.enum(['2027-29','2026-28']),sourceUrl:issuerUrl,
    sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),stage:z.string().min(1),additionalCriteria:z.string().min(1),
    minimumWording:z.enum(['at-least','above']),rows:z.array(criteria).min(1),
}).strict();
const manifest=z.object({schemaVersion:z.literal(1),reviewedOn:z.string().date(),exam:z.enum(['CAT 2026','CAT 2025']),academicCycle:z.enum(['2027-29','2026-28']),policies:z.array(policy).min(1)}).strict();
export type CatCriterion=z.infer<typeof criteria>;
export type CatPolicy=z.infer<typeof policy>;
export function readCatPolicyManifest(input:unknown,year:2025|2026){
const reviewed=manifest.parse(input);
const cycle=year===2026?'2027-29':'2026-28';
if(reviewed.exam!=='CAT '+year||reviewed.academicCycle!==cycle)throw new Error('CAT manifest edition mismatch');
const ids=new Set<string>();
for(const p of reviewed.policies){
    if(p.examYear!==year||p.academicCycle!==cycle)throw new Error('CAT policy edition mismatch');
    if(ids.has(p.id))throw new Error('Duplicate CAT policy identity');
    ids.add(p.id);
    const categories=new Set<string>();
    for(const row of p.rows){
        const key=JSON.stringify([row.categoryLabel,row.sourceColumn??'']);
        if(categories.has(key))throw new Error('Duplicate CAT policy scope');
        categories.add(key);
    }
}
return reviewed;
}
const reviewed=readCatPolicyManifest(data,2026);
const historical=readCatPolicyManifest(historicalData,2025);
export const CAT_CRITERIA_REVIEWED=reviewed.reviewedOn;
export const CAT_POLICIES=reviewed.policies;
export const CAT_CRITERIA_COUNTS={
    institutions:new Set(CAT_POLICIES.map(p=>p.institution)).size,
    policies:CAT_POLICIES.length,
    rows:CAT_POLICIES.reduce((n,p)=>n+p.rows.length,0),
};

export const CAT_HISTORICAL_POLICIES=historical.policies;
export const CAT_HISTORICAL_CRITERIA_COUNTS={
    institutions:new Set(CAT_HISTORICAL_POLICIES.map(p=>p.institution)).size,
    policies:CAT_HISTORICAL_POLICIES.length,
    rows:CAT_HISTORICAL_POLICIES.reduce((n,p)=>n+p.rows.length,0),
};
