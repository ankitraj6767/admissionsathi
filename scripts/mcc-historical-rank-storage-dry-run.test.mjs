import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planMccHistoricalRankStorage, validateMccHistoricalRankStoragePlan, summarizeMccHistoricalRankStorage } from './mcc-historical-rank-storage-dry-run.mjs';
import { historicalRankCohortValidator, historicalRankObservationValidator, historicalRankStorageIndexes } from './historical-rank-observation-schema.mjs';
const bytes=readFileSync(process.env.MCC_SOURCE_MANIFEST||new URL('../data/verified/mcc-neetug-2026-round1-ranks.json',import.meta.url));
const source=JSON.parse(bytes.toString('utf8'));

test('source-only immutable plan preserves all 3,296 literal groups and source accounting',()=>{
    const plan=planMccHistoricalRankStorage(bytes);
    assert.equal(plan.mode,'OFFLINE_REVIEW_ONLY');assert.equal(plan.observations.length,3296);
    assert.equal(plan.cohort.sourceRecordCount,29946);assert.equal(plan.cohort.plainAllottedCount,29623);
    assert.equal(plan.cohort.excludedNriPriorityCount,275);assert.equal(plan.cohort.excludedCwSecondaryRankCount,48);
    assert.equal(new Set(plan.observations.map(r=>r.observationKey)).size,3296);
    plan.observations.forEach((r,i)=>{
        const [q,c,p,a,...metrics]=source.rows[i];
        assert.deepEqual([r.allottedQuotaLabel,r.institutionLabel,r.programmeLabel,r.allottedCategoryLabel],[source.quotas[q],source.institutionLabels[c],source.programmeLabels[p],source.allottedCategories[a]]);
        assert.deepEqual([r.firstObservedRank,r.lastObservedRank,r.firstSourcePage,r.lastSourcePage,r.allotmentCount],metrics);
        assert.equal(r.cohortKey,plan.cohort.cohortKey);assert.equal(r.sourceRowOrdinal,i+1);
        assert.equal(r.sourcePdfSha256,source.sourceSha256);assert.equal(r.rankBasis,'overall_reported_rank');
        for(const forbidden of ['collegeId','courseId','relationId','closingRank','closingPercentile','annualFee','nirfRank','seats','probability','activeDataset','isPublished'])assert.equal(forbidden in r,false);
    });
    assert.equal(validateMccHistoricalRankStoragePlan(bytes,plan),true);
});
test('digest is deterministic and source byte change fails closed',()=>{
    const a=planMccHistoricalRankStorage(bytes), b=planMccHistoricalRankStorage(bytes);
    assert.deepEqual(a,b);assert.match(a.planDigest,/^[0-9a-f]{64}$/);
    assert.throws(()=>planMccHistoricalRankStorage(Buffer.concat([bytes,Buffer.from(' ')])),/Unreviewed manifest/);
});
test('row, provenance, order, count, extra fields and parent identity drift rejected',()=>{
    const plan=planMccHistoricalRankStorage(bytes), validate=p=>assert.throws(()=>validateMccHistoricalRankStoragePlan(bytes,p),/drifted/);
    const first=plan.observations[0];
    for(const row of [{...first,lastObservedRank:first.lastObservedRank+1},{...first,sourcePdfSha256:'0'.repeat(64)}, {...first,cohortKey:'0'.repeat(64)}, {...first,allottedCategoryLabel:'General'}, {...first,annualFee:99}])
        validate({...plan,observations:[row,...plan.observations.slice(1)]});
    validate({...plan,observations:[...plan.observations.slice(1)]});
    validate({...plan,observations:[plan.observations[1],...plan.observations.slice(1)]});
    validate({...plan,cohort:{...plan.cohort,observationCount:999}});
});
test('schema restricts unexpected fields and planner summary exposes only public source metrics',()=>{
    const p=planMccHistoricalRankStorage(bytes), summary=summarizeMccHistoricalRankStorage(p);
    assert.equal(historicalRankCohortValidator.$jsonSchema.additionalProperties,false);
    assert.equal(historicalRankObservationValidator.$jsonSchema.additionalProperties,false);
    assert.deepEqual(historicalRankObservationValidator.$jsonSchema.required.sort(),Object.keys(p.observations[0]).sort());
    assert.equal(historicalRankStorageIndexes.historicalrankobservations.filter(i=>i.unique).length,3);
    assert.equal('observations' in summary,false);assert.equal('cohort' in summary,false);
    assert.equal(summary.observationCount,3296);
});
