import { describe, expect, it } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { authorizeReferenceChanges, lockedReferenceFields } from '@/lib/admin/reference-access';
const old = '507f1f77bcf86cd799439011', next = '507f1f77bcf86cd799439012';
const actor = { roles: ['support_agent'], permissions: ['lead.read', 'lead.update', 'lead.create', 'counselling.read'] };
describe('lead assignment reference permission', () => {
    it('locks the generic field for target-reading lead editors without assignment permission', () => {
        expect(lockedReferenceFields(actor, ADMIN_RESOURCES.leads)).toContain('assignedTo');
        expect(lockedReferenceFields({ ...actor, permissions: [...actor.permissions, 'lead.assign'] }, ADMIN_RESOURCES.leads)).not.toContain('assignedTo');
    });
    it('requires lead.assign only for actual new, changed or cleared assignment', () => {
        const existing = { assignedTo: old };
        const unchanged = { assignedTo: old, name: 'Updated' };
        authorizeReferenceChanges(actor, ADMIN_RESOURCES.leads, existing, unchanged);
        expect(unchanged).toEqual({ name: 'Updated' });
        const absent = { assignedTo: undefined };
        authorizeReferenceChanges(actor, ADMIN_RESOURCES.leads, null, absent);
        expect(absent).toEqual({});
        expect(() => authorizeReferenceChanges(actor, ADMIN_RESOURCES.leads, existing, { assignedTo: next })).toThrow(/lead.assign/);
        expect(() => authorizeReferenceChanges(actor, ADMIN_RESOURCES.leads, existing, { assignedTo: undefined })).toThrow(/lead.assign/);
        expect(() => authorizeReferenceChanges(actor, ADMIN_RESOURCES.leads, null, { assignedTo: next })).toThrow(/lead.assign/);
    });
    it('keeps lead creation/update and target-read permissions independent', () => {
        const assigner = { ...actor, permissions: [...actor.permissions, 'lead.assign'] };
        expect(() => authorizeReferenceChanges(assigner, ADMIN_RESOURCES.leads, { assignedTo: old }, { assignedTo: next })).not.toThrow();
        expect(() => authorizeReferenceChanges({ ...assigner, permissions: ['lead.assign', 'counselling.read'] }, ADMIN_RESOURCES.leads, { assignedTo: old }, { assignedTo: next })).toThrow();
        expect(() => authorizeReferenceChanges({ ...assigner, permissions: ['lead.assign', 'lead.update'] }, ADMIN_RESOURCES.leads, { assignedTo: old }, { assignedTo: next })).toThrow();
        expect(() => authorizeReferenceChanges({ ...assigner, permissions: ['lead.assign', 'counselling.read', 'lead.update'] }, ADMIN_RESOURCES.leads, null, { assignedTo: next })).toThrow();
    });
});
