import 'server-only';
import {z} from 'zod';
import data from '../../data/verified/cat-2026-minimum-percentile-criteria.json';

const hosts=new Set(['iima.ac.in','www.iiml.ac.in','iimidr.ac.in','iimk.ac.in','www.iimcal.ac.in','www.iimg.ac.in','www.iimamritsar.ac.in','iimamritsar.ac.in','www.iimrohtak.ac.in']);
const issuerUrl=z.string().url().refine(value=>{
    const url=new URL(value);
    return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.search&&hosts.has(url.hostname);
});
const pct=z.number().min(0).max(100);
const criteria=z.object({
    categoryLabel:z.string().min(1).max(160),sourceColumn:z.string().max(160).optional(),
    varc:pct.nullable(),dilr:pct.nullable(),qa:pct.nullable(),overall:pct,class10Minimum:pct.optional(),class12Minimum:pct.optional(),
 }).strict().refine(r=>[r.varc,r.dilr,r.qa].every(v=>v===null)||[r.varc,r.dilr,r.qa].every(v=>v!==null),'Sectional thresholds must be fully specified or entirely unlisted');
const policy=z.object({
    id:z.string().regex(/^[a-z0-9-]+$/),institution:z.string().min(1),programme:z.string().min(1),
    examYear:z.literal(2026),academicCycle:z.literal('2027-29'),sourceUrl:issuerUrl,
    sourceSha256:z.string().regex(/^[a-f0-9]{64}$/),stage:z.string().min(1),additionalCriteria:z.string().min(1),
    minimumWording:z.enum(['at-least','above']),rows:z.array(criteria).min(1),
}).strict();
const manifest=z.object({schemaVersion:z.literal(1),reviewedOn:z.string().date(),exam:z.literal('CAT 2026'),academicCycle:z.literal('2027-29'),policies:z.array(policy).min(1)}).strict();
export type CatCriterion=z.infer<typeof criteria>;
export type CatPolicy=z.infer<typeof policy>;
const reviewed=manifest.parse(data);
const ids=new Set<string>();
for(const p of reviewed.policies){
    if(ids.has(p.id))throw new Error('Duplicate CAT policy identity');
    ids.add(p.id);
    const categories=new Set<string>();
    for(const row of p.rows){
        const key=JSON.stringify([row.categoryLabel,row.sourceColumn??'']);
        if(categories.has(key))throw new Error('Duplicate CAT policy scope');
        categories.add(key);
    }
}
export const CAT_CRITERIA_REVIEWED=reviewed.reviewedOn;
export const CAT_POLICIES=reviewed.policies;
export const CAT_CRITERIA_COUNTS={
    institutions:new Set(CAT_POLICIES.map(p=>p.institution)).size,
    policies:CAT_POLICIES.length,
    rows:CAT_POLICIES.reduce((n,p)=>n+p.rows.length,0),
};
