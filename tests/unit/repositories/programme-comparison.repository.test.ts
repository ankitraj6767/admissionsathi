import {describe,it,expect,vi} from 'vitest';
import { listProgrammeComparisonRecords } from '@/db/repositories/programme-comparison.repository';
import { aggregateLean } from '@/db/repositories/base.repository';
vi.mock('@/db/repositories/base.repository',()=>({aggregateLean:vi.fn(async()=>[])}));
describe('public programme comparison query',()=>{
 it('loads at most four explicit active relations and joins only published real campus and published course identities',async()=>{
  await listProgrammeComparisonRecords(['a'.repeat(24),'b'.repeat(24)]);
  const pipeline=vi.mocked(aggregateLean).mock.calls[0][1];
  expect(pipeline[0]).toMatchObject({$match:{status:'active',isDeleted:{$ne:true},$expr:{$and:[{$eq:[{$type:'$college'},'objectId']},{$eq:[{$type:'$course'},'objectId']}]}}});
  const first=pipeline[0] as {$match:{_id:{$in:unknown[]}}};
  expect(first.$match._id.$in.map(String)).toEqual(['a'.repeat(24),'b'.repeat(24)]);
  const lookups=pipeline.filter(stage=>'$lookup' in stage);
  expect(lookups).toHaveLength(2);
  expect(lookups[0]).toMatchObject({$lookup:{localField:'college',foreignField:'_id',pipeline:[{$match:{status:'published',isDeleted:{$ne:true},$nor:expect.any(Array)}},{$project:{ownership:1}}]}});
  expect(lookups[1]).toMatchObject({$lookup:{localField:'course',foreignField:'_id',pipeline:[{$match:{status:'published',isDeleted:{$ne:true}}},expect.anything()]}});
  expect(pipeline).toContainEqual({$limit:2});
  expect(JSON.stringify(pipeline)).not.toContain('evidenceNote');expect(JSON.stringify(pipeline)).not.toContain('additionalEvidenceUrls');
 });
 it('does not query malformed or oversized input',async()=>{
  vi.mocked(aggregateLean).mockClear();
  await listProgrammeComparisonRecords(['invalid']);await listProgrammeComparisonRecords(Array.from({length:5},()=> 'c'.repeat(24)));
  expect(aggregateLean).not.toHaveBeenCalled();
 });
});
