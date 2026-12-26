import { beforeEach,describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({read:vi.fn(),bulkRead:vi.fn(),create:vi.fn(),write:vi.fn(),bulk:vi.fn()}));
vi.mock('@/db/repositories/admin.repository',async original=>({...await original<Record<string,unknown>>(),findAdminDocById:mocks.read,findAdminMutationDocs:mocks.bulkRead,createAdminDoc:mocks.create,setAdminDocValues:mocks.write,bulkSetAdminDocValues:mocks.bulk}));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { buildResourceSchema,createResourceDoc,updateResourceDoc,restoreResourceDoc,bulkUpdateStatus } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';
import { officialResourceMetadata,validateOfficialResourceCatalogue } from '@/lib/official-resource-reference';
import { preserveOmittedOfficialResourceFields } from '@/lib/admin/official-resource-mutation';
import manifest from '../../../data/verified/official-exam-resource-catalogue.json';
const r=validateOfficialResourceCatalogue(manifest).records[0]!;
const id='0123456789abcdef01234567';
const actor={id,name:'Resource editor',email:'staff@example.invalid',roles:['super_admin'],permissions:resolvePermissions(['super_admin'])};
const draft={_id:id,slug:r.slug,title:r.title,description:r.description,type:'guide',relatedExamName:r.relatedExamName,externalUrl:r.externalUrl,...(r.yearFrom===r.yearTo?{year:r.yearTo}:{}),officialReference:officialResourceMetadata(r),isFree:null,requiresLogin:null,status:'draft',isDeleted:false,updatedAt:new Date('2026-12-26')};
const resource=ADMIN_RESOURCES.resources;
beforeEach(()=>{mocks.read.mockResolvedValue(draft);mocks.bulkRead.mockResolvedValue([draft]);mocks.write.mockResolvedValue(true);mocks.create.mockResolvedValue({_id:id,title:'Ordinary'});mocks.bulk.mockResolvedValue(1);});
describe('guarded generic Resource mutation',()=>{
    it('allows exact individual status-only publication, retaining null flags and atomic exact marker/typed snapshot guard',async()=>{
        const form={status:'published'};
        const parsed=buildResourceSchema(resource,'update').parse(form);
        const data=preserveOmittedOfficialResourceFields('Resource',form,parsed);
        await expect(updateResourceDoc(resource,id,data,actor)).resolves.toMatchObject({id});
        expect(mocks.write.mock.calls[0][2]).toMatchObject({status:'published'});
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('isFree');
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('requiresLogin');
        expect(mocks.write.mock.calls[0][3].guard).toMatchObject({status:'draft',officialReference:draft.officialReference,isFree:null,requiresLogin:null,fileUrl:{$exists:false},$expr:{$and:expect.arrayContaining([{$eq:[{$type:'$officialReference'},'object']},{$eq:[{$type:'$isFree'},'null']},{$eq:[{$type:'$requiresLogin'},'null']}])}});
    });
    it('blocks forged generic marker, source/body or access rewrite, malformed marker publish/restore and staff lacking existing resource.manage',async()=>{
        await expect(createResourceDoc(resource,{title:'Ordinary',slug:'ordinary',type:'guide',officialReference:draft.officialReference},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(updateResourceDoc(resource,id,{isFree:true,contentHtml:'<p>Private</p>'},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(updateResourceDoc(resource,id,{status:'published'},{...actor,permissions:[]})).rejects.toMatchObject({code:'FORBIDDEN'});
        mocks.read.mockResolvedValue({...draft,officialReference:null});
        await expect(updateResourceDoc(resource,id,{status:'published'},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(restoreResourceDoc(resource,id,actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.write).not.toHaveBeenCalled();expect(mocks.create).not.toHaveBeenCalled();
    });
    it('rejects marker bulk publishing, permits safe withdrawal and keeps ordinary resource access controls unchanged',async()=>{
        await expect(bulkUpdateStatus(resource,[id],'published',actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.bulk).not.toHaveBeenCalled();
        await expect(bulkUpdateStatus(resource,[id],'archived',actor)).resolves.toBe(1);
        expect(mocks.bulk.mock.calls[0][3].$or[0]).toMatchObject({_id:id,officialReference:draft.officialReference});
        const ordinary={_id:id,slug:'ordinary',title:'Ordinary',status:'draft',isDeleted:false,isFree:true,requiresLogin:false,updatedAt:draft.updatedAt};
        mocks.read.mockResolvedValue(ordinary);mocks.bulkRead.mockResolvedValue([ordinary]);
        await expect(updateResourceDoc(resource,id,{contentHtml:'<p>Ordinary guide</p>'},actor)).resolves.toMatchObject({id});
        expect(mocks.write.mock.calls[0][3].guard).toMatchObject({officialReference:{$exists:false}});
        await expect(bulkUpdateStatus(resource,[id],'published',actor)).resolves.toBe(1);
    });
});
