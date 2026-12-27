import { Int32 } from 'mongodb';
import { afterEach, describe, expect, it } from 'vitest';
import { mongoose } from '@/db/connect';
import type { SessionActor } from '@/lib/auth/rbac';
import { getHistoricalRankInventory } from '@/services/admin/historical-rank-inventory.service';

const actor = { roles: ['admin'], permissions: ['predictor.read', 'cutoff.import'] } as SessionActor;
const cohortName = 'historicalrankcohorts';
const observationName = 'historicalrankobservations';
const names = [cohortName, observationName];
const integer = (value: number) => new Int32(value);
const scope = {
    schemaVersion: integer(1), issuer: 'Fixture issuer', examLabel: 'Fixture exam', year: integer(2025), roundLabel: 'Round 1',
    rankBasis: 'overall_reported_rank', evidencePolicy: 'plain_allotted_only',
    sourceIndexUrl: 'https://example.edu/index', sourcePdfUrl: 'https://example.edu/archive.pdf',
    sourcePdfSha256: 'a'.repeat(64), sourceManifestSha256: 'b'.repeat(64),
    reviewedOn: '2025-12-27', cohortKey: 'c'.repeat(64),
};
const cohort = {
    ...scope, sourceKind: 'historical_allotment_observations', sourcePages: integer(2), sourceRecordCount: integer(3),
    plainAllottedCount: integer(3), excludedNriPriorityCount: integer(0), excludedCwSecondaryRankCount: integer(0),
    observationCount: integer(1), cohortFingerprint: 'd'.repeat(64),
};
const observation = {
    ...scope, sourceRowOrdinal: integer(1), observationKey: 'e'.repeat(64), institutionLabel: 'Fixture institution',
    programmeLabel: 'Fixture programme', allottedQuotaLabel: 'Fixture quota', allottedCategoryLabel: 'Fixture category',
    firstObservedRank: integer(100), lastObservedRank: integer(200), firstSourcePage: integer(1),
    lastSourcePage: integer(2), allotmentCount: integer(3), observationFingerprint: 'f'.repeat(64),
};

afterEach(async () => {
    const db = mongoose.connection.db!;
    const existing = await db.listCollections({ name: { $in: names } }, { nameOnly: true }).toArray();
    // Drop views before source collections; this database is disposable.
    for (const entry of existing.sort((a, b) => Number(b.type === 'view') - Number(a.type === 'view'))) await db.dropCollection(entry.name);
});

describe('historical evidence storage inventory on disposable MongoDB', () => {
    it('does not create missing collections or indexes; distinguishes existing empty namespace', async () => {
        const db = mongoose.connection.db!;
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'absent' }, observations: { state: 'absent' },
        });
        expect(await db.listCollections({ name: { $in: names } }, { nameOnly: true }).toArray()).toEqual([]);
        await db.createCollection(cohortName);
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'counted', count: 0, shapeMatches: 0 }, observations: { state: 'absent' },
        });
        expect((await db.collection(cohortName).indexes()).map(index => index.name)).toEqual(['_id_']);
    });

    it('uses exact shared schema shape counts without returning raw document content or installing validators', async () => {
        const db = mongoose.connection.db!;
        await db.collection(cohortName).insertMany([cohort, { ...cohort, unexpectedField: 'withhold-this-fixture' }]);
        await db.collection(observationName).insertMany([observation, { ...observation, firstObservedRank: [100] }]);
        const report = await getHistoricalRankInventory(actor);
        expect(report).toEqual({
            cohorts: { state: 'counted', count: 2, shapeMatches: 1 },
            observations: { state: 'counted', count: 2, shapeMatches: 1 },
        });
        expect(JSON.stringify(report)).not.toMatch(/withhold-this-fixture|example.edu|Fixture|sourcePdfSha256|observationKey/);
        const collections = await db.listCollections({ name: { $in: names } }).toArray();
        expect(collections.every(entry => !entry.options?.validator)).toBe(true);
        expect((await db.collection(observationName).indexes()).map(index => index.name)).toEqual(['_id_']);
    });

    it('leaves a view at the exact observation namespace unqueried and reports type conflict', async () => {
        const db = mongoose.connection.db!;
        await db.createCollection(cohortName);
        await db.createCollection(observationName, { viewOn: cohortName, pipeline: [] });
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'counted', count: 0, shapeMatches: 0 },
            observations: { state: 'unexpected-namespace' },
        });
    });
});
