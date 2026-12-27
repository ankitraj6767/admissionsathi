import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';

const mock = vi.hoisted(() => ({
    connect: vi.fn(), list: vi.fn(), collection: vi.fn(),
    cohortsAggregate: vi.fn(), observationsAggregate: vi.fn(), cohortsRead: vi.fn(), observationsRead: vi.fn(),
    listRead: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
import { getHistoricalRankInventory, HISTORICAL_RANK_INVENTORY_LIMITS } from '@/services/admin/historical-rank-inventory.service';
import { historicalRankCohortValidator, historicalRankObservationValidator } from '../../../../scripts/historical-rank-observation-schema.mjs';

const actor = { roles: ['admin'], permissions: ['predictor.read', 'cutoff.import'] } as SessionActor;
const entries = [{ name: 'historicalrankcohorts', type: 'collection' }, { name: 'historicalrankobservations', type: 'collection' }];
const facet = (count: number, shapeMatches: number) => [{
    total: count ? [{ count }] : [], shapeMatches: shapeMatches ? [{ count: shapeMatches }] : [],
}];

beforeEach(() => {
    vi.resetAllMocks();
    mock.connect.mockResolvedValue({ connection: { db: { listCollections: mock.list, collection: mock.collection } } });
    mock.list.mockReturnValue({ toArray: mock.listRead });
    mock.listRead.mockResolvedValue(entries);
    mock.collection.mockImplementation(name => ({
        aggregate: name === 'historicalrankcohorts' ? mock.cohortsAggregate : mock.observationsAggregate,
    }));
    mock.cohortsAggregate.mockReturnValue({ toArray: mock.cohortsRead });
    mock.observationsAggregate.mockReturnValue({ toArray: mock.observationsRead });
    mock.cohortsRead.mockResolvedValue(facet(2, 1));
    mock.observationsRead.mockResolvedValue(facet(7, 5));
});

describe('bounded historical-source storage inventory', () => {
    it.each([[['predictor.read']], [['cutoff.import']], [[]]])('denies insufficient permissions before reading metadata: %s', async permissions => {
        await expect(getHistoricalRankInventory({ ...actor, permissions })).rejects.toThrow('permission');
        expect(mock.connect).not.toHaveBeenCalled();
    });
    it('requires actual staff role as well as both permissions', async () => {
        await expect(getHistoricalRankInventory({ ...actor, roles: [] })).rejects.toThrow('permission');
        expect(mock.connect).not.toHaveBeenCalled();
    });
    it('requests exact namespace metadata and bounded schema counts only', async () => {
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'counted', count: 2, shapeMatches: 1 },
            observations: { state: 'counted', count: 7, shapeMatches: 5 },
        });
        expect(mock.list).toHaveBeenCalledTimes(2);
        expect(mock.list).toHaveBeenCalledWith({ name: { $in: ['historicalrankcohorts', 'historicalrankobservations'] } },
            { nameOnly: true, authorizedCollections: false, maxTimeMS: 2000 });
        for (const [aggregate, limit, validator] of [
            [mock.cohortsAggregate, HISTORICAL_RANK_INVENTORY_LIMITS.cohorts, historicalRankCohortValidator],
            [mock.observationsAggregate, HISTORICAL_RANK_INVENTORY_LIMITS.observations, historicalRankObservationValidator],
        ] as const) {
            expect(aggregate).toHaveBeenCalledExactlyOnceWith([
                { $limit: limit + 1 }, { $facet: { total: [{ $count: 'count' }], shapeMatches: [{ $match: validator }, { $count: 'count' }] } },
            ], { maxTimeMS: 2000, allowDiskUse: false });
        }
    });
    it('distinguishes absent collection from existing empty collection', async () => {
        mock.listRead.mockResolvedValue([entries[0]]);
        mock.cohortsRead.mockResolvedValue(facet(0, 0));
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'counted', count: 0, shapeMatches: 0 }, observations: { state: 'absent' },
        });
        expect(mock.collection).toHaveBeenCalledExactlyOnceWith('historicalrankcohorts');
    });
    it('does not query a view or unexpected namespace type', async () => {
        mock.listRead.mockResolvedValue([{ ...entries[0], type: 'view' }, { ...entries[1], type: undefined }]);
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'unexpected-namespace' }, observations: { state: 'unexpected-namespace' },
        });
        expect(mock.collection).not.toHaveBeenCalled();
    });
    it('distinguishes metadata failures, per-collection failures and concurrent namespace changes from zero', async () => {
        mock.listRead.mockRejectedValueOnce(new Error('private error'));
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'unavailable' }, observations: { state: 'unavailable' },
        });
        expect(mock.collection).not.toHaveBeenCalled();

        mock.observationsRead.mockRejectedValueOnce(new Error('private error'));
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'counted', count: 2, shapeMatches: 1 }, observations: { state: 'unavailable' },
        });

        mock.listRead.mockResolvedValueOnce(entries).mockResolvedValueOnce([entries[0]]);
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'counted', count: 2, shapeMatches: 1 }, observations: { state: 'unavailable' },
        });
    });
    it('does not turn above-cap reads into exact counts or expose partial shape totals', async () => {
        mock.cohortsRead.mockResolvedValue(facet(129, 100));
        mock.observationsRead.mockResolvedValue(facet(10001, 9999));
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'above-limit', lowerBound: 129 },
            observations: { state: 'above-limit', lowerBound: 10001 },
        });
    });
    it('fails closed when an aggregate response is malformed', async () => {
        mock.cohortsRead.mockResolvedValue([{ total: [{ count: 1 }], shapeMatches: [{ count: 2 }] }]);
        mock.observationsRead.mockResolvedValue([{ total: [{}], shapeMatches: [] }]);
        await expect(getHistoricalRankInventory(actor)).resolves.toEqual({
            cohorts: { state: 'unavailable' }, observations: { state: 'unavailable' },
        });
    });
});
