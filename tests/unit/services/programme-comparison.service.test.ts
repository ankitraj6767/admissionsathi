import { describe,it,expect,vi } from 'vitest';
import { Types } from 'mongoose';
import p1 from '../../../data/verified/programmes-1.json';
import p2 from '../../../data/verified/programmes-2.json';
import p3 from '../../../data/verified/programmes-3.json';
import { validateProgrammeReferences } from '@/lib/programme-reference-fallback';
import { comparisonProgrammeRecord,buildProgrammeComparison } from '@/services/programme-comparison.service';
import { listProgrammeComparisonRecords, type ProgrammeComparisonJoined } from '@/db/repositories/programme-comparison.repository';
import { markReadFailure } from '@/lib/db-read-context';
vi.mock('@/db/repositories/programme-comparison.repository',()=>({listProgrammeComparisonRecords:vi.fn()}));
const source=validateProgrammeReferences([p1,p2,p3])[0]!;
const programme=source.programmes[0]!;
function fixture():ProgrammeComparisonJoined {
 const college=new Types.ObjectId(),course=new Types.ObjectId();
 return {_id:new Types.ObjectId(),college,course,courseName:programme.programmeName,collegeName:source.institutionName,collegeSlug:'reviewed-college',level:programme.level,durationLabel:programme.durationLabel,status:'active',
 provenance:{sourceId:source.sourceId,programmeSourceUrl:programme.programmeSourceUrl,admissionsUrl:programme.admissionsUrl,retrievedOn:programme.retrievedOn,evidenceNote:'PRIVATE EDITOR NOTE'},
 institution:{_id:college,name:source.institutionName,slug:'reviewed-college',cityName:source.city,stateName:source.state,status:'published',isDeleted:false,contact:{website:source.officialWebsite},dataSourceNote:'Source ('+source.sourceId+'): '+source.rankingSource+'. Identity reviewed.'} as ProgrammeComparisonJoined['institution'],
 publishedCourse:{_id:course,slug:'reviewed-programme',status:'published'}};
}
describe('exact public programme comparison',()=>{
 it('projects safe source identity, recorded facts and source-linked fee evidence, not private notes or invented mode',()=>{
  const row=fixture(),result=comparisonProgrammeRecord(row);
  expect(result).toMatchObject({id:String(row._id),institution:source.institutionName,programme:programme.programmeName,duration:programme.durationLabel,mode:null,programmeSource:programme.programmeSourceUrl,reviewedOn:programme.retrievedOn});
  expect(JSON.stringify(result)).not.toContain('PRIVATE EDITOR NOTE');expect(JSON.stringify(result)).not.toContain('dataSourceNote');
 });
 it('distinguishes an exact reviewed snapshot from stored or explicitly empty fee records',()=>{
  const row=fixture(),reviewed=comparisonProgrammeRecord(row);
  expect(reviewed?.feeSnapshot).toBe(true);
  expect(reviewed?.schedules.length).toBeGreaterThan(0);
  const stored=comparisonProgrammeRecord({...row,feeEvidence:reviewed!.schedules.map(item=>item.schedule)});
  expect(stored?.feeSnapshot).toBe(false);
  expect(stored?.schedules).toEqual(reviewed?.schedules);
  expect(comparisonProgrammeRecord({...row,feeEvidence:[]})).toMatchObject({feeSnapshot:false,schedules:[]});
 });
 it('withholds archived/mismatched campus, unpublished course, unknown source, changed exact programme or review date',()=>{
  const make=fixture();
  for(const row of [
   {...make,status:'archived'}, {...make,collegeName:'Different campus'}, {...make,institution:{...make.institution,isDeleted:true}},
   {...make,publishedCourse:{...make.publishedCourse,status:'draft'}}, {...make,publishedCourse:{...make.publishedCourse,_id:new Types.ObjectId()}},
   {...make,courseName:'Different programme'}, {...make,provenance:{...make.provenance,programmeSourceUrl:'https://example.org'}},
   {...make,provenance:{...make.provenance,retrievedOn:'2026-12-24'}}, {...make,institution:{...make.institution,cityName:'Different city'}},
  ])expect(comparisonProgrammeRecord(row as ProgrammeComparisonJoined)).toBeNull();
 });
 it('uses the explicitly reviewed CMC canonical alias and exact source marker, not an approximate name',()=>{
  const cmc=validateProgrammeReferences([p1,p2,p3]).find(row=>row.sourceId==='IR-D-C-45654')!;
  const p=cmc.programmes[0]!,base=fixture();
  const row={...base,collegeName:'Christian Medical College, Vellore',collegeSlug:'christian-medical-college-vellore',courseName:p.programmeName,
   provenance:{sourceId:cmc.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn},
   institution:{...base.institution,name:'Christian Medical College, Vellore',slug:'christian-medical-college-vellore',cityName:'Vellore',stateName:'Tamil Nadu',ownership:'Private',contact:{website:cmc.officialWebsite},dataSourceNote:'Identity and website reviewed; NIRF 2025 Medical rank #3 ('+cmc.sourceId+'), '+cmc.rankingSource+'. Ownership reviewed.'}
  } as ProgrammeComparisonJoined;
  expect(comparisonProgrammeRecord(row)?.institution).toBe('Christian Medical College, Vellore');
  expect(comparisonProgrammeRecord({...row,institution:{...row.institution,ownership:'Government'}})).toBeNull();
 });
 it('keeps selection order, rejects duplicate rows, and distinguishes outage from missing',async()=>{
  const a=fixture(),b=fixture(),ids=[String(a._id),String(b._id)];
  vi.mocked(listProgrammeComparisonRecords).mockResolvedValueOnce([b,a]);
  expect((await buildProgrammeComparison(ids)).records.map(x=>x.id)).toEqual(ids);
  vi.mocked(listProgrammeComparisonRecords).mockResolvedValueOnce([a,a,b]);expect((await buildProgrammeComparison(ids)).missing).toBe(1);
  vi.mocked(listProgrammeComparisonRecords).mockImplementationOnce(async()=>{markReadFailure();return [];});
  expect(await buildProgrammeComparison(ids)).toMatchObject({records:[],missing:0,unavailable:true});
 });
});
