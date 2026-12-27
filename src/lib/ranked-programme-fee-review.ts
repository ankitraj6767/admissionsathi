import 'server-only';
import { createHash } from 'node:crypto';
import raw from '../../data/verified/ranked-programme-fee-references-r61.json';
import additionalRaw from '../../data/verified/ranked-programme-fee-references-r64.json';
import n3 from '../../data/verified/nirf-2025-cohort-3.json';
import n5 from '../../data/verified/nirf-2025-cohort-5.json';
import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';

const digest='1ca160282c83b3f999fabdbac6282b9f3e77ef704656cdcc920ae266130ad249';
const allowedIds=new Set(['IR-E-U-0490','IR-M-S-8895','IR-M-S-8937','IR-M-S-87','IR-D-U-0686']);
const additionalDigest='9f5dec5078018210bac6b35cab8823e3d0a0da5f0e7168982bbd5309395d1cf9';
const additionalIds=new Set(['IR-E-U-0747','IR-E-U-0207','IR-D-U-0690','IR-O-U-0027']);
type EvidenceSource={url:string;scope:string;reviewMethod:string;pdfPage:number|null;sourceBytesSha256:null};
type Fee={label:string;amount:number;currency:string;basis:string;category:string;issuerPrintedAggregate:boolean;refundable?:boolean;notes?:string};
type Admission={cycle:string;status:string;route:string;source:EvidenceSource;applicationFee?:Fee;tentativeRegistrationOpens?:string;tentativeRegistrationCloses?:string;publishedLastDate?:string};
export type RankedProgrammeFeeReference={title:string;level:string;duration:string;mode:string;programmeSources:EvidenceSource[];admissionReference:Admission;feeSchedules:{cycle:string;source:EvidenceSource;status:string;facts:Fee[];note:string}[];note:string};
type Snapshot=Omit<typeof raw,'institutions'|'withheld'>&{institutions:{identity:typeof raw.institutions[number]['identity'];programmes:RankedProgrammeFeeReference[]}[];withheld:{sourceId:string;scope:string;reason:string;source?:EvidenceSource}[]};
const sorted=(value:unknown):unknown=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>[k,sorted(v)])):value;
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(sorted(value))).digest('hex');
const host=(u:URL)=>u.hostname.replace(/^www\./,'');
function validateSource(source:EvidenceSource,website:string){
    const u=new URL(source.url),base=host(new URL(website)),h=host(u);
    if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||!(h===base||h.endsWith('.'+base))||
        source.sourceBytesSha256!==null||!source.scope.trim()||
        (source.pdfPage!==null?(!/\.pdf$/i.test(u.pathname)||u.hash!=='#page='+source.pdfPage||!Number.isSafeInteger(source.pdfPage)||source.pdfPage<1):!!u.hash))throw new Error('Invalid issuer programme evidence link');
}
/** Evidence is a fixed reviewed snapshot, never a runtime import or arbitrary mutable source. */
function validateSnapshot(value:unknown,additional:boolean):Snapshot {
    const expectedDigest=additional?additionalDigest:digest;
    const allowed=additional?additionalIds:allowedIds;
    if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid ranked programme source snapshot');
    const {offlineReviewDigest,...payload}=value as Snapshot;
    if(offlineReviewDigest!==expectedDigest||hash(payload)!==expectedDigest)throw new Error('Reviewed ranked programme evidence digest differs');
    const m=value as Snapshot;
    if(m.schemaVersion!==1||m.mode!=='REVIEWED_SOURCE_REFERENCE_ONLY_NOT_IMPORTABLE'||m.institutions.length!==allowed.size)throw new Error('Invalid ranked source manifest scope');
    const ids=new Set<string>();let programmes=0,schedules=0,facts=0,appFees=0,aggregates=0;
    for(const group of m.institutions){
        const i=group.identity, rows=i.identityManifest==='nirf-2025-cohort-3.json'?n3.institutions:i.identityManifest==='nirf-2025-cohort-5.json'?n5.institutions:[];
        const matches=rows.filter(row=>row.sourceId===i.sourceId);
        if(!allowed.has(i.sourceId)||ids.has(i.sourceId)||matches.length!==1||hash(matches[0])!==i.identityRowSha256||
            !matches.every(row=>row.name===i.name&&row.city===i.city&&row.state===i.state&&row.website===i.website&&row.ownership===i.ownership&&row.rankingSource===i.rankingSource))throw new Error('Unreviewed institution identity');
        ids.add(i.sourceId);
        const titles=new Set<string>();
        for(const programme of group.programmes){
            if(titles.has(programme.title)||!programme.title.trim()||!programme.duration.trim()||!programme.admissionReference.cycle)throw new Error('Duplicate or unspecified programme scope');
            titles.add(programme.title);programmes++;
            for(const source of [...programme.programmeSources,programme.admissionReference.source])validateSource(source,i.website);
            const application=programme.admissionReference.applicationFee;
            if(application){appFees++;if(application.currency!=='INR'||!Number.isSafeInteger(application.amount)||application.amount<=0||application.refundable!==false||application.issuerPrintedAggregate)throw new Error('Invalid application fee scope');}
            const cycles=new Set<string>();
            for(const fee of programme.feeSchedules){
                if(cycles.has(fee.cycle)||!fee.facts.length||!fee.note.trim())throw new Error('Duplicate or incomplete fee schedule');
                cycles.add(fee.cycle);schedules++;validateSource(fee.source,i.website);
                const factKeys=new Set<string>();
                for(const fact of fee.facts){
                    const key=[fact.label,fact.basis,fact.category].join('\0');
                    if(factKeys.has(key)||!Number.isSafeInteger(fact.amount)||fact.amount<0||fact.currency!=='INR'||!fact.basis.trim()||!fact.category.trim())throw new Error('Invalid literal fee evidence');
                    factKeys.add(key);facts++;if(fact.issuerPrintedAggregate)aggregates++;
                }
            }
            if(i.sourceId==='IR-M-S-8937'&&programme.feeSchedules.length)throw new Error('Withheld currency must not become a numeric fee');
        }
    }
    for(const withheld of m.withheld){
        const issuer=m.institutions.find(group=>group.identity.sourceId===withheld.sourceId);
        if(!issuer)throw new Error('Unmatched withheld source');
        if(withheld.source)validateSource(withheld.source,issuer.identity.website);
    }
    if(additional?(programmes!==6||schedules!==6||facts!==28||appFees!==0||aggregates!==6||m.withheld.length!==0):(programmes!==12||schedules!==11||facts!==55||appFees!==4||aggregates!==6||m.withheld.length!==4))throw new Error('Incomplete reviewed programme snapshot');
    return m;
}
export function validateRankedProgrammeFeeReview(value:unknown):Snapshot {return validateSnapshot(value,false);}
export function validateAdditionalRankedProgrammeFeeReview(value:unknown):Snapshot {return validateSnapshot(value,true);}
let reviewed:Snapshot|null=null;
let additionalReviewed:Snapshot|null=null;
try{reviewed=validateRankedProgrammeFeeReview(raw);}catch{/* fail closed */}
try{additionalReviewed=validateAdditionalRankedProgrammeFeeReview(additionalRaw);}catch{/* fail closed independently */}
type College={_id:unknown;name:string;cityName?:string|null;stateName?:string|null;status?:string;isDeleted?:boolean;ownership?:string|null;contact?:{website?:string|null}|null;dataSourceNote?:string|null};
export const RANKED_PROGRAMME_FEE_REVIEWED_ON=raw.reviewedOn;
/** Existing active programme rows take precedence; an unavailable read may never be treated as empty. */
export function matchRankedProgrammeFeeReview(college:College,activeProgrammeCount:number|null){
    if(activeProgrammeCount!==0||!college._id||college.status!=='published'||college.isDeleted!==false)return null;
    const snapshots=[reviewed,additionalReviewed].filter((s):s is Snapshot=>s!==null);
    const matches=snapshots.flatMap(snapshot=>snapshot.institutions.filter(({identity:i})=>matchesReviewedInstitutionIdentity(college,i,rankedSourceMarker(i.sourceId,i.rankingSource))).map(group=>({snapshot,group})));
    if(matches.length!==1)return null;
    const {snapshot,group}=matches[0]!;
    return {group,withheld:snapshot.withheld.filter(w=>w.sourceId===group.identity.sourceId)};
}
