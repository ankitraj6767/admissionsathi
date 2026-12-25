import { describe, expect, it, vi } from 'vitest';
vi.mock('@/services/admin/crud.service', () => ({ getReferenceOptions: vi.fn().mockResolvedValue([]) }));
vi.mock('@/components/admin/resource-form', () => ({ ResourceForm: () => null }));
import { ResourceFormLoader } from '@/components/admin/resource-form-loader';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
const actor = { id:'fixture',name:'Staff',email:'staff@example.invalid',roles:['support_agent'],permissions:['counselling.read','counselling.manage'] };
const initialValues = { studentName:'Fixture',phone:'9876500000',email:'fixture@example.invalid',courseInterest:'Course',status:'requested', source:'website',idempotencyKey:'private-key',user:'private-user',reservationRevision:'private-revision' };
describe('booking editor submitted fields',()=>{
    it('marks original student submission read-only and does not serialize private booking metadata',async()=>{
        const element = await ResourceFormLoader({resource:ADMIN_RESOURCES.counselling,actor,mode:'edit',docId:'fixture',initialValues,canDelete:false});
        const props = element.props;
        for(const field of ['studentName','phone','email','courseInterest']) {
            expect(props.resource.fields.find((item:{name:string})=>item.name===field)).toMatchObject({readOnly:true,required:false});
        }
        expect(props.initialValues).toMatchObject({studentName:'Fixture',phone:'9876500000'});
        expect(JSON.stringify(props)).not.toMatch(/private-key|private-user|private-revision|idempotencyKey|reservationRevision/);
    });
    it('preserves manually entered booking correction capability and creation',async()=>{
        for (const mode of ['edit','create'] as const) {
            const element=await ResourceFormLoader({resource:ADMIN_RESOURCES.counselling,actor,mode,docId:'fixture',initialValues:{...initialValues,source:'admin_manual'},canDelete:false});
            expect(element.props.resource.fields.find((field:{name:string})=>field.name==='studentName')?.readOnly).not.toBe(true);
        }
    });
});
