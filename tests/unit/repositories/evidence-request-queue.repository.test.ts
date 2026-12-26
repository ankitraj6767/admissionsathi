import {describe,it,expect,vi} from 'vitest';
import {Types} from 'mongoose';
import {evidenceQueuePipeline,readCollegeEvidenceRequestQueue,EVIDENCE_QUEUE_LIMIT} from '@/db/repositories/evidence-request-queue.repository';
import {EVIDENCE_REQUEST_INDEX,EVIDENCE_REQUEST_PARTIAL} from '@/lib/evidence-requests';
const m=vi.hoisted(()=>({find:vi.fn(),aggregate:vi.fn(),hint:vi.fn(),query:vi.fn(),connection:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:m.connection}));
vi.mock('@/db/models/system.model',()=>({SavedItem:{aggregate:m.aggregate}}));
vi.mock('@/db/models/college.model',()=>({College:{findOne:m.find},CollegeCourse:{collection:{name:'collegecourses'}}}));
vi.mock('@/db/models/course.model',()=>({Course:{collection:{name:'courses'}}}));
describe('bounded aggregate-only admin evidence queue',()=>{
 it('starts with exact college index predicate, groups scope/topic only, withholds owner IDs and non-public programme rows',()=>{
  const id=new Types.ObjectId();const pipeline=evidenceQueuePipeline(id,'College','college');
  expect(pipeline[0]).toEqual({$match:{entityType:'college',entityId:id,...EVIDENCE_REQUEST_PARTIAL}});
  expect(pipeline.at(-1)).toMatchObject({$project:{_id:0,scope:'$_id.scope',programmeId:'$_id.programmeId',topic:'$_id.topic',count:1}});
  expect(JSON.stringify(pipeline)).not.toContain('programmeName":"$requests');expect(JSON.stringify(pipeline)).not.toContain('user');
  expect(JSON.stringify(pipeline)).not.toContain('note');expect(pipeline).toContainEqual({$limit:EVIDENCE_QUEUE_LIMIT+1});
  expect(JSON.stringify(pipeline)).toContain('publishedCourse');
 });
 it('uses only exact published slug and required index hint',async()=>{
  const id=new Types.ObjectId();m.find.mockReturnValue({select:vi.fn().mockReturnThis(),maxTimeMS:vi.fn().mockReturnThis(),lean:vi.fn().mockReturnThis(),exec:vi.fn(async()=>({_id:id,name:'College',slug:'college'}))});
  m.aggregate.mockReturnValue({hint:m.hint});m.hint.mockReturnValue({option:vi.fn(()=>({exec:m.query}))});m.query.mockResolvedValue([]);
  expect(await readCollegeEvidenceRequestQueue('../admin')).toBeNull();expect(m.connection).not.toHaveBeenCalled();
  expect(await readCollegeEvidenceRequestQueue('college')).toMatchObject({slug:'college',rows:[],more:false});
  expect(m.find.mock.calls[0][0]).toMatchObject({slug:'college',status:'published',isDeleted:{$ne:true}});
  expect(m.hint).toHaveBeenCalledWith(EVIDENCE_REQUEST_INDEX);
 });
});
