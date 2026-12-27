import {describe,it,vi,expect,beforeEach} from 'vitest';
const m=vi.hoisted(()=>({connect:vi.fn(),college:vi.fn(),ranking:vi.fn(),state:vi.fn(),city:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:m.connect}));
vi.mock('@/db/models/college.model',()=>({College:{aggregate:m.college},Ranking:{aggregate:m.ranking}}));
vi.mock('@/db/models/geo.model',()=>({State:{aggregate:m.state},City:{aggregate:m.city}}));
import {getUgcCollegePilotReadiness} from '@/services/admin/ugc-college-pilot-readiness.service';
import {UGC_COLLEGE_PILOT_LIMITS} from '@/lib/admin/ugc-college-pilot-readiness';
import type {SessionActor} from '@/lib/auth/rbac';
const actor={roles:['college_manager'],permissions:['college.create','college.read']} as Pick<SessionActor,'roles'|'permissions'>;
const models=[m.college,m.ranking,m.state,m.city];
const chain=(rows:unknown[])=>({option:vi.fn().mockReturnValue({exec:vi.fn().mockResolvedValue(rows)})});
describe('bounded fixed pilot service',()=>{
 beforeEach(()=>{for(const model of models)model.mockReturnValue(chain([]));m.connect.mockResolvedValue(null);});
 it('rejects unauthorised before DB and source reads',async()=>{
  await expect(getUgcCollegePilotReadiness({roles:['college_manager'],permissions:['college.read']})).rejects.toThrow();
  expect(m.connect).not.toHaveBeenCalled();expect(m.college).not.toHaveBeenCalled();
 });
 it('all-status positive capped typed aggregate only, no arbitrary note or contact data output',async()=>{
  const result=await getUgcCollegePilotReadiness(actor);
  expect(result).toMatchObject({available:true,blocked:13,noCheckedCollision:0});
  for(const [i,n] of Object.values(UGC_COLLEGE_PILOT_LIMITS).entries()){
   const model=models[i]!;
   const pipeline=model.mock.calls[0]![0];
   expect(pipeline[0]).toEqual({$sort:{_id:1}});
   expect(pipeline[1]).toEqual({$limit:n+1});
   expect(pipeline.some((s:Record<string,unknown>)=>Object.hasOwn(s,'$match'))).toBe(false);
   expect(pipeline[3].$project.row.$cond[0]).toEqual({$lte:[{$bsonSize:'$$ROOT'},4096]});
   expect(model.mock.results[0]!.value.option).toHaveBeenCalledWith({maxTimeMS:4000});
  }
  const p=m.college.mock.calls[0]![0][2].$project;
  expect(Object.keys(p).sort()).toEqual(['_id','aliases','cityName','isDeleted','markerMatches','name','shortName','slug','slugHistory','stateName','status','website'].sort());
  expect(p).not.toHaveProperty('contact');expect(p).not.toHaveProperty('dataSourceNote');
 });
 it('cap and failed reads never clear a partial comparison',async()=>{
  m.college.mockReturnValue(chain(Array(3001).fill({row:{}})));
  expect(await getUgcCollegePilotReadiness(actor)).toEqual({available:false,reason:'snapshot_limit'});
  m.college.mockReturnValue(chain([]));m.connect.mockRejectedValueOnce(new Error('raw fixture error'));
  expect(await getUgcCollegePilotReadiness(actor)).toEqual({available:false,reason:'read_failed'});
 });
});
