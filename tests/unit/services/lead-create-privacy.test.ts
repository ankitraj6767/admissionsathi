import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';
const mocks = vi.hoisted(() => ({
    picker: vi.fn(), assignable: vi.fn(), lead: vi.fn(), reference: vi.fn(), activity: vi.fn(), increment: vi.fn(), queue: vi.fn(), audit: vi.fn(),
}));
vi.mock('@/db/repositories/counsellor.repository', () => ({
    listLeadCounsellorOptions: mocks.picker, getAssignableCounsellorById: mocks.assignable, incrementCounsellorLoad: mocks.increment,
}));
vi.mock('@/db/repositories/lead.repository', () => ({
    createLead: mocks.lead, generateLeadReference: mocks.reference, addLeadActivity: mocks.activity,
    normalizePhone: (phone: string) => phone,
}));
vi.mock('@/services/notification.service', () => ({ queueNotification: mocks.queue }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit, recordRequiredAudit: vi.fn() }));
import { createLeadManually, getLeadCreateCounsellorOptions } from '@/services/admin/lead-admin.service';
const actor: SessionActor = { id: 'fixture', roles: ['lead_manager'], permissions: ['lead.create'], name: 'Staff', email: 'staff@example.invalid' };
const input = { name: 'Synthetic', phone: '9876500000', source: 'admin_manual' as const, priority: 'medium' as const };
beforeEach(() => { vi.resetAllMocks(); mocks.picker.mockResolvedValue([]); });
describe('manual lead service independent permission checks', () => {
    it.each([{ ...actor, roles: ['student'] }, { ...actor, permissions: ['lead.assign'] }])('rejects unauthorized callers before any lookup/write', async unauthorized => {
        await expect(getLeadCreateCounsellorOptions(unauthorized)).rejects.toThrow('permission');
        await expect(createLeadManually(input, unauthorized)).rejects.toThrow('permission');
        for (const fn of Object.values(mocks)) expect(fn).not.toHaveBeenCalled();
    });
    it('explicitly denies a nonempty assignment without lead.assign before any lookup or mutation', async () => {
        await expect(createLeadManually({ ...input, assignedTo: '507f1f77bcf86cd799439011' }, actor)).rejects.toThrow('permission');
        expect(await getLeadCreateCounsellorOptions(actor)).toEqual([]);
        for (const fn of Object.values(mocks)) expect(fn).not.toHaveBeenCalled();
    });
});
