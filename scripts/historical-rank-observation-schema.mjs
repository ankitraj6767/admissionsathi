/** Proposed MongoDB document validators and indexes, never installed by this module. */
const string = (maxLength=500) => ({bsonType:'string',minLength:1,maxLength});
const positive = (maximum=2147483647) => ({bsonType:['int','long'],minimum:1,maximum});
const nonnegative = (maximum=2147483647) => ({bsonType:['int','long'],minimum:0,maximum});
const hash = {bsonType:'string',pattern:'^[a-f0-9]{64}$'};
const dateLabel = {bsonType:'string',pattern:'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'};
const url = {bsonType:'string',pattern:'^https://',maxLength:1000};
const literal = value => ({enum:[value]});
function document(properties) {
    return {$jsonSchema:{bsonType:'object',required:Object.keys(properties),additionalProperties:false,
        properties:{_id:{bsonType:'objectId'},...properties}}};
}
const scope = {
    schemaVersion:literal(1), issuer:string(120), examLabel:string(100), year:positive(2100), roundLabel:string(100),
    rankBasis:literal('overall_reported_rank'), evidencePolicy:literal('plain_allotted_only'),
    sourceIndexUrl:url, sourcePdfUrl:url, sourcePdfSha256:hash, sourceManifestSha256:hash,
    reviewedOn:dateLabel, cohortKey:hash,
};
export const historicalRankCohortValidator = document({...scope,
    sourceKind:literal('historical_allotment_observations'), sourcePages:positive(), sourceRecordCount:positive(),
    plainAllottedCount:positive(), excludedNriPriorityCount:nonnegative(), excludedCwSecondaryRankCount:nonnegative(),
    observationCount:positive(), cohortFingerprint:hash,
});
export const historicalRankObservationValidator = document({...scope,
    sourceRowOrdinal:positive(), observationKey:hash, institutionLabel:string(500), programmeLabel:string(200),
    allottedQuotaLabel:string(200), allottedCategoryLabel:string(200), firstObservedRank:positive(), lastObservedRank:positive(),
    firstSourcePage:positive(), lastSourcePage:positive(), allotmentCount:positive(), observationFingerprint:hash,
});
export const historicalRankStorageIndexes = Object.freeze({
    historicalrankcohorts:[{key:{cohortKey:1},name:'historical_rank_cohort_key',unique:true}],
    historicalrankobservations:[
        {key:{observationKey:1},name:'historical_rank_observation_key',unique:true},
        {key:{cohortKey:1,sourceRowOrdinal:1},name:'historical_rank_source_ordinal',unique:true},
        {key:{cohortKey:1,institutionLabel:1,programmeLabel:1,allottedQuotaLabel:1,allottedCategoryLabel:1,rankBasis:1},name:'historical_rank_literal_scope',unique:true},
        {key:{cohortKey:1,programmeLabel:1,allottedQuotaLabel:1,allottedCategoryLabel:1,lastObservedRank:1},name:'historical_rank_exact_scope'},
    ],
});
// BSON schema validation handles shape, but not cross-document integrity or immutability.
// A reviewed writer must bind the source digest, compare fingerprints, install indexes in a separate
// migration, and enforce insert-only access, transactional count/accounting and post-read verification.
