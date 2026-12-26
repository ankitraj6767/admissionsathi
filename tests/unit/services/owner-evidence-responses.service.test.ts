import {describe,it,expect,vi} from 'vitest';
import {Types} from 'mongoose';
const read=vi.hoisted(()=>vi.fn());vi.mock('@/db/repositories/evidence-response.repository',()=>({readPublishedEvidenceResponses:read}));
import {ownerEvidenceResponses} from '@/services/owner-evidence-responses.service';
import {validateProgrammeReferences} from '@/lib/programme-reference-fallback';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
const identity=validateProgrammeReferences([p1,p2,p3])[0]!,programme=identity.programmes[0]!;
const collegeId=new Types.ObjectId(),savedId=new Types.ObjectId(),pid=new Types.ObjectId().toHexString();
const saved={_id:savedId,entityId:collegeId,entityName:identity.institutionName};
const college={_id:collegeId,name:identity.institutionName,slug:'reviewed-college',cityName:identity.city,stateName:identity.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:identity.officialWebsite},dataSourceNote:'Source ('+identity.sourceId+'): '+identity.rankingSource+'. Identity reviewed.',currentProgrammes:[]};
const view={id:String(savedId),available:true,evidenceRequests:{revision:1,entries:[{scope:'programme' as const,programmeId:pid,programmeName:programme.programmeName,topic:'cutoff' as const}]},progressOptions:[{id:pid,name:programme.programmeName,sourceUrl:programme.programmeSourceUrl}]};
describe('owner response projection only for exact current requested scopes',()=>{
 it('batches current matching request and returns only response view; no owner or draft in lookup',async()=>{
  read.mockImplementationOnce(async(scopes)=>new Map([[scopes[0].id,{kind:'source_link',sourceUrl:programme.programmeSourceUrl,reviewedOn:'2026-12-26'}]]));
  const result=await ownerEvidenceResponses([saved],new Map([[String(collegeId),college]]),[view]);
  expect(result?.get(String(savedId))).toEqual([{requestKey:'programme:'+pid+':cutoff',response:{kind:'source_link',sourceUrl:programme.programmeSourceUrl,reviewedOn:'2026-12-26'}}]);
  const args=JSON.stringify(read.mock.calls[0]);expect(args).not.toContain(String(savedId));expect(args).not.toContain('draft');
 });
 it('does not load hidden/stale programme or wrong institution and distinguishes optional response outage',async()=>{
  read.mockResolvedValueOnce(new Map());expect((await ownerEvidenceResponses([saved],new Map([[String(collegeId),college]]),[{...view,progressOptions:[]}]))?.size).toBe(0);
  expect(read).toHaveBeenLastCalledWith([]);
  read.mockRejectedValueOnce(new Error('DB unavailable'));expect(await ownerEvidenceResponses([saved],new Map([[String(collegeId),college]]),[view])).toBeNull();
 });
});
