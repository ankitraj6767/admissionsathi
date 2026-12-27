import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({guard:vi.fn(),detail:vi.fn(),audit:vi.fn(),workflow:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mock.guard}));
vi.mock('@/services/admin/lead-admin.service',()=>({getLeadDetailData:mock.detail}));
vi.mock('@/services/audit.service',()=>({getEntityAuditTrail:mock.audit}));
vi.mock('@/components/admin/lead-workflow-form',()=>({LeadWorkflowForm:(props:unknown)=>{mock.workflow(props);return <p>Workflow editor</p>}}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...rest}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...rest}>{children}</a>}));
vi.mock('next/navigation',()=>({notFound:()=>{throw new Error('Not found')}}));
import AdminLeadDetailPage,{metadata} from '@/app/admin/leads/[id]/page';
import * as route from '@/app/admin/leads/[id]/page';
const id='507f1f77bcf86cd799439011';
const lead={_id:id,reference:'AS-SYNTHETIC',name:'Synthetic private student',phone:'0000000000',source:'homepage_counselling_form',status:'new',priority:'medium',assignedTo:'507f1f77bcf86cd799439012',assignedToName:'Fixture counsellor',createdAt:new Date()};
const actor={id:'fixture-staff',name:'Fixture staff',email:'fixture@example.invalid',roles:['lead_manager'],permissions:['lead.read','lead.update','lead.assign']};
beforeEach(()=>{vi.resetAllMocks();mock.guard.mockResolvedValue(actor);mock.detail.mockResolvedValue({lead,activities:[],counsellors:[]});mock.audit.mockResolvedValue([])});
const render=async()=>renderToStaticMarkup(await AdminLeadDetailPage({params:Promise.resolve({id})}));
describe('lead detail private route metadata',()=>{
    it('generic noindex static metadata contains no student name/reference and cannot perform a record lookup',()=>{
        expect(metadata).toEqual({title:'Lead detail',robots:{index:false,follow:false}});
        expect('generateMetadata' in route).toBe(false);
        expect(mock.detail).not.toHaveBeenCalled();
        expect(mock.guard).not.toHaveBeenCalled();
    });
    it('auth guard blocks all detail and audit reads before authorization',async()=>{
        mock.guard.mockRejectedValueOnce(new Error('Forbidden'));
        await expect(render()).rejects.toThrow('Forbidden');
        expect(mock.detail).not.toHaveBeenCalled();
        expect(mock.audit).not.toHaveBeenCalled();
    });
    it('authorized content keeps identifying heading and one detail call with actor, same assignment capability',async()=>{
        const html=await render();
        expect(mock.guard).toHaveBeenCalledExactlyOnceWith('lead.read');
        expect(mock.detail).toHaveBeenCalledExactlyOnceWith(actor,id);
        expect(html).toContain('Synthetic private student');
        expect(html).toContain('Workflow editor');
        expect(mock.workflow).toHaveBeenCalledWith(expect.objectContaining({canAssign:true,lead:expect.objectContaining({assignedTo:lead.assignedTo})}));
        expect(mock.audit).not.toHaveBeenCalled();
    });
    it('update-only actor does not transmit a hidden assignment ID or options to the workflow client',async()=>{
        const updateOnly={...actor,permissions:['lead.read','lead.update']};
        mock.guard.mockResolvedValue(updateOnly);
        await render();
        expect(mock.detail).toHaveBeenCalledExactlyOnceWith(updateOnly,id);
        expect(mock.workflow).toHaveBeenCalledWith(expect.objectContaining({canAssign:false,counsellors:[],lead:expect.objectContaining({assignedTo:undefined})}));
    });
});
