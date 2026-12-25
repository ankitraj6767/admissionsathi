import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CollegeDoc } from '@/db/models/college.model';
const mock = vi.hoisted(() => ({ published: vi.fn(), create: vi.fn(), read: vi.fn(), revoke: vi.fn(), count: vi.fn(), rate: vi.fn(), warn: vi.fn() }));
vi.mock('@/db/repositories/college.repository', () => ({ getCollegesBySlugs: mock.published, countActiveCollegeCourses: vi.fn(), incrementCollegeCompareCounts: mock.count }));
vi.mock('@/db/repositories/system.repository', () => ({ createComparisonShare: mock.create, readPublicComparisonShare: mock.read, revokePublicComparisonShare: mock.revoke }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (value: unknown) => value }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mock.rate }));
vi.mock('@/lib/logger', () => ({ logger: { warn: mock.warn } }));
import { getComparisonByShareId, saveComparison, revokeComparisonShare } from '@/services/comparison.service';
import { lookupComparisonShare } from '@/lib/comparison-share-access';
const owner = '507f1f77bcf86cd799439011';
const records = [{ _id: 'catalogue-private-1', slug: 'college-one' }, { _id: 'catalogue-private-2', slug: 'college-two' }] as unknown as CollegeDoc[];
beforeEach(() => {
    vi.resetAllMocks();
    mock.published.mockResolvedValue(records);
    mock.create.mockResolvedValue(undefined);
    mock.count.mockResolvedValue(undefined);
    mock.rate.mockResolvedValue({ success: true });
});
describe('comparison share service', () => {
    it('insert-only retries duplicate key with fresh hash; stores no raw tokens or guest private text', async () => {
        mock.create.mockRejectedValueOnce({ code: 11000 }).mockResolvedValueOnce(undefined);
        const share = await saveComparison({ slugs: ['college-one', 'college-two'], title: 'PRIVATE_GUEST_NOTE' });
        expect(mock.create).toHaveBeenCalledTimes(2);
        const first = mock.create.mock.calls[0][0], second = mock.create.mock.calls[1][0];
        expect(first.shareId).not.toBe(second.shareId);
        expect(second.shareId).toBe(lookupComparisonShare(share.shareId)?.storedId);
        expect(second.title).toBeUndefined();
        expect(second.user).toBeUndefined();
        expect(second).not.toHaveProperty('anonymousId');
        expect(JSON.stringify(mock.create.mock.calls)).not.toContain(share.shareId);
        expect(JSON.stringify(mock.create.mock.calls)).not.toContain(share.revocationProof);
        expect(JSON.stringify(mock.create.mock.calls)).not.toContain('PRIVATE_GUEST_NOTE');
        expect(mock.count).toHaveBeenCalledTimes(1);
    });
    it('keeps an explicitly supplied account title private and returns no guest revoke proof', async () => {
        const share = await saveComparison({ slugs: ['college-one', 'college-two'], userId: owner, title: 'Private title' });
        expect(share.revocationProof).toBeUndefined();
        expect(mock.create.mock.calls[0][0]).toMatchObject({ user: owner, title: 'Private title' });
    });
    it('returns only currently published slugs and count of unavailable selection, never stored IDs or notes', async () => {
        mock.read.mockResolvedValue({ collegeSlugs: ['college-one', 'archived-college', 'college-two', 'https://evil.test'], title: 'PRIVATE_NOTE', user: owner, anonymousId: 'PRIVATE_ANON', shareId: 'PRIVATE_HASH', colleges: ['PRIVATE_ID'] });
        expect(await getComparisonByShareId('legacy12')).toEqual({ collegeSlugs: ['college-one', 'college-two'], unavailableCount: 1 });
        expect(mock.read).toHaveBeenCalledWith({ kind: 'legacy', storedId: 'legacy12' });
        expect(mock.published).toHaveBeenCalledWith(['college-one', 'archived-college', 'college-two'], { _id: 0, slug: 1 });
        expect(mock.rate).toHaveBeenCalledWith(expect.objectContaining({ key: 'compare:share-read' }));
        expect(JSON.stringify(mock.rate.mock.calls)).not.toContain('legacy12');
    });
    it('rejects invalid tokens, throttled readers and missing/expired/revoked rows without querying or leaking existence', async () => {
        expect(await getComparisonByShareId('//evil.test')).toBeNull();
        expect(mock.read).not.toHaveBeenCalled();
        mock.rate.mockResolvedValueOnce({ success: false });
        expect(await getComparisonByShareId('legacy12')).toBeNull();
        expect(mock.read).not.toHaveBeenCalled();
        mock.read.mockResolvedValueOnce(null);
        expect(await getComparisonByShareId('legacy12')).toBeNull();
    });
    it('sanitizes unexpected persistence/read failures and never logs raw capability', async () => {
        mock.create.mockRejectedValue(new Error('PRIVATE_TITLE and token'));
        await expect(saveComparison({ slugs: ['college-one', 'college-two'] })).rejects.toThrow('could not be created');
        expect(mock.count).not.toHaveBeenCalled();
        mock.read.mockRejectedValue(new Error('PRIVATE_TOKEN'));
        expect(await getComparisonByShareId('legacy12')).toBeNull();
        mock.revoke.mockRejectedValue(new Error('PRIVATE_REVOKE'));
        expect(await revokeComparisonShare({ token: 'legacy12', userId: owner })).toBe(false);
        expect(JSON.stringify(mock.warn.mock.calls)).not.toContain('PRIVATE');
    });
});
