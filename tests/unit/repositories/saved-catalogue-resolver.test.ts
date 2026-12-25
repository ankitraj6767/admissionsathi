import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
const mock = vi.hoisted(() => ({ connect: vi.fn(), college: vi.fn(), course: vi.fn(), exam: vi.fn(), article: vi.fn(), resource: vi.fn(), scholarship: vi.fn(), comparison: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/college.model', () => ({ College: { find: mock.college } }));
vi.mock('@/db/models/course.model', () => ({ Course: { find: mock.course } }));
vi.mock('@/db/models/exam.model', () => ({ Exam: { find: mock.exam } }));
vi.mock('@/db/models/content.model', () => ({ Article: { find: mock.article }, Resource: { find: mock.resource } }));
vi.mock('@/db/models/finance.model', () => ({ Scholarship: { find: mock.scholarship } }));
vi.mock('@/db/models/system.model', () => ({ Comparison: { find: mock.comparison } }));
import { resolveSavedCatalogue } from '@/db/repositories/saved-catalogue.repository';

const owner = '507f1f77bcf86cd799439011';
const collegeId = '507f1f77bcf86cd799439012';
const comparisonId = '507f1f77bcf86cd799439013';
const courseId = '507f1f77bcf86cd799439014';
function chain(rows: unknown[]) {
    return { limit: () => ({ maxTimeMS: () => ({ lean: () => ({ exec: async () => rows }) }) }) };
}
beforeEach(() => {
    vi.resetAllMocks();
    for (const model of [mock.college,mock.course,mock.exam,mock.article,mock.resource,mock.scholarship,mock.comparison]) model.mockReturnValue(chain([]));
});
describe('saved canonical catalogue resolver', () => {
    it('uses exact public identity filters, ignores fake client labels/slugs, and never returns other types or unrequested IDs', async () => {
        mock.college.mockReturnValue(chain([{ _id: new Types.ObjectId(collegeId), name: 'Canonical College', slug: 'canonical-college', private: 'PRIVATE' },
            { _id: new Types.ObjectId(), name: 'Unrequested', slug: 'unrequested' }]));
        const result = await resolveSavedCatalogue(owner, [{ entityType: 'college', entityId: collegeId }, { entityType: 'course', entityId: courseId }, { entityType: 'resource', entityId: '../admin' }, { entityType: '__proto__', entityId: collegeId }]);
        expect([...result.values()]).toEqual([{ entityType: 'college', entityId: collegeId, name: 'Canonical College', slug: 'canonical-college', href: '/colleges/canonical-college' }]);
        expect(mock.college).toHaveBeenCalledWith(expect.objectContaining({ _id: { $in: [new Types.ObjectId(collegeId)] }, status: 'published', isDeleted: { $ne: true }, $nor: expect.any(Array) }), { _id: 1, slug: 1, name: 1 });
        expect(mock.course).toHaveBeenCalledWith(expect.objectContaining({ _id: { $in: [new Types.ObjectId(courseId)] }, status: 'published', isDeleted: { $ne: true } }), { _id: 1, slug: 1, name: 1 });
        expect(mock.resource).not.toHaveBeenCalled();
        expect(JSON.stringify([...result.values()])).not.toContain('PRIVATE');
    });
    it('comparison reads exact owner and no share credential, then links only current published selections', async () => {
        mock.comparison.mockReturnValue(chain([{ _id: new Types.ObjectId(comparisonId), title: 'My private shortlist', collegeSlugs: ['public-college', 'archived-college', '//evil'], shareId: 'PRIVATE_SHARE', user: 'PRIVATE_USER' }]));
        mock.college.mockReturnValue(chain([{ slug: 'public-college' }]));
        const result = await resolveSavedCatalogue(owner, [{ entityType: 'comparison', entityId: comparisonId }]);
        expect(mock.comparison).toHaveBeenCalledWith({ _id: { $in: [new Types.ObjectId(comparisonId)] }, user: new Types.ObjectId(owner) }, { _id: 1, title: 1, collegeSlugs: 1 });
        expect([...result.values()]).toEqual([{ entityType: 'comparison', entityId: comparisonId, slug: 'comparison', name: 'My private shortlist', href: '/compare-colleges?colleges=public-college', partiallyUnavailable: true }]);
        expect(JSON.stringify([...result.values()])).not.toContain('PRIVATE_SHARE');
        expect(JSON.stringify([...result.values()])).not.toContain('PRIVATE_USER');
        mock.comparison.mockReturnValue(chain([]));
        expect((await resolveSavedCatalogue(owner, [{ entityType: 'comparison', entityId: comparisonId }])).size).toBe(0);
    });
    it('does not look up malformed owner or entity IDs and does not activate malformed canonical slug', async () => {
        expect((await resolveSavedCatalogue('malformed', [{ entityType: 'college', entityId: collegeId }])).size).toBe(0);
        expect(mock.connect).not.toHaveBeenCalled();
        mock.college.mockReturnValue(chain([{ _id: new Types.ObjectId(collegeId), name: 'College', slug: '../admin' }]));
        expect((await resolveSavedCatalogue(owner, [{ entityType: 'college', entityId: collegeId }])).size).toBe(0);
    });
});
