import {beforeEach,expect,it,vi} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const mocks=vi.hoisted(()=>({require:vi.fn(),read:vi.fn(),batch:vi.fn(),create:vi.fn(),write:vi.fn(),bulk:vi.fn(),audit:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermission:mocks.require}));
vi.mock('@/db/repositories/admin.repository',async(load)=>({...(await load<Record<string,unknown>>()),findAdminDocById:mocks.read,findAdminMutationDocs:mocks.batch,createAdminDoc:mocks.create,setAdminDocValues:mocks.write,bulkSetAdminDocValues:mocks.bulk}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn(),updateTag:vi.fn(),unstable_cache:<T>(fn:T)=>fn}));
vi.mock('@/services/audit.service',()=>({recordAudit:mocks.audit}));
vi.mock('@/lib/counselling/appointment-dispatch-after',()=>({scheduleAppointmentConfirmationDispatch:vi.fn()}));
import {createResourceAction,updateResourceAction,bulkStatusAction,restoreResourceAction,deleteResourceAction} from '@/actions/admin/crud.actions';
import {updateResourceDoc,bulkUpdateStatus} from '@/services/admin/crud.service';
import {ADMIN_RESOURCES} from '@/config/admin-resources';
import {resolvePermissions} from '@/lib/auth/rbac';
import {Exam} from '@/db/models/exam.model';
import {isReviewedExamSourceIdentityDraft} from '@/lib/exam-source-identity-provenance';
import pins from '../../../data/verified/exam-source-identity-pilot13-pins.json';
const hash=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex');
const sorted=(v:unknown):unknown=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)])):v;
const digest=(v:unknown)=>hash(JSON.stringify(sorted(v)));
const norm=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
function fixture(slug:string){
 for(let cohort=1;cohort<=46;cohort++){
  const bytes=readFileSync(new URL('../../../data/verified/exam-identities-cohort-'+cohort+'.json',import.meta.url));
  const manifest=JSON.parse(bytes.toString('utf8'));
  const r=manifest.exams.find((v:{slug:string})=>v.slug===slug);if(!r)continue;
  const marker={schemaVersion:1,sourceFamilySlug:r.slug,sourceCohort:cohort,sourceManifestSha256:hash(bytes),sourceRowSha256:digest(r),reviewedOn:manifest.reviewedOn,edition:r.examYear,issuerIdentityUrl:r.identitySource,issuerWebsite:r.officialWebsite,aliases:r.aliases,normalizedIdentityKeys:[...new Set([r.slug,r.name,r.shortName,...r.aliases].map(norm))].sort()};
  return {_id:hash('exam-cohort-'+cohort+'|'+slug).slice(0,24),name:r.name,shortName:r.shortName,slug:r.slug,conductingBody:r.conductingBody,level:r.level,category:r.category,mode:r.mode,officialWebsite:r.officialWebsite,examYear:r.examYear,slugHistory:[],sourceIdentityDraft:{...marker,provenanceDigest:digest(marker)},status:'in_review',isDeleted:false,updatedAt:new Date('2026-12-28')};
 }
 throw Error('Missing reviewed fixture');
}
const record=fixture('cmat'),id=record._id,resource=ADMIN_RESOURCES.exams;
const actor={id:'507f1f77bcf86cd799439012',roles:['super_admin'],permissions:resolvePermissions(['super_admin']),name:'Staff',email:'staff@example.invalid'};
beforeEach(()=>{mocks.require.mockResolvedValue(actor);mocks.read.mockResolvedValue(record);mocks.batch.mockResolvedValue([record]);mocks.create.mockResolvedValue({_id:id,shortName:'Fixture'});mocks.write.mockResolvedValue(true);mocks.bulk.mockResolvedValue(1);});
it('all exact 13 source marker pins validate only their own deterministic identity and no public status',()=>{
 for(const p of pins.rows){const r=fixture(p.slug);expect(r._id).toBe(p.expectedExamId);expect(isReviewedExamSourceIdentityDraft(r.sourceIdentityDraft)).toBe(true);expect(new Exam(r).validateSync()).toBeUndefined();expect(new Exam({...r,status:'published'}).validateSync()).toBeTruthy();}
});
it('rejects forged action marker input before schema stripping and source public promotion through update/bulk',async()=>{
 for(const patch of [{sourceIdentityDraft:null},{'sourceIdentityDraft.aliases.0':'wrong'}]){
  expect(await createResourceAction('exams',patch)).toMatchObject({ok:false,code:'CONFLICT'});
  expect(await updateResourceAction('exams',id,patch)).toMatchObject({ok:false,code:'CONFLICT'});
 }
 const {sourceIdentityDraft:_,_id:__,slugHistory:___,isDeleted:____,updatedAt:_____,...values}=record;
 expect(await updateResourceAction('exams',id,{...values,status:'published'})).toMatchObject({ok:false,code:'CONFLICT'});
 expect(await bulkStatusAction('exams',{ids:[id],status:'scheduled'})).toMatchObject({ok:false,code:'CONFLICT'});
 expect(mocks.create).not.toHaveBeenCalled();expect(mocks.write).not.toHaveBeenCalled();expect(mocks.bulk).not.toHaveBeenCalled();expect(mocks.audit).not.toHaveBeenCalled();
});
it('same-millisecond CAS covers exact marker presence/type, source tuple and publication status before safe editorial write',async()=>{
 await expect(updateResourceDoc(resource,id,{overviewHtml:'<p>Note</p>'},actor)).resolves.toMatchObject({id});
 const guard=mocks.write.mock.calls[0][3].guard;
 expect(guard).toMatchObject({sourceIdentityDraft:record.sourceIdentityDraft,name:record.name,shortName:record.shortName,slug:record.slug,slugHistory:[],mode:record.mode,examYear:record.examYear,publishedAt:{$exists:false},status:'in_review',isDeleted:false,updatedAt:record.updatedAt,$expr:{$eq:[{$type:'$sourceIdentityDraft'},'object']}});
 mocks.write.mockResolvedValueOnce(false);
 await expect(updateResourceDoc(resource,id,{overviewHtml:'<p>Stale</p>'},actor)).rejects.toMatchObject({code:'STALE'});
 expect(await bulkUpdateStatus(resource,[id],'archived',actor)).toBe(1);
 expect(mocks.batch).toHaveBeenCalledWith(expect.anything(),[id],expect.arrayContaining(['sourceIdentityDraft','slugHistory','mode','name','publishedAt']));
 expect(mocks.bulk.mock.calls[0][3].$or[0]).toMatchObject({_id:id,sourceIdentityDraft:record.sourceIdentityDraft,$expr:{$eq:[{$type:'$sourceIdentityDraft'},'object']}});
 const {sourceIdentityDraft:_,...ordinary}=record;mocks.read.mockResolvedValue({...ordinary,slug:'ordinary'});
 await expect(updateResourceDoc(resource,id,{overviewHtml:'<p>Legacy</p>'},actor)).resolves.toMatchObject({id});
 expect(mocks.write.mock.calls[2][3].guard).toMatchObject({sourceIdentityDraft:{$exists:false}});
});
it('soft-delete action retains marker; malformed null marker exact-type CAS and restore denial',async()=>{
 const corrupt={...record,sourceIdentityDraft:null};mocks.read.mockResolvedValue(corrupt);mocks.batch.mockResolvedValue([corrupt]);
 expect(await restoreResourceAction('exams',id)).toMatchObject({ok:false,code:'CONFLICT'});
 expect(await deleteResourceAction('exams',id)).toMatchObject({ok:true});
 expect(mocks.write.mock.calls[0][2]).toMatchObject({isDeleted:true,status:'archived'});expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('sourceIdentityDraft');
 expect(mocks.write.mock.calls[0][3].guard).toMatchObject({sourceIdentityDraft:null,$expr:{$eq:[{$type:'$sourceIdentityDraft'},'null']}});
});
