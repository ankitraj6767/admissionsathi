import { BSON } from 'mongodb';
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { mongoose } from '@/db/connect';
import { Predictor, PredictorDataset } from '@/db/models/predictor.model';
import { listPredictorOptions, listRecentDatasets } from '@/db/repositories/predictor.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { getCutoffDatasetScreenData } from '@/services/predictor.service';

async function predictor(name: string, slug: string, displayOrder = 1, isDeleted = false) {
    return Predictor.create({ name, slug, displayOrder, isDeleted, status: 'published', metric: 'rank' });
}

function dataset(predictorId: Types.ObjectId, version: number) {
    return {
        predictor: predictorId, name: `Synthetic cutoff version ${version}`, version, year: 2025,
        state: 'validated' as const, rowCount: 1000, validRowCount: 800, invalidRowCount: 200,
        // The production validator retains at most 200 diagnostic items.
        validationErrors: Array.from({ length: 200 }, (_, index) => ({
            row: index + 2, message: 'Closing percentile must be between 0 and 100',
        })),
        sourceFileName: 'synthetic-import.csv', sourceNote: 'Synthetic source fixture '.repeat(20),
        columnMapping: { collegeName: 'College', branchName: 'Programme', category: 'Seat category', closingRank: 'Closing rank' },
        createdBy: new Types.ObjectId(), publishedBy: new Types.ObjectId(),
        createdAt: new Date(Date.UTC(2025, 0, 1, 0, 0, version)), updatedAt: new Date(Date.UTC(2025, 0, 1, 0, 0, version)),
        publishedAt: new Date('2025-01-01T00:00:00.000Z'),
    };
}

describe('cutoff-management summary projection in disposable MongoDB', () => {
    it('preserves the latest 60 table DTOs while excluding diagnostics and measuring BSON/JSON payload savings', async () => {
        const item = await predictor('Synthetic predictor', 'synthetic-predictor');
        await PredictorDataset.insertMany(Array.from({ length: 62 }, (_, index) => dataset(item._id, index + 1)));

        // Old exact query shape kept in this test only. It used to fetch and
        // deep-JSON serialize every returned full dataset before mapping.
        const baseline = await PredictorDataset.find({}).sort({ createdAt: -1 }).limit(60)
            .populate({ path: 'predictor', model: Predictor, select: 'name' }).lean().exec();
        const queries: { collection: string; method: string }[] = [];
        const previousDebug = mongoose.get('debug');
        mongoose.set('debug', (collection: string, method: string) => queries.push({ collection, method }));
        let projected: Awaited<ReturnType<typeof listRecentDatasets>>;
        try {
            projected = await listRecentDatasets();
        } finally {
            mongoose.set('debug', previousDebug);
        }
        expect(queries.filter(query => query.method === 'find')).toEqual([
            { collection: PredictorDataset.collection.name, method: 'find' },
            { collection: Predictor.collection.name, method: 'find' },
        ]);
        expect(baseline).toHaveLength(60);
        expect(projected).toHaveLength(60);
        expect(projected[0].version).toBe(62);
        expect(projected.at(-1)?.version).toBe(3);
        expect((await listRecentDatasets(1)).map(row => row.version)).toEqual([62]);
        for (const row of projected) {
            expect(Object.keys(row).sort()).toEqual([
                '_id', 'predictor', 'name', 'version', 'year', 'state',
                'rowCount', 'validRowCount', 'invalidRowCount', 'publishedAt', 'createdAt',
            ].sort());
            expect(Object.keys(row.predictor ?? {}).sort()).toEqual(['_id', 'name']);
        }

        const oldSummary = toPlain(baseline).map(row => ({
            id: String(row._id), predictorName: (row.predictor as unknown as { name?: string })?.name ?? '—',
            name: row.name, version: row.version, year: row.year, state: row.state,
            rowCount: row.rowCount, validRowCount: row.validRowCount, invalidRowCount: row.invalidRowCount,
            publishedAt: row.publishedAt ? String(row.publishedAt) : undefined, createdAt: String(row.createdAt),
        }));
        const screen = await getCutoffDatasetScreenData();
        expect(screen.datasets).toEqual(oldSummary);
        expect(screen.predictors).toEqual([{ label: item.name, value: String(item._id) }]);

        const fullBson = BSON.calculateObjectSize({ rows: baseline });
        const projectedBson = BSON.calculateObjectSize({ rows: projected });
        const fullJson = Buffer.byteLength(JSON.stringify(baseline));
        const projectedJson = Buffer.byteLength(JSON.stringify(projected));
        expect(projectedBson).toBeLessThan(fullBson * 0.1);
        expect(projectedJson).toBeLessThan(fullJson * 0.1);
        console.info('Synthetic latest-60 cutoff summaries; two finds; old vs projected payload bytes', {
            fullBson, projectedBson, fullJson, projectedJson,
        });
    });

    it('preserves picker order and fallback label for missing or soft-deleted predictor references', async () => {
        const first = await predictor('First', 'first-predictor', 1);
        const second = await predictor('Second', 'second-predictor', 2);
        const deleted = await predictor('Deleted fixture', 'deleted-predictor', 0, true);
        await PredictorDataset.insertMany([
            dataset(first._id, 1), dataset(deleted._id, 2), dataset(new Types.ObjectId(), 3),
        ]);
        // Old documents may violate the current scalar ref schema. Compare
        // actual populate behavior, not a guessed name or a first array value.
        await mongoose.connection.db!.collection(PredictorDataset.collection.name).insertOne({
            ...dataset(first._id, 4), predictor: [first._id, second._id],
        });
        const oldRows = toPlain(await PredictorDataset.find({}).sort({ createdAt: -1 }).limit(60)
            .populate({ path: 'predictor', model: Predictor, select: 'name' }).lean().exec());
        const picker = await listPredictorOptions();
        expect(picker.map(row => row.name)).toEqual(['First', 'Second']);
        expect(picker.every(row => Object.keys(row).sort().join(',') === '_id,name')).toBe(true);
        const screen = await getCutoffDatasetScreenData();
        expect(screen.predictors).toEqual([
            { label: 'First', value: String(first._id) }, { label: 'Second', value: String(second._id) },
        ]);
        const labels = Object.fromEntries(screen.datasets.map(row => [row.version, row.predictorName]));
        const previousLabels = Object.fromEntries(oldRows.map(row => [
            row.version, (row.predictor as unknown as { name?: string })?.name ?? '—',
        ]));
        expect(previousLabels).toEqual({ 1: 'First', 2: '—', 3: '—', 4: 'First' });
        expect(labels).toEqual({ 1: 'First', 2: '—', 3: '—', 4: '—' });
    });
});
