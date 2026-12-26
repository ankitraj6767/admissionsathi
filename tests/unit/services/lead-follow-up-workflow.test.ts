import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn(), bulk: vi.fn(), activity: vi.fn(), audit: vi.fn(), queue: vi.fn(), cancel: vi.fn() }));
vi.mock('@/db/repositories/lead.repository', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()), getLeadById: mock.read, updateLead: mock.update, bulkUpdateLeads: mock.bulk, addLeadActivity: mock.activity,
}));
vi.mock('@/services/audit.service', () => ({ recordAudit: mock.audit, recordRequiredAudit: vi.fn() }));
vi.mock('@/services/notification.service', () => ({ queueNotification: mock.queue }));
vi.mock('@/db/repositories/lead-follow-up-reminder.repository', () => ({ cancelQueuedLeadFollowUpReminders: mock.cancel }));
import { applyLeadWorkflow, applyBulkLeadUpdate } from '@/services/admin/lead-admin.service';
import type { SessionActor } from '@/lib/auth/rbac';

const id = '507f1f77bcf86cd799439011';
const actor: SessionActor = { id: '507f1f77bcf86cd799439012', name: 'Staff', email: 'staff@example.invalid', roles: ['support_agent'], permissions: ['lead.update'] };
let lead: Record<string, unknown>;
beforeEach(() => {
    lead = { _id: id, reference: 'AS261200001', name: 'fixture-private-name', phone: 'fixture-private-phone', status: 'new', priority: 'medium', followUpAt: new Date('2026-12-25T18:35:27.125Z') };
    mock.read.mockImplementation(async () => ({ ...lead }));
    mock.update.mockImplementation(async (_id, values, unset) => {
        lead = { ...lead, ...values };
        for (const field of unset) delete lead[field];
        return { ...lead };
    });
});
describe('follow-up changes preserve workflow semantics', () => {
    it('rejects missing role, assignment privilege and invalid dates before reading or mutating', async () => {
        await expect(applyLeadWorkflow({ id, followUpAt: '' }, { ...actor, permissions: [] })).rejects.toThrow();
        await expect(applyLeadWorkflow({ id, followUpAt: '', assignedTo: '' }, actor)).rejects.toThrow();
        await expect(applyLeadWorkflow({ id, followUpAt: '2026-02-30T08:00', status: 'contacted' }, actor)).rejects.toThrow();
        expect(mock.read).not.toHaveBeenCalled();
        expect(mock.update).not.toHaveBeenCalled();
        expect(mock.queue).not.toHaveBeenCalled();
    });
    it('omission and exact same saved instant never reschedule or queue', async () => {
        await applyLeadWorkflow({ id, status: 'qualified' }, actor);
        expect(mock.update).toHaveBeenCalledWith(id, { status: 'qualified' }, []);
        expect(lead.followUpAt).toEqual(new Date('2026-12-25T18:35:27.125Z'));
        await applyLeadWorkflow({ id, followUpAt: '2026-12-25T18:35:27.125Z' }, actor);
        expect(mock.update).toHaveBeenCalledTimes(1);
        expect(mock.queue).not.toHaveBeenCalled();
        expect(mock.cancel).not.toHaveBeenCalled();
    });
    it('clear unsets only follow-up and cancels its old queued reminder, with timeline/audit', async () => {
        await applyLeadWorkflow({ id, followUpAt: '' }, actor);
        expect(mock.update).toHaveBeenCalledWith(id, {}, ['followUpAt']);
        expect(mock.cancel).toHaveBeenCalledWith(id, new Date('2026-12-25T18:35:27.125Z'));
        expect(mock.activity).toHaveBeenCalledWith(expect.objectContaining({ type: 'follow_up', title: 'Follow-up cleared', fromValue: '2026-12-25T18:35:27.125Z' }));
        expect(mock.audit).toHaveBeenCalledWith(expect.objectContaining({ newValues: { followUpAt: null }, previousValues: expect.objectContaining({ followUpAt: '2026-12-25T18:35:27.125Z' }) }));
        expect(mock.queue).not.toHaveBeenCalled();
    });
    it('queues after persisted IST update and permits same date re-open as distinct intent', async () => {
        await applyLeadWorkflow({ id, followUpAt: '2026-12-26T00:05' }, actor);
        const first = mock.queue.mock.calls[0][0];
        expect(first).toMatchObject({ audience: 'staff', channel: 'in_app', scheduledFor: new Date('2026-12-25T18:35:00.000Z'), payload: { followUpAt: '2026-12-25T18:35:00.000Z' } });
        expect(JSON.stringify(first)).not.toContain('fixture-private');
        expect(mock.update.mock.invocationCallOrder[0]).toBeLessThan(mock.queue.mock.invocationCallOrder[0]);
        await applyLeadWorkflow({ id, followUpAt: '' }, actor);
        await applyLeadWorkflow({ id, followUpAt: '2026-12-26T00:05' }, actor);
        expect(mock.queue).toHaveBeenCalledTimes(2);
        expect(mock.queue.mock.calls[1][0].dedupeKey).not.toBe(first.dedupeKey);
    });
    it('rejects owner-withdrawn staff edits and never queues contact/follow-up or writes activity', async () => {
        lead.ownerWithdrawnAt = new Date();
        await expect(applyLeadWorkflow({ id, status: 'contacted', followUpAt: '2099-12-26T00:05' }, actor)).rejects.toThrow('withdrawn');
        expect(mock.update).not.toHaveBeenCalled();
        expect(mock.queue).not.toHaveBeenCalled();
        expect(mock.activity).not.toHaveBeenCalled();
    });
    it('does not emit activity or queue if owner withdrawal wins the conditional workflow write', async () => {
        mock.update.mockResolvedValueOnce(null);
        await expect(applyLeadWorkflow({ id, status: 'contacted', followUpAt: '2099-12-26T00:05' }, actor)).rejects.toThrow('withdrawn or changed');
        expect(mock.queue).not.toHaveBeenCalled();
        expect(mock.activity).not.toHaveBeenCalled();
    });

    it('bulk workflow audits only actually modified eligible IDs, never a concurrent withdrawn skip', async () => {
        const skipped = '507f1f77bcf86cd799439013';
        await expect(applyBulkLeadUpdate({ ids: [id, skipped], status: 'contacted' }, { ...actor, permissions: [] })).rejects.toThrow();
        expect(mock.bulk).not.toHaveBeenCalled();
        mock.bulk.mockResolvedValueOnce([id]);
        expect(await applyBulkLeadUpdate({ ids: [id, skipped], status: 'contacted' }, actor)).toBe(1);
        expect(mock.activity).toHaveBeenCalledTimes(1);
        expect(String(mock.activity.mock.calls[0][0].lead)).toBe(id);
        expect(mock.audit).toHaveBeenCalledWith(expect.objectContaining({ newValues: expect.objectContaining({ count: 1 }) }));
    });

});
