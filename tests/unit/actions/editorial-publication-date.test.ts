import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),read:vi.fn(),batch:vi.fn(),create:vi.fn(),write:vi.fn(),bulk:vi.fn(),audit:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermission:mocks.require}));
vi.mock('@/db/repositories/admin.repository',async(load)=>({
    ...(await load<Record<string,unknown>>()),findAdminDocById:mocks.read,findAdminMutationDocs:mocks.batch,createAdminDoc:mocks.create,setAdminDocValues:mocks.write,bulkSetAdminDocValues:mocks.bulk,
}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn(),updateTag:vi.fn(),unstable_cache:<T>(fn:T)=>fn}));
vi.mock('@/services/audit.service',()=>({recordAudit:mocks.audit}));
vi.mock('@/lib/counselling/appointment-dispatch-after',()=>({scheduleAppointmentConfirmationDispatch:vi.fn()}));
import { createResourceAction, updateResourceAction, bulkStatusAction, restoreResourceAction } from '@/actions/admin/crud.actions';
import { updateResourceDoc, bulkUpdateStatus, restoreResourceDoc } from '@/services/admin/crud.service';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { resolvePermissions } from '@/lib/auth/rbac';
const id='507f1f77bcf86cd799439011', actorId='507f1f77bcf86cd799439012', future=new Date('2090-01-01T00:00:00Z'), past=new Date('2020-01-01T00:00:30Z');
const actor={id:actorId,roles:['super_admin'],permissions:resolvePermissions(['super_admin']),name:'Staff',email:'staff@example.invalid'};
const article={title:'Fixture',slug:'fixture',category:'general',contentHtml:'<p>Fixture content</p>',status:'scheduled'};
const news={title:'News fixture',slug:'news-fixture',category:'exam',status:'scheduled',publishDate:future};
const page={title:'Page fixture',slug:'page-fixture',group:'other',contentHtml:'<p>Fixture page</p>',status:'scheduled',publishedAt:future};
beforeEach(()=>{
    mocks.require.mockResolvedValue(actor);mocks.read.mockResolvedValue({_id:id,...article,scheduledFor:future});mocks.batch.mockResolvedValue([{_id:id,...article,scheduledFor:future}]);mocks.create.mockResolvedValue({_id:id,title:'Fixture'});mocks.write.mockResolvedValue(true);mocks.bulk.mockResolvedValue(1);
});
describe('generic editorial action publication date guard',()=>{
    it('blocks future published date and article schedule on create/update/bulk/restore before write or audit',async()=>{
        expect(await createResourceAction('articles',{...article,status:'published',publishedAt:future})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await createResourceAction('articles',{...article,status:'published',scheduledFor:future})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await updateResourceAction('articles',id,{...article,status:'published'})).toMatchObject({ok:false,code:'CONFLICT'});
        await expect(bulkUpdateStatus(ADMIN_RESOURCES.articles,[id],'published',actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(await bulkStatusAction('articles',{ids:[id],status:'published'})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(mocks.batch).toHaveBeenCalledWith(expect.anything(),[id],expect.arrayContaining(['publishedAt','scheduledFor']));
        expect(await createResourceAction('news',{...news,status:'published'})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await createResourceAction('pages',{...page,status:'published'})).toMatchObject({ok:false,code:'CONFLICT'});
        mocks.read.mockResolvedValue({_id:id,...page,status:'published',isDeleted:true});
        await expect(restoreResourceDoc(ADMIN_RESOURCES.pages,id,actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(await restoreResourceAction('pages',id)).toMatchObject({ok:false,code:'CONFLICT'});
        expect(mocks.create).not.toHaveBeenCalled();expect(mocks.write).not.toHaveBeenCalled();expect(mocks.bulk).not.toHaveBeenCalled();expect(mocks.audit).not.toHaveBeenCalled();
    });
    it('allows authorized draft/scheduled editing, due-date publication and exact prior date/schedule CAS',async()=>{
        expect(await createResourceAction('articles',{...article,scheduledFor:future})).toMatchObject({ok:true});
        mocks.read.mockResolvedValue({_id:id,...article,publishedAt:past,scheduledFor:past,updatedAt:past});
        expect(await updateResourceAction('articles',id,{...article,status:'published'})).toMatchObject({ok:true});
        expect(mocks.write).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({status:'published'}),expect.objectContaining({guard:expect.objectContaining({status:'scheduled',publishedAt:past,scheduledFor:past,updatedAt:past})}));
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('publishedAt');
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('scheduledFor');
        mocks.write.mockResolvedValueOnce(false);
        await expect(updateResourceDoc(ADMIN_RESOURCES.articles,id,{status:'published'},actor)).rejects.toMatchObject({code:'STALE'});
    });
    it('preserves publication role guard and never stamps an unchanged undated historic record',async()=>{
        mocks.read.mockResolvedValue({_id:id,...article,status:'published'});
        expect(await updateResourceAction('articles',id,{...article,status:'published',title:'Changed'})).toMatchObject({ok:true});
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('publishedAt');
        mocks.require.mockResolvedValue({...actor,roles:['content_editor'],permissions:['article.create','article.update','article.read']});
        expect(await createResourceAction('articles',{...article,status:'published',publishedAt:past})).toMatchObject({ok:false,code:'FORBIDDEN'});
    });
});
