import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),read:vi.fn(),batch:vi.fn(),write:vi.fn(),bulk:vi.fn(),audit:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermission:mocks.require}));
vi.mock('@/db/repositories/admin.repository',async(load)=>({
    ...(await load<Record<string,unknown>>()),findAdminDocById:mocks.read,findAdminMutationDocs:mocks.batch,setAdminDocValues:mocks.write,bulkSetAdminDocValues:mocks.bulk,
}));
vi.mock('@/db/repositories/live-access.repository',()=>({readLiveRolePermissions:vi.fn(async()=>[{key:'content_editor',permissions:['article.read','article.publish']}])}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn(),updateTag:vi.fn(),unstable_cache:<T>(fn:T)=>fn}));
vi.mock('@/services/audit.service',()=>({recordAudit:mocks.audit}));
vi.mock('@/lib/counselling/appointment-dispatch-after',()=>({scheduleAppointmentConfirmationDispatch:vi.fn()}));
import { restoreResourceAction, updateResourceAction, bulkStatusAction, deleteResourceAction } from '@/actions/admin/crud.actions';
import { restoreResourceDoc, updateResourceDoc, bulkUpdateStatus, deleteResourceDoc } from '@/services/admin/crud.service';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
const id='507f1f77bcf86cd799439011', actorId='507f1f77bcf86cd799439012';
const actor={id:actorId,roles:['admin'],permissions:['users.manage'],name:'Staff',email:'staff@example.invalid'};
const target={_id:id,name:'Editor',email:'editor@example.invalid',roles:['content_editor'],extraPermissions:[],deniedPermissions:[],status:'active',isDeleted:false,updatedAt:new Date('2026-01-01')};
const form={name:target.name,email:target.email,roles:target.roles,status:target.status};
beforeEach(()=>{
    mocks.require.mockResolvedValue(actor);mocks.read.mockResolvedValue(target);mocks.batch.mockResolvedValue([target]);mocks.write.mockResolvedValue(true);mocks.bulk.mockResolvedValue(1);
});
describe('direct admin User service/action access-state guard',()=>{
    it('denies users.manage-only privileged deactivation, activation, deletion and restore before any write/audit',async()=>{
        await expect(updateResourceDoc(ADMIN_RESOURCES.users,id,{status:'suspended'},actor)).rejects.toMatchObject({code:'FORBIDDEN'});
        await expect(deleteResourceDoc(ADMIN_RESOURCES.users,id,actor)).rejects.toMatchObject({code:'FORBIDDEN'});
        expect(await updateResourceAction('users',id,{...form,status:'suspended'})).toMatchObject({ok:false,code:'FORBIDDEN'});
        expect(await deleteResourceAction('users',id)).toMatchObject({ok:false,code:'FORBIDDEN'});
        await expect(bulkUpdateStatus(ADMIN_RESOURCES.users,[id],'suspended',actor)).rejects.toMatchObject({code:'FORBIDDEN'});
        expect(await bulkStatusAction('users',{ids:[id],status:'suspended'})).toMatchObject({ok:false,code:'FORBIDDEN'});
        mocks.read.mockResolvedValue({...target,status:'suspended',isDeleted:true});
        await expect(restoreResourceDoc(ADMIN_RESOURCES.users,id,actor)).rejects.toMatchObject({code:'FORBIDDEN'});
        expect(await restoreResourceAction('users',id)).toMatchObject({ok:false,code:'FORBIDDEN'});
        mocks.read.mockResolvedValue({...target,status:'suspended'});
        expect(await updateResourceAction('users',id,{...form,status:'active'})).toMatchObject({ok:false,code:'FORBIDDEN'});
        expect(mocks.write).not.toHaveBeenCalled();expect(mocks.bulk).not.toHaveBeenCalled();expect(mocks.audit).not.toHaveBeenCalled();
    });
    it('allows same-status metadata, but denies delegated out-of-scope target access and identity changes',async()=>{
        expect(await updateResourceAction('users',id,{...form,name:'Display'})).toMatchObject({ok:true});
        const partial={...actor,permissions:['users.manage','roles.manage','article.read']};
        mocks.require.mockResolvedValue(partial);
        expect(await updateResourceAction('users',id,{...form,roles:['student']})).toMatchObject({ok:false,code:'FORBIDDEN'});
        expect(await updateResourceAction('users',id,{...form,email:'different@example.invalid'})).toMatchObject({ok:false,code:'FORBIDDEN'});
        expect(await updateResourceAction('users',id,{...form,status:'suspended'})).toMatchObject({ok:false,code:'FORBIDDEN'});
        expect(mocks.write).toHaveBeenCalledTimes(1);expect(mocks.audit).toHaveBeenCalledTimes(1);
    });
    it('allows in-scope manager and ordinary student status updates with exact previous access CAS',async()=>{
        const allowed={...actor,permissions:['users.manage','roles.manage','article.read','article.publish']};
        mocks.require.mockResolvedValue(allowed);
        expect(await updateResourceAction('users',id,{...form,status:'suspended'})).toMatchObject({ok:true});
        expect(mocks.write).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({status:'suspended'}),expect.objectContaining({guard:expect.objectContaining({status:'active',roles:['content_editor'],email:target.email,isDeleted:false,selfClosedAt:{$exists:false},updatedAt:target.updatedAt})}));
        mocks.write.mockResolvedValueOnce(false);
        await expect(updateResourceDoc(ADMIN_RESOURCES.users,id,{status:'suspended'},allowed)).rejects.toMatchObject({code:'STALE'});
        mocks.read.mockResolvedValue({...target,roles:['student']});
        mocks.require.mockResolvedValue(actor);
        expect(await updateResourceAction('users',id,{...form,roles:['student'],status:'suspended'})).toMatchObject({ok:true});
    });
});
