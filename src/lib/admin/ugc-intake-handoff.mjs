import {createHash} from 'node:crypto';
import {ugcCandidateSourceNote} from './ugc-intake-policy.mjs';

/** Build a public-source-only handoff. No canonical IDs, raw DB rows, editor
 * records or database credentials enter this envelope or its source digest. */
export function buildUgcIntakeHandoff(review,manifest){
    const {row,candidate,sourceBlocker}=review;
    const sourceUrl=row.kind==='college'?manifest.sources.collegeTable:manifest.sources.universityTableEndpoint;
    const source={
        kind:row.kind,sourceId:row.sourceId,sourceRow:row.sourceRow,name:row.name,
        address:row.address,state:row.state,tableDesignation:row.status,sourceUrl,retrievedOn:manifest.retrievedOn,
        institutionType:row.kind==='college'?row.management+' · '+row.aid:row.universityType,
    };
    const body={
        schemaVersion:1,readOnly:true,source,
        sourceRowsSha256:row.kind==='college'?manifest.sourceRowsSha256.colleges:manifest.sourceRowsSha256.universities,
        sourcePolicy:{
            state:candidate?'preliminary_source_candidate':'source_only',
            blocker:sourceBlocker??null,
            candidate:candidate?{
                city:candidate.city.city,pin:candidate.city.pin,addressAtom:candidate.city.addressAtom,
                cityEvidenceSource:candidate.city.cityEvidenceSource,cityEvidenceFile:candidate.city.cityEvidenceFile,
                ownership:candidate.ownership,website:candidate.website,sourceNote:ugcCandidateSourceNote(row,manifest).note,
            }:null,
        },
    };
    return {...body,sourceDigest:createHash('sha256').update(JSON.stringify(body)).digest('hex')};
}
