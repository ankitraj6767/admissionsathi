import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ connect: vi.fn(), collection: vi.fn(), aggregate: vi.fn(), college: vi.fn(), registry: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
import { getNmcReferenceReview } from '@/services/admin/nmc-pg-reference-review.service';
import { NMC_REFERENCE_COLLECTION } from '@/lib/admin/nmc-pg-reference-review';
const actor = { roles: ['super_admin'], permissions: ['college.read','college.update','course.read'] };
beforeEach(() => {
    vi.resetAllMocks();
    mock.connect.mockResolvedValue({ connection: { db: { collection: mock.collection } } });
    mock.collection.mockImplementation((name: string) => ({ aggregate: (...args: unknown[]) => {
        mock.aggregate(name, ...args);
        return { toArray: name === 'colleges' ? mock.college : mock.registry };
    } }));
    mock.college.mockResolvedValue([]);
    mock.registry.mockResolvedValue([]);
});
describe('bounded NMC registry diagnostic', () => {
    it('does not connect or read for an unauthorized actor', async () => {
        await expect(getNmcReferenceReview({ roles: ['student'], permissions: actor.permissions })).rejects.toThrow();
        expect(mock.connect).not.toHaveBeenCalled();
    });
    it('reads only projected institution identities and bounded edition registry with maxTimeMS', async () => {
        expect((await getNmcReferenceReview(actor))?.counts.blocked).toBe(105);
        expect(mock.collection.mock.calls.map(call => call[0])).toEqual(['colleges', NMC_REFERENCE_COLLECTION]);
        const [college, registry] = mock.aggregate.mock.calls;
        expect(college[1]).toContainEqual({ $limit: 5001 });
        expect(college[1]).toContainEqual({ $project: { _id: 1, name: 1, cityName: 1, stateName: 1, ownership: 1, status: 1, isDeleted: 1, 'contact.website': 1, dataSourceNote: 1 } });
        expect(registry[1]).toContainEqual({ $match: { _id: /^nmc-pg-2026-11-06:/ } });
        expect(registry[1]).toContainEqual({ $limit: 251 });
        expect(college[2]).toEqual({ maxTimeMS: 4000 });
        expect(registry[2]).toEqual({ maxTimeMS: 4000 });
    });
    it('fails closed on either overflow, oversized envelope or query failure', async () => {
        mock.registry.mockResolvedValueOnce(Array.from({ length:251 },()=>({ row: {} })));
        expect(await getNmcReferenceReview(actor)).toBeNull();
        mock.college.mockResolvedValueOnce([{row:null}]);
        expect(await getNmcReferenceReview(actor)).toBeNull();
        mock.college.mockResolvedValueOnce(Array.from({length:5001},()=>({row:{}})));
        expect(await getNmcReferenceReview(actor)).toBeNull();
        mock.registry.mockRejectedValueOnce(new Error('private database failure'));
        expect(await getNmcReferenceReview(actor)).toBeNull();
    });
});
