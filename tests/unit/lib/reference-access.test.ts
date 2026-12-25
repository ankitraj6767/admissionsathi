import { describe, expect, it } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { authorizeReferenceChanges, lockedReferenceFields, preserveOmittedReferenceFields, referenceReadPermission } from '@/lib/admin/reference-access';

const id = '507f1f77bcf86cd799439011', other = '507f1f77bcf86cd799439012';
const actor = { roles: ['super_admin'], permissions: ['ranking.manage', 'news.manage'] };
describe('reference read authorization and safe relationship mutations', () => {
    it('uses the same existing target read permission and refuses arbitrary model/label pairs', () => {
        expect(referenceReadPermission('College', 'name')).toBe('college.read');
        expect(referenceReadPermission('Exam', 'shortName')).toBe('exam.read');
        expect(referenceReadPermission('User', 'passwordHash')).toBeUndefined();
        expect(referenceReadPermission('College', 'contact.email')).toBeUndefined();
        expect(lockedReferenceFields(actor, ADMIN_RESOURCES.rankings)).toEqual(['college']);
        expect(lockedReferenceFields({ ...actor, permissions: [...actor.permissions, 'college.read'] }, ADMIN_RESOURCES.rankings)).toEqual([]);
    });
    it('preserves omitted or identical denied prior reference without a mutation', () => {
        const previous = { college: id };
        const omitted = { rank: 7 };
        expect(() => authorizeReferenceChanges(actor, ADMIN_RESOURCES.rankings, previous, omitted)).not.toThrow();
        const unchanged = { college: id, rank: 7 };
        authorizeReferenceChanges(actor, ADMIN_RESOURCES.rankings, previous, unchanged);
        expect(unchanged).toEqual({ rank: 7 });
        expect(() => authorizeReferenceChanges(actor, ADMIN_RESOURCES.rankings, previous, { college: other })).toThrow();
        expect(() => authorizeReferenceChanges(actor, ADMIN_RESOURCES.rankings, previous, { college: undefined })).toThrow();
        expect(() => authorizeReferenceChanges(actor, ADMIN_RESOURCES.rankings, null, {})).toThrow();
    });
    it('keeps allowed explicit optional clear distinct from missing input and rejects required clear', () => {
        const allowed = { ...actor, permissions: [...actor.permissions, 'exam.read', 'college.read'] };
        const absent = preserveOmittedReferenceFields(ADMIN_RESOURCES.news, { title: 'Edit' }, { title: 'Edit', targetExam: undefined });
        expect(absent).toEqual({ title: 'Edit' });
        const clear = preserveOmittedReferenceFields(ADMIN_RESOURCES.news, { targetExam: '' }, { targetExam: undefined });
        expect(Object.hasOwn(clear, 'targetExam')).toBe(true);
        authorizeReferenceChanges(allowed, ADMIN_RESOURCES.news, { targetExam: id }, clear);
        expect(clear).toEqual({ targetExam: undefined });
        expect(() => authorizeReferenceChanges(allowed, ADMIN_RESOURCES.rankings, { college: id }, { college: undefined })).toThrow();
        expect(() => authorizeReferenceChanges(allowed, ADMIN_RESOURCES.rankings, null, {})).toThrow();
        expect(() => authorizeReferenceChanges(allowed, ADMIN_RESOURCES.rankings, { college: id }, { college: 'not-a-reference' })).toThrow();
    });
});
