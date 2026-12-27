import 'server-only';
import {getUgcRegistrySourceRecord,getUgcRegistrySourceRows,safeUgcListedWebsite,UGC_REGISTRY_SOURCE,type UgcRegistryRecord} from '@/lib/ugc-registry-data';
import {buildUgcIntakeHandoff,type UgcIntakeHandoff} from './ugc-intake-handoff.mjs';
import {buildUgcSourcePolicy,buildUgcCollisionIndex,checkUgcCandidate,ugcCandidateSourceNote,type UgcCollisionDocuments,type UgcPriorIdentity,type UgcSourceBlocker,type UgcLiveBlocker} from './ugc-intake-policy.mjs';
import nirf1 from '../../../data/verified/nirf-2025-cohort.json';
import nirf2 from '../../../data/verified/nirf-2025-cohort-2.json';
import nirf3 from '../../../data/verified/nirf-2025-cohort-3.json';
import nirf4 from '../../../data/verified/nirf-2025-cohort-4.json';
import nirf5 from '../../../data/verified/nirf-2025-cohort-5.json';
import government1 from '../../../data/verified/official-institution-identities-1.json';
import government2 from '../../../data/verified/official-institution-identities-2.json';
import government3 from '../../../data/verified/official-institution-identities-3.json';
import government4 from '../../../data/verified/official-institution-identities-4.json';
import government5 from '../../../data/verified/official-institution-identities-5.json';
import government6 from '../../../data/verified/official-institution-identities-6.json';
import nongovernment from '../../../data/verified/official-nongovernment-institution-identities-1.json';

const priorSources = [
    ['nirf-2025-cohort.json',nirf1],['nirf-2025-cohort-2.json',nirf2],['nirf-2025-cohort-3.json',nirf3],['nirf-2025-cohort-4.json',nirf4],['nirf-2025-cohort-5.json',nirf5],
    ['official-institution-identities-1.json',government1],['official-institution-identities-2.json',government2],['official-institution-identities-3.json',government3],
    ['official-institution-identities-4.json',government4],['official-institution-identities-5.json',government5],['official-institution-identities-6.json',government6],
    ['official-nongovernment-institution-identities-1.json',nongovernment],
] as const;
const prior:UgcPriorIdentity[]=priorSources.flatMap(([evidenceFile,manifest])=>Array.from(manifest.institutions as readonly Omit<UgcPriorIdentity,'evidenceFile'>[],r=>({...r,evidenceFile})));
const {preparedUgcCandidates}=buildUgcSourcePolicy(prior,safeUgcListedWebsite);

// Lazily prepare once per server module; no browser imports. CLI validates original
// source file hashes, and deploy tests compare this exact bundled policy output.
let prepared:ReturnType<typeof preparedUgcCandidates>|undefined;
export function getUgcIntakeSourceReview(kind:unknown,id:unknown){
    const row=getUgcRegistrySourceRecord(kind,id);
    if(!row)return null;
    prepared??=preparedUgcCandidates(getUgcRegistrySourceRows());
    const candidate=prepared.candidates.find(value=>value.row.sourceId===row.sourceId);
    const blocker=prepared.sourceOnly.find(value=>value.sourceId===row.sourceId)?.reason;
    if(!candidate)return {row,candidate:null,sourceBlocker:blocker??'unknown_source_policy'} as const;
    if(blocker)throw new Error('Conflicting UGC source policy result');
    return {row,candidate,sourceBlocker:null} as const;
}

type SourceReview=NonNullable<ReturnType<typeof getUgcIntakeSourceReview>>;
export type UgcIntakeBlocker=UgcSourceBlocker|UgcLiveBlocker|'unknown_source_policy';
export type UgcIntakePreview={handoff:UgcIntakeHandoff;state:'source_only'|'protected'|'reviewable'|'unavailable';source:{kind:UgcRegistryRecord['kind'];sourceId:string;name:string;state:string;address:string;tableDesignation:string;sourceUrl:string;retrievedOn:string;institutionType:string};blocker:UgcIntakeBlocker|null;candidate?:{city:string;pin:string;ownership:string;website:string|null;addressAtom:string;slug:string;sourceNote:string}};
export function makeUgcIntakePreview(review:SourceReview,docs:UgcCollisionDocuments|null):UgcIntakePreview{
    const row=review.row;
    const handoff=buildUgcIntakeHandoff(review,UGC_REGISTRY_SOURCE);
    const source={kind:row.kind,sourceId:row.sourceId,name:row.name,state:row.state,address:row.address,tableDesignation:row.status,
        sourceUrl:row.kind==='college'?UGC_REGISTRY_SOURCE.sources.collegeTable:UGC_REGISTRY_SOURCE.sources.universityTableEndpoint,
        retrievedOn:UGC_REGISTRY_SOURCE.retrievedOn,institutionType:row.kind==='college'?row.management+' · '+row.aid:row.universityType};
    if(!review.candidate)return {handoff,state:'source_only',source,blocker:review.sourceBlocker};
    // No positive recommendation from an unavailable or incomplete DB.
    if(!docs)return {handoff,state:'unavailable',source,blocker:null};
    const result=checkUgcCandidate(review.candidate,docs,buildUgcCollisionIndex(docs));
    if(result.reason)return {handoff,state:'protected',source,blocker:result.reason};
    const {city,ownership,website}=review.candidate;
    return {handoff,state:'reviewable',source,blocker:null,candidate:{city:city.city,pin:city.pin,ownership,website,addressAtom:city.addressAtom,slug:result.collegeSlug,sourceNote:ugcCandidateSourceNote(row,UGC_REGISTRY_SOURCE).note}};
}
