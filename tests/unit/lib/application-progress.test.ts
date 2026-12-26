import {describe,it,expect} from 'vitest';
import {applicationProgressInputSchema,parseStoredApplicationProgress,nextApplicationProgress,type ApplicationProgressInput} from '@/lib/application-progress';
const savedId='a'.repeat(24),programmeId='b'.repeat(24);
const input={operation:'save',savedId,programmeId,expectedRevision:0,status:'applied',submittedOn:'2026-12-25',followUpOn:'2027-01-02'} as const;
describe('private programme progress transitions',()=>{
 it('accepts only explicit typed stages and personal dates, not contact details, documents or arbitrary owner fields',()=>{
  expect(applicationProgressInputSchema.safeParse(input).success).toBe(true);
  for(const data of [{...input,userId:'foreign'},{...input,note:'private'}, {...input,programmeName:'forged'}, {...input,status:'admitted'},{...input,submittedOn:'2026-02-30'}, {...input,followUpOn:'tomorrow'}])expect(applicationProgressInputSchema.safeParse(data).success).toBe(false);
 });
 it('uses exact server programme label, strict CAS and no automatic institutional status or date',()=>{
  const empty=parseStoredApplicationProgress(undefined)!;
  const next=nextApplicationProgress(empty,input,'Exact programme','2026-12-26')!;
  expect(next).toEqual({revision:1,entries:[{programmeId,programmeName:'Exact programme',status:'applied',submittedOn:'2026-12-25',followUpOn:'2027-01-02'}]});
  expect(nextApplicationProgress(next,input,'Exact programme','2026-12-26')).toBeNull();
  expect(nextApplicationProgress(empty,{...input,submittedOn:'2027-01-01'},'Exact programme','2026-12-26')).toBeNull();
  expect(nextApplicationProgress(empty,input,null,'2026-12-26')).toBeNull();
  expect(nextApplicationProgress(next,{operation:'remove',savedId,programmeId,expectedRevision:1},null,'2026-12-26')).toEqual({revision:2,entries:[]});
 });
 it('bounds stored entries and fails closed on corrupt, duplicate or unexpected fields',()=>{
  const base={programmeName:'Exact',status:'considering',submittedOn:'',followUpOn:''} as const;
  const entries=Array.from({length:5},(_,index)=>({...base,programmeId:String(index).repeat(24)}));
  const current={revision:1,entries};
  expect(parseStoredApplicationProgress(current)).toEqual(current);
  expect(nextApplicationProgress(current,{...input,expectedRevision:1},'Sixth','2026-12-26')).toBeNull();
  expect(parseStoredApplicationProgress({...current,entries:[...entries,entries[0]]})).toBeNull();
  expect(parseStoredApplicationProgress({...current,entries:[{...entries[0],externalApplicationId:'private'}]})).toBeNull();
  expect(parseStoredApplicationProgress(null)).toBeNull();
  const update:ApplicationProgressInput={...input,programmeId:entries[0].programmeId,expectedRevision:1,status:'preparing',submittedOn:''};
  expect(nextApplicationProgress(current,update,'Exact','2026-12-26')?.entries).toHaveLength(5);
 });
});
