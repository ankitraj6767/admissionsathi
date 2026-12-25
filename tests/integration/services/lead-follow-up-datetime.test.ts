import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
import { Lead, LeadActivity } from '@/db/models/lead.model';
import { Notification } from '@/db/models/system.model';
import { applyLeadWorkflow } from '@/services/admin/lead-admin.service';
import type { SessionActor } from '@/lib/auth/rbac';
const actor: SessionActor = { id: new Types.ObjectId().toHexString(), name: 'Fixture staff', email: 'staff@example.invalid', roles: ['support_agent'], permissions: ['lead.update'] };

describe('lead datetime persistence and staff reminder cancellation', () => {
    it('sets exact IST instant, omits unchanged follow-up, unsets explicitly, and re-opens without dedupe collision', async () => {
        const lead = await Lead.create({ reference: 'AS261200001', name: 'Fixture', phone: '9876500000', phoneNormalized: '9876500000', source: 'admin_manual', consent: { given: true } });
        const id = String(lead._id);
        await applyLeadWorkflow({ id, followUpAt: '2026-12-26T00:05' }, actor);
        expect((await Lead.findById(id).lean())?.followUpAt?.toISOString()).toBe('2026-12-25T18:35:00.000Z');
        await applyLeadWorkflow({ id, status: 'qualified' }, actor);
        expect(await Notification.countDocuments({ event: 'lead.follow_up_reminder' })).toBe(1);
        await applyLeadWorkflow({ id, followUpAt: '' }, actor);
        expect((await Lead.findById(id).lean())?.followUpAt).toBeUndefined();
        expect(await Notification.countDocuments({ event: 'lead.follow_up_reminder', state: 'cancelled' })).toBe(1);
        expect(await LeadActivity.countDocuments({ lead: lead._id, title: 'Follow-up cleared' })).toBe(1);
        await applyLeadWorkflow({ id, followUpAt: '2026-12-26T00:05' }, actor);
        expect(await Notification.countDocuments({ event: 'lead.follow_up_reminder' })).toBe(2);
        expect(await Notification.countDocuments({ event: 'lead.follow_up_reminder', state: 'queued' })).toBe(1);
    });
});
