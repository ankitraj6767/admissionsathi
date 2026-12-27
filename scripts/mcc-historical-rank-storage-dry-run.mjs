/** Offline source-only storage plan. No DB imports, connection, writes, or activation. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MANIFEST_DIGEST, validateMccManifest } from './mcc-neetug-cutoff-dry-run.mjs';
import { historicalRankCohortValidator, historicalRankObservationValidator } from './historical-rank-observation-schema.mjs';
const digest = value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fingerprint = doc=>digest(doc);
function exactShape(row,validator) {
    const expected = Object.keys(validator.$jsonSchema.properties).filter(k=>k!=='_id').sort();
    if(JSON.stringify(Object.keys(row).sort())!==JSON.stringify(expected)) throw new Error('Unexpected source storage shape');
}
export function planMccHistoricalRankStorage(manifestBytes) {
    const m=validateMccManifest(manifestBytes);
    const base={schemaVersion:1,issuer:'Medical Counselling Committee',examLabel:m.exam,year:2026,roundLabel:m.round,
        rankBasis:'overall_reported_rank',evidencePolicy:'plain_allotted_only',sourceIndexUrl:m.sourceIndex,sourcePdfUrl:m.sourceUrl,
        sourcePdfSha256:m.sourceSha256,sourceManifestSha256:MANIFEST_DIGEST,reviewedOn:m.reviewedOn};
    const scope={...base,cohortKey:digest(['historical-rank-cohort-v1',base])};
    const cohortInput={...scope,sourceKind:'historical_allotment_observations',sourcePages:m.sourcePages,sourceRecordCount:m.sourceRecordCount,
        plainAllottedCount:m.remarks.plainAllotted,excludedNriPriorityCount:m.remarks.nriPriorityAnnotatedExcluded,
        excludedCwSecondaryRankCount:m.remarks.cwRankAnnotatedExcluded,observationCount:m.rows.length};
    const cohort={...cohortInput,cohortFingerprint:fingerprint(cohortInput)};
    exactShape(cohort,historicalRankCohortValidator);
    const observationKeys=new Set();
    const observations=m.rows.map((r,i)=>{
        const [q,c,p,a,firstObservedRank,lastObservedRank,firstSourcePage,lastSourcePage,allotmentCount]=r;
        const literalScope={institutionLabel:m.institutionLabels[c],programmeLabel:m.programmeLabels[p],
            allottedQuotaLabel:m.quotas[q],allottedCategoryLabel:m.allottedCategories[a]};
        const observationKey=digest(['historical-rank-observation-v1',scope.cohortKey,literalScope]);
        if(observationKeys.has(observationKey)) throw new Error('Duplicate historical observation scope');
        observationKeys.add(observationKey);
        const row={...scope,sourceRowOrdinal:i+1,observationKey,...literalScope,firstObservedRank,lastObservedRank,firstSourcePage,lastSourcePage,allotmentCount};
        const observation={...row,observationFingerprint:fingerprint(row)};
        exactShape(observation,historicalRankObservationValidator);
        return observation;
    });
    if(observations.length!==cohort.observationCount || observations.reduce((sum,r)=>sum+r.allotmentCount,0)!==cohort.plainAllottedCount ||
       cohort.plainAllottedCount+cohort.excludedNriPriorityCount+cohort.excludedCwSecondaryRankCount!==cohort.sourceRecordCount)
        throw new Error('Historical storage accounting mismatch');
    const planDigest=digest(['historical-rank-storage-review-v1',cohort.cohortFingerprint,observations.map(r=>r.observationFingerprint)]);
    return {mode:'OFFLINE_REVIEW_ONLY',cohort,observations,planDigest};
}
/** Exact readback check for controlled offline plans. Not a database write or publication guard by itself. */
export function validateMccHistoricalRankStoragePlan(manifestBytes, proposedPlan) {
    const expected=planMccHistoricalRankStorage(manifestBytes);
    if(JSON.stringify(proposedPlan)!==JSON.stringify(expected)) throw new Error('Historical storage plan drifted from reviewed source');
    return true;
}
export function summarizeMccHistoricalRankStorage(plan) {
    return {mode:plan.mode,sourceManifestSha256:plan.cohort.sourceManifestSha256,sourcePdfSha256:plan.cohort.sourcePdfSha256,
        sourceRecordCount:plan.cohort.sourceRecordCount,sourcePages:plan.cohort.sourcePages,plainAllottedCount:plan.cohort.plainAllottedCount,
        excludedNriPriorityCount:plan.cohort.excludedNriPriorityCount,excludedCwSecondaryRankCount:plan.cohort.excludedCwSecondaryRankCount,
        observationCount:plan.cohort.observationCount,planDigest:plan.planDigest};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
    const args=process.argv.slice(2);
    if(args.length!==2||args[0]!=='--manifest') {
        console.error('Usage: node scripts/mcc-historical-rank-storage-dry-run.mjs --manifest <pinned-source.json>');process.exitCode=2;
    } else {
        try {
            let bytes;try {bytes=readFileSync(args[1]);}catch{throw new Error('Unable to read pinned historical source manifest');}
            console.log(JSON.stringify(summarizeMccHistoricalRankStorage(planMccHistoricalRankStorage(bytes)),null,2));
        } catch(error) {console.error(error.message);process.exitCode=1;}
    }
}
