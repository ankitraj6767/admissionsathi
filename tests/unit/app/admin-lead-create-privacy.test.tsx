import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ guard: vi.fn(), states: vi.fn(), picker: vi.fn(), client: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mocks.guard }));
vi.mock('@/db/repositories/geo.repository', () => ({ listStates: mocks.states }));
vi.mock('@/db/repositories/counsellor.repository', () => ({ listLeadCounsellorOptions: mocks.picker }));
vi.mock('@/components/admin/admin-page-header', () => ({ AdminPageHeader: () => <h1>New lead</h1> }));
vi.mock('@/components/admin/lead-create-form', () => ({ LeadCreateForm: (props: unknown) => { mocks.client(props); return <p>New lead form</p>; } }));
import AdminNewLeadPage from '@/app/admin/leads/new/page';
const actor = { id: 'fixture', roles: ['lead_manager'], permissions: ['lead.create'], name: 'Staff', email: 'staff@example.invalid' };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.guard.mockResolvedValue(actor);
    mocks.states.mockResolvedValue([{ _id: 'state-1', name: 'State' }]);
    mocks.picker.mockResolvedValue([{ _id: 'counsellor-1', name: 'Counsellor', activeLeadCount: 5, isAcceptingLeads: true, email: 'private@example.invalid', meetingLinkTemplate: 'private' }]);
});
const render = async () => renderToStaticMarkup(await AdminNewLeadPage());
describe('new lead assignment picker least privilege', () => {
    it('does not read either options or states before the page guard', async () => {
        mocks.guard.mockRejectedValueOnce(new Error('Forbidden'));
        await expect(render()).rejects.toThrow('Forbidden');
        expect(mocks.picker).not.toHaveBeenCalled();
        expect(mocks.states).not.toHaveBeenCalled();
        expect(mocks.client).not.toHaveBeenCalled();
    });
    it('never queries or serializes hidden counsellor workload options without lead.assign', async () => {
        expect(await render()).toContain('New lead form');
        expect(mocks.guard).toHaveBeenCalledExactlyOnceWith('lead.create');
        expect(mocks.picker).not.toHaveBeenCalled();
        expect(mocks.client).toHaveBeenCalledWith({ counsellors: [], states: [{ id: 'state-1', name: 'State' }], canAssign: false });
    });
    it('authorized assignment preserves only the fields displayed by the new-lead form', async () => {
        mocks.guard.mockResolvedValueOnce({ ...actor, permissions: ['lead.create', 'lead.assign'] });
        await render();
        expect(mocks.picker).toHaveBeenCalledExactlyOnceWith();
        expect(mocks.client).toHaveBeenCalledWith({ counsellors: [{ id: 'counsellor-1', name: 'Counsellor', activeLeadCount: 5 }], states: [{ id: 'state-1', name: 'State' }], canAssign: true });
    });
});
