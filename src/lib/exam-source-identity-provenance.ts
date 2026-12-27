import 'server-only';
import {createHash} from 'node:crypto';
import pins from '../../data/verified/exam-source-identity-pilot13-pins.json';

export type ExamSourceIdentityDraft={
    schemaVersion:1;sourceFamilySlug:string;sourceCohort:number;sourceManifestSha256:string;sourceRowSha256:string;
    reviewedOn:string;edition:number;issuerIdentityUrl:string;issuerWebsite:string;aliases:string[];
    normalizedIdentityKeys:string[];provenanceDigest:string;
};
export const EXAM_SOURCE_IDENTITY_TUPLE=['name','shortName','slug','conductingBody','level','category','mode','officialWebsite','examYear'] as const;
const markerKeys=['schemaVersion','sourceFamilySlug','sourceCohort','sourceManifestSha256','sourceRowSha256','reviewedOn','edition','issuerIdentityUrl','issuerWebsite','aliases','normalizedIdentityKeys','provenanceDigest'].sort();
const expectedDigest='4d8685d53142ee52eed1ae7cea1a478491ef444e00a972829bd66e73f9ce20ff';
const sorted=(v:unknown):unknown=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)])):v;
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(sorted(v))).digest('hex');
const sha=(v:unknown)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const bounded=(v:unknown,n:number)=>typeof v==='string'&&v===v.trim()&&v.length>0&&v.length<=n;
const norm=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
const url=(v:unknown)=>{if(!bounded(v,1500))return false;try{const u=new URL(v as string);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}};
const {digest:declared,...payload}=pins;
const reviewed=declared===expectedDigest&&digest(payload)===expectedDigest&&pins.schemaVersion===1&&pins.mode==='REVIEWED_PILOT13_PROVENANCE_PINS_NO_APPLY'&&pins.rows.length===13&&new Set(pins.rows.map(r=>r.slug)).size===13;
const bySlug=new Map(reviewed?pins.rows.map(p=>[p.slug,p] as const):[]);

/** The optional immutable marker is only accepted for the exact separately
 * reviewed pilot proof; a caller cannot self-mint a hash or approved issuer. */
export function isReviewedExamSourceIdentityDraft(value:unknown):value is ExamSourceIdentityDraft{
    if(!value||typeof value!=='object'||Array.isArray(value)||JSON.stringify(Object.keys(value).sort())!==JSON.stringify(markerKeys))return false;
    const m=value as ExamSourceIdentityDraft;
    if(m.schemaVersion!==1||!bounded(m.sourceFamilySlug,140)||!Number.isSafeInteger(m.sourceCohort)||m.sourceCohort<1||m.sourceCohort>46||
        !sha(m.sourceManifestSha256)||!sha(m.sourceRowSha256)||!sha(m.provenanceDigest)||m.edition!==2027||typeof m.reviewedOn!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(m.reviewedOn)||
        !url(m.issuerIdentityUrl)||!url(m.issuerWebsite)||!Array.isArray(m.aliases)||m.aliases.length>15||m.aliases.some(a=>!bounded(a,220))||
        !Array.isArray(m.normalizedIdentityKeys)||m.normalizedIdentityKeys.length<1||m.normalizedIdentityKeys.length>18||
        m.normalizedIdentityKeys.some(k=>!bounded(k,220)||norm(k)!==k)||JSON.stringify([...new Set(m.normalizedIdentityKeys)].sort())!==JSON.stringify(m.normalizedIdentityKeys))return false;
    const p=bySlug.get(m.sourceFamilySlug);
    if(!p||p.proofDigest!==m.provenanceDigest)return false;
    const {provenanceDigest,...raw}=m;
    return digest(raw)===provenanceDigest;
}
export function examSourceIdentityMatchesRecord(marker:unknown,record:Record<string,unknown>):boolean{
    if(!isReviewedExamSourceIdentityDraft(marker))return false;
    const p=bySlug.get(marker.sourceFamilySlug);
    const tuple=Object.fromEntries(EXAM_SOURCE_IDENTITY_TUPLE.map(k=>[k,record[k]]));
    return !!p&&String(record._id)===p.expectedExamId&&digest(tuple)===p.identityTupleDigest&&Array.isArray(record.slugHistory)&&record.slugHistory.length===0;
}
