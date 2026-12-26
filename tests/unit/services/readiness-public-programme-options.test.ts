import {describe,it,expect,vi} from 'vitest';
import {Types} from 'mongoose';
vi.mock('@/db/repositories/application-readiness.repository',()=>({readSavedReadinessPage:vi.fn()}));
import {presentReadinessCollege} from '@/services/application-readiness.service';
import {validateProgrammeReferences} from '@/lib/programme-reference-fallback';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
describe('application progress option publication boundary',()=>{
 it('requires the exact public programme relation flag while preserving general readiness rows',()=>{
  const source=validateProgrammeReferences([p1,p2,p3])[0]!,programme=source.programmes[0]!,collegeId=new Types.ObjectId(),id=new Types.ObjectId();
  const saved={_id:new Types.ObjectId(),entityId:collegeId,entityName:source.institutionName};
  const row={_id:id,courseName:programme.programmeName,level:programme.level,provenance:{sourceId:source.sourceId,programmeSourceUrl:programme.programmeSourceUrl,admissionsUrl:programme.admissionsUrl,retrievedOn:programme.retrievedOn}};
  const college={_id:collegeId,name:source.institutionName,slug:'current-campus',cityName:source.city,stateName:source.state,status:'published',isDeleted:false,contact:{website:source.officialWebsite},dataSourceNote:'Source ('+source.sourceId+'): '+source.rankingSource+'. Identity reviewed.',currentProgrammes:[row]};
  for(const publicProgramme of [undefined,false,true]){
   const result=presentReadinessCollege(saved,{...college,currentProgrammes:[{...row,publicProgramme}]},'2026-12-27');
   expect(result.available).toBe(true);if(!result.available)throw new Error('No public college');
   expect(result.programmes).toHaveLength(1);
   expect(result.progressOptions).toHaveLength(publicProgramme===true?1:0);
  }
 });
});
