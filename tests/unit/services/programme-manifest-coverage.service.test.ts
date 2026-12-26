import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ connect: vi.fn(), college: vi.fn(), course: vi.fn(), category: vi.fn(), relation: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/college.model', () => ({ College: { aggregate: mock.college }, CollegeCourse: { aggregate: mock.relation } }));
vi.mock('@/db/models/course.model', () => ({ Course: { aggregate: mock.course }, CourseCategory: { aggregate: mock.category } }));
import { getProgrammeManifestCoverage, programmeCollegeProjection, programmeRelationProjection, programmeFeeProjection } from '@/services/admin/programme-manifest-coverage.service';
const actor = { roles: ['super_admin'], permissions: ['college.read', 'college.update', 'course.read'] };
const result = (rows: unknown[]) => ({ option: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }) });
describe('bounded programme snapshot service', () => {
    it('requires all resource permissions before any database access', async () => {
        await expect(getProgrammeManifestCoverage({ ...actor, permissions: ['college.read', 'college.update'] })).rejects.toThrow();
        expect(mock.connect).not.toHaveBeenCalled();
    });
    it('reads narrow institution, all-status relation evidence and fee-only payloads separately', () => {
        const college = JSON.stringify(programmeCollegeProjection());
        expect(college).toContain('$contact.website');
        expect(college).toContain('$ownership');
        expect(college).not.toMatch(/contact.phone|contact.email|studentName|passwordHash/);
        const relations = JSON.stringify(programmeRelationProjection([]));
        expect(relations).not.toContain('feeEvidence');
        expect(relations).not.toContain('applicationDeadline');
        expect(JSON.stringify(programmeFeeProjection([]))).toContain('64000');
    });
    it('returns unavailable on oversized projection, cap or read failure', async () => {
        mock.connect.mockResolvedValue(undefined);
        mock.college.mockReturnValue(result([{ oversized: true }]));
        mock.course.mockReturnValue(result([])); mock.category.mockReturnValue(result([]));
        expect(await getProgrammeManifestCoverage(actor)).toBeNull();
        mock.college.mockReturnValue(result(Array(301).fill({})));
        expect(await getProgrammeManifestCoverage(actor)).toBeNull();
        mock.connect.mockRejectedValueOnce(new Error('fixture outage'));
        expect(await getProgrammeManifestCoverage(actor)).toBeNull();
        expect(mock.relation).not.toHaveBeenCalled();
    });
    it('accurately distinguishes an available empty snapshot from outage', async () => {
        mock.connect.mockResolvedValue(undefined);
        mock.college.mockReturnValue(result([])); mock.course.mockReturnValue(result([])); mock.category.mockReturnValue(result([]));
        const report = await getProgrammeManifestCoverage(actor);
        expect(report?.programmes).toHaveLength(288);
        expect(report?.fees).toHaveLength(55);
        expect(report?.programmes.every(row => row.state === 'missing')).toBe(true);
        expect(mock.relation).not.toHaveBeenCalled();
    });
});
