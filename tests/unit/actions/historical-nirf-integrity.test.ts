import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),read:vi.fn(),batch:vi.fn(),create:vi.fn(),write:vi.fn(),bulk:vi.fn(),remove:vi.fn(),audit:vi.fn(),ref:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermission:mocks.require}));
vi.mock('@/db/repositories/admin.repository',async(load)=>({
    ...(await load<Record<string,unknown>>()),findAdminDocById:mocks.read,findAdminMutationDocs:mocks.batch,createAdminDoc:mocks.create,setAdminDocValues:mocks.write,bulkSetAdminDocValues:mocks.bulk,deleteAdminDoc:mocks.remove,findAdminFieldValue:mocks.ref,
}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn(),updateTag:vi.fn(),unstable_cache:<T>(fn:T)=>fn}));
vi.mock('@/services/audit.service',()=>({recordAudit:mocks.audit}));
vi.mock('@/lib/counselling/appointment-dispatch-after',()=>({scheduleAppointmentConfirmationDispatch:vi.fn()}));
import { createResourceAction, updateResourceAction, deleteResourceAction, bulkStatusAction } from '@/actions/admin/crud.actions';
import { updateResourceDoc, deleteResourceDoc, bulkUpdateStatus } from '@/services/admin/crud.service';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { resolvePermissions } from '@/lib/auth/rbac';
import { REVIEWED_COHORTS, expectedImportId } from '@/lib/admin/import-review';
const row=REVIEWED_COHORTS[0].institutions[0], id=expectedImportId('college:'+row.sourceId), rankId=expectedImportId('ranking:'+row.sourceId+':'+row.rankingYear);
const actor={id:'507f1f77bcf86cd799439012',roles:['super_admin'],permissions:resolvePermissions(['super_admin']),name:'Staff',email:'staff@example.invalid'};
const manualId='507f1f77bcf86cd799439011', note='Source ('+row.sourceId+'): '+row.rankingSource+'.';
const college={_id:id,name:row.name,slug:'fixture-college',dataSourceNote:note,ranking:{nirfCategory:row.rank,nirfCategoryName:row.category,year:row.rankingYear},ownership:row.ownership,status:'published',contact:{website:row.website},updatedAt:new Date('2026-01-01')};
const ranking={_id:rankId,publisher:'NIRF',year:row.rankingYear,categoryName:row.category,college:id,collegeName:row.name,rank:row.rank,score:row.score,sourceUrl:row.rankingSource,status:'active'};
const evidence={sourceRetrievedAt:new Date('2026-01-01'),sourceNote:'Reviewed exact table and institution entry.'};
beforeEach(()=>{
    mocks.require.mockResolvedValue(actor);mocks.read.mockResolvedValue(college);mocks.batch.mockResolvedValue([ranking]);mocks.create.mockResolvedValue({_id:rankId,collegeName:row.name});mocks.write.mockResolvedValue(true);mocks.bulk.mockResolvedValue(1);mocks.ref.mockResolvedValue(row.name);
});
describe('direct historical NIRF CRUD/action protections',()=>{
    it('rejects imported summary or note edits and explicit clears before any write, while ordinary metadata preserves source',async()=>{
        const form={slug:college.slug,status:'published'};
        for(const patch of [{'ranking.nirfCategory':row.rank+1},{'ranking.nirfCategory':''},{dataSourceNote:''},{name:'New institute'}]){
            expect(await updateResourceAction('colleges',id,{...form,...patch})).toMatchObject({ok:false,code:'CONFLICT'});
        }
        await expect(updateResourceDoc(ADMIN_RESOURCES.colleges,id,{'ranking.nirfCategory':row.rank+1},actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.write).not.toHaveBeenCalled();expect(mocks.audit).not.toHaveBeenCalled();
        expect(await updateResourceAction('colleges',id,{...form,description:'Updated editorial metadata'})).toMatchObject({ok:true});
        const [, ,payload,options]=mocks.write.mock.calls[0];
        expect(payload).not.toHaveProperty('ranking.nirfCategory');expect(payload).not.toHaveProperty('dataSourceNote');
        expect(options.guard).toMatchObject({'ranking.nirfCategory':row.rank,'ranking.year':row.rankingYear,dataSourceNote:note,name:row.name,'contact.website':row.website});
        mocks.write.mockResolvedValueOnce(false);
        await expect(updateResourceDoc(ADMIN_RESOURCES.colleges,id,{description:'Later edit'},actor)).rejects.toMatchObject({code:'STALE'});
    });
    it('retains manual rank management and protects omitted values',async()=>{
        mocks.read.mockResolvedValue({...college,_id:manualId,dataSourceNote:'Manual record'});
        expect(await updateResourceAction('colleges',manualId,{slug:college.slug,status:'published','ranking.nirfCategory':row.rank+2})).toMatchObject({ok:true});
        expect(mocks.write).toHaveBeenCalledWith(expect.anything(),manualId,expect.objectContaining({'ranking.nirfCategory':row.rank+2}),expect.objectContaining({guard:expect.objectContaining({'ranking.nirfCategory':row.rank,dataSourceNote:'Manual record'})}));
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('dataSourceNote');
    });
    it('denies competing or corrupted canonical rank operations and allows evidence-only updates or exact correction',async()=>{
        mocks.read.mockResolvedValue(ranking);
        expect(await updateResourceAction('rankings',rankId,{rank:row.rank+1,status:'active',...evidence})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await deleteResourceAction('rankings',rankId)).toMatchObject({ok:false,code:'CONFLICT'});
        await expect(deleteResourceDoc(ADMIN_RESOURCES.rankings,rankId,actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(await bulkStatusAction('rankings',{ids:[rankId],status:'inactive'})).toMatchObject({ok:false,code:'CONFLICT'});
        await expect(bulkUpdateStatus(ADMIN_RESOURCES.rankings,[rankId],'archived',actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(await createResourceAction('rankings',{...ranking,...evidence})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(mocks.write).not.toHaveBeenCalled();expect(mocks.bulk).not.toHaveBeenCalled();expect(mocks.remove).not.toHaveBeenCalled();expect(mocks.create).not.toHaveBeenCalled();
        expect(await updateResourceAction('rankings',rankId,evidence)).toMatchObject({ok:true});
        mocks.read.mockResolvedValue({...ranking,rank:row.rank+1});
        await expect(updateResourceDoc(ADMIN_RESOURCES.rankings,rankId,{rank:row.rank,...evidence},actor)).resolves.toMatchObject({id:rankId});
        expect(mocks.write).toHaveBeenLastCalledWith(expect.anything(),rankId,expect.objectContaining({rank:row.rank}),expect.objectContaining({guard:expect.objectContaining({rank:row.rank+1,sourceUrl:row.rankingSource,year:row.rankingYear})}));
        expect(await createResourceAction('rankings',{...ranking,year:row.rankingYear+1,...evidence})).toMatchObject({ok:true});
    });
});
