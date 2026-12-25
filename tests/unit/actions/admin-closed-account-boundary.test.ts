import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),read:vi.fn(),batch:vi.fn(),write:vi.fn(),bulk:vi.fn(),audit:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermission:mocks.require}));
vi.mock('@/db/repositories/admin.repository',async(load)=>({
    ...(await load<Record<string,unknown>>()),findAdminDocById:mocks.read,findAdminMutationDocs:mocks.batch,setAdminDocValues:mocks.write,bulkSetAdminDocValues:mocks.bulk,
}));
vi.mock('@/db/repositories/live-access.repository',()=>({readLiveRolePermissions:vi.fn(async()=>[])}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn(),updateTag:vi.fn(),unstable_cache:<T>(fn:T)=>fn}));
vi.mock('@/services/audit.service',()=>({recordAudit:mocks.audit}));
vi.mock('@/lib/counselling/appointment-dispatch-after',()=>({scheduleAppointmentConfirmationDispatch:vi.fn()}));
import { restoreResourceAction, updateResourceAction, bulkStatusAction } from '@/actions/admin/crud.actions';
import { restoreResourceDoc, updateResourceDoc, bulkUpdateStatus, deleteResourceDoc } from '@/services/admin/crud.service';
import { resolvePermissions, AuthorizationError } from '@/lib/auth/rbac';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
const id='507f1f77bcf86cd799439011', actorId='507f1f77bcf86cd799439012';
const actor={id:actorId,roles:['super_admin'],permissions:resolvePermissions(['super_admin']),name:'Staff',email:'staff@example.invalid'};
const ordinary={_id:id,name:'Student',email:'student@example.invalid',roles:['student'],extraPermissions:[],deniedPermissions:[],status:'suspended',isDeleted:true,updatedAt:new Date('2026-01-01'),credentialVersion:3};
const legacy={...ordinary,email:`deleted-${id}@deleted.invalid`,name:'Deleted user',roles:[]};
const marked={...ordinary,selfClosedAt:new Date('2026-01-01')};
beforeEach(()=>{
    mocks.require.mockResolvedValue(actor);
    mocks.read.mockResolvedValue(ordinary);
    mocks.batch.mockResolvedValue([ordinary]);
    mocks.write.mockResolvedValue(true);
    mocks.bulk.mockResolvedValue(1);
});
describe('closed historical account mutation boundary',()=>{
    it('rejects both legacy and explicitly marked closure, even for a super-admin',async()=>{
        for(const row of [legacy,marked,{...legacy,isDeleted:false,status:'active'}]) {
            mocks.read.mockResolvedValue(row);mocks.batch.mockResolvedValue([row]);
            await expect(restoreResourceDoc(ADMIN_RESOURCES.users,id,actor)).rejects.toMatchObject({code:'FORBIDDEN'});
            await expect(updateResourceDoc(ADMIN_RESOURCES.users,id,{email:'different@example.invalid',status:'active',roles:['student']},actor)).rejects.toMatchObject({code:'FORBIDDEN'});
            await expect(deleteResourceDoc(ADMIN_RESOURCES.users,id,actor)).rejects.toMatchObject({code:'FORBIDDEN'});
            await expect(bulkUpdateStatus(ADMIN_RESOURCES.users,[id],'active',actor)).rejects.toMatchObject({code:'FORBIDDEN'});
            expect(await restoreResourceAction('users',id)).toMatchObject({ok:false,code:'FORBIDDEN'});
            expect(await updateResourceAction('users',id,{name:'Other',email:'different@example.invalid',status:'active',roles:['student']})).toMatchObject({ok:false,code:'FORBIDDEN'});
            expect(await bulkStatusAction('users',{ids:[id],status:'active'})).toMatchObject({ok:false,code:'FORBIDDEN'});
        }
        expect(mocks.write).not.toHaveBeenCalled();expect(mocks.bulk).not.toHaveBeenCalled();expect(mocks.audit).not.toHaveBeenCalled();
    });
    it('keeps ordinary admin archive restoration and active-state changes, guarding against a simultaneous closure',async()=>{
        expect(await restoreResourceAction('users',id)).toMatchObject({ok:true});
        expect(mocks.read).toHaveBeenCalledWith(expect.anything(),id,true);
        expect(mocks.write).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({isDeleted:false,deletedAt:null}),expect.objectContaining({guard:expect.objectContaining({email:ordinary.email,roles:['student'],isDeleted:true,selfClosedAt:{$exists:false},status:'suspended'})}));
        mocks.read.mockResolvedValue({...ordinary,isDeleted:false});mocks.batch.mockResolvedValue([{...ordinary,isDeleted:false}]);
        await expect(updateResourceDoc(ADMIN_RESOURCES.users,id,{status:'active'},actor)).resolves.toMatchObject({id});
        await expect(bulkUpdateStatus(ADMIN_RESOURCES.users,[id],'active',actor)).resolves.toBe(1);
        expect(mocks.bulk).toHaveBeenCalledWith(expect.anything(),[id],expect.objectContaining({status:'active'}),expect.objectContaining({$or:[expect.objectContaining({selfClosedAt:{$exists:false},email:ordinary.email,isDeleted:false})]}));
        mocks.write.mockResolvedValueOnce(false);
        await expect(updateResourceDoc(ADMIN_RESOURCES.users,id,{status:'active'},actor)).rejects.toMatchObject({code:'STALE'});
    });
    it('refuses a mixed bulk selection before any write and keeps direct permission boundary',async()=>{
        const other={...ordinary,_id:actorId,isDeleted:false};
        mocks.batch.mockResolvedValue([other,marked]);
        await expect(bulkUpdateStatus(ADMIN_RESOURCES.users,[actorId,id],'active',actor)).rejects.toMatchObject({code:'FORBIDDEN'});
        expect(mocks.bulk).not.toHaveBeenCalled();
        mocks.require.mockRejectedValueOnce(new AuthorizationError());
        expect(await restoreResourceAction('users',id)).toMatchObject({ok:false,code:'FORBIDDEN'});
        expect(mocks.read).not.toHaveBeenCalled();
    });
});
