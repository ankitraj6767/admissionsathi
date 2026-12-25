import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { editorialRows, parseEditorialQuery, permittedEditorialFamilies, EDITORIAL_REVIEW_LIMIT } from '@/lib/admin/editorial-change-review';

const actor = { roles: ['super_admin'], permissions: ['audit.view', 'college.read', 'exam.read'] };
const resource = ADMIN_RESOURCES.colleges;
const id = '507f1f77bcf86cd799439011';

describe('editorial review scope and metadata', () => {
    it('requires audit and matching resource read as staff', () => {
        expect(() => permittedEditorialFamilies({ roles: ['student'], permissions: ['audit.view', 'college.read'] })).toThrow();
        expect(() => permittedEditorialFamilies({ roles: actor.roles, permissions: ['college.read'] })).toThrow();
        const families = permittedEditorialFamilies(actor);
        expect(families.map(f => f.key)).toContain('colleges');
        expect(families.map(f => f.key)).not.toContain('users');
        expect(families.map(f => f.key)).not.toContain('articles');
        expect(parseEditorialQuery({ family: 'articles' }, families)).toBeNull();
        expect(parseEditorialQuery({ family: ['colleges'] }, families)).toBeNull();
        expect(parseEditorialQuery({ family: 'colleges', days: '999' }, families)).toEqual({ family: 'colleges', days: 7 });
    });
    it('keeps logged status separate from current database status', () => {
        const row = editorialRows(resource, [{
            _id: new Types.ObjectId(), entityId: id, action: 'College.update', before: 'draft', after: 'published', outcome: 'success', createdAt: new Date('2026-12-25T00:00:00Z'),
        }], [{ _id: new Types.ObjectId(id), title: 'Campus', status: 'archived', archived: true }])[0];
        expect(row).toMatchObject({ action: 'update', before: 'draft', after: 'published', recordedAt: '2026-12-25T00:00:00.000Z', current: { status: 'archived', archived: true, href: '/admin/colleges/' + id } });
    });
    it('does not synthesize targets or actual changed counts for bulk events', () => {
        const row = editorialRows(resource, [{ _id: new Types.ObjectId(), entityId: id, action: 'College.bulk_status', selectedCount: 5, after: 'published' }], [])[0];
        expect(row).toMatchObject({ action: 'bulk_status', selectedCount: 5, after: 'published' });
        expect(row.entityId).toBeUndefined();
        expect(row.current).toBeUndefined();
    });
    it('rejects unknown types, malformed links, non-enum values and unrelated data', () => {
        const raw = { _id: new Types.ObjectId(), entityId: '../users/private', action: 'College.update', before: 'secret-before', after: 'secret-after', actorName: 'secret-person', newValues: { token: 'secret-token' } };
        const rows = editorialRows(resource, [raw, { ...raw, action: 'User.update' }], []);
        expect(rows).toHaveLength(1);
        expect(rows[0].entityId).toBeUndefined();
        expect(rows[0].before).toBeUndefined();
        expect(JSON.stringify(rows)).not.toContain('secret');
    });
    it('returns at most the configured sample size', () => {
        const rows = editorialRows(resource, Array.from({ length: 60 }, () => ({ _id: new Types.ObjectId(), action: 'College.update' })), []);
        expect(rows).toHaveLength(EDITORIAL_REVIEW_LIMIT);
    });
});
