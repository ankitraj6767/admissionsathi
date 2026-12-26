import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({read:vi.fn(),assignable:vi.fn(),load:vi.fn(),update:vi.fn(),bulk:vi.fn(),create:vi.fn(),activity:vi.fn(),queue:vi.fn(),audit:vi.fn()}));
vi.mock('@/db/repositories/lead.repository',async original=>({...await original<Record<string,unknown>>(),getLeadById:mock.read,updateLead:mock.update,bulkUpdateLeads:mock.bulk,createLead:mock.create,addLeadActivity:mock.activity}));
vi.mock('@/db/repositories/counsellor.repository',async original=>({...await original<Record<string,unknown>>(),getAssignableCounsellorById:mock.assignable,incrementCounsellorLoad:mock.load}));
vi.mock('@/services/audit.service',()=>({recordAudit:mock.audit,recordRequiredAudit:vi.fn()}));
vi.mock('@/services/notification.service',()=>({queueNotification:mock.queue}));
import { applyBulkLeadUpdate,applyLeadWorkflow,createLeadManually } from '@/services/admin/lead-admin.service';
import type { SessionActor } from '@/lib/auth/rbac';
const id='0123456789abcdef01234567',old='0123456789abcdef01234568',target='0123456789abcdef01234569';
const actor:SessionActor={id,name:'Editor',email:'editor@example.invalid',roles:['support_agent'],permissions:['lead.read','lead.update','lead.create','lead.assign','counselling.read']};
beforeEach(()=>{
    mock.read.mockResolvedValue({_id:id,name:'Lead',reference:'TEST',phone:'fixture',status:'new',priority:'medium',assignedTo:old,assignedToName:'Historical'});
    mock.assignable.mockResolvedValue(null);
});
describe('dedicated staff lead assignment boundary',()=>{
    it('rejects unavailable target in single, bulk and manual create before any mutation/counter/notification',async()=>{
        await expect(applyLeadWorkflow({id,assignedTo:target},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(applyBulkLeadUpdate({ids:[id],assignedTo:target},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(createLeadManually({name:'Lead',phone:'9876500000',source:'admin_manual',priority:'medium',assignedTo:target},actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mock.update).not.toHaveBeenCalled();expect(mock.bulk).not.toHaveBeenCalled();expect(mock.create).not.toHaveBeenCalled();
        expect(mock.load).not.toHaveBeenCalled();expect(mock.queue).not.toHaveBeenCalled();expect(mock.activity).not.toHaveBeenCalled();
    });
    it('does not turn historical unchanged assignment into a fresh eligibility check',async()=>{
        await applyLeadWorkflow({id,assignedTo:old},actor);
        expect(mock.assignable).not.toHaveBeenCalled();expect(mock.load).not.toHaveBeenCalled();
    });
});
