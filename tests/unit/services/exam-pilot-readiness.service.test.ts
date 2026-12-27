import {beforeEach,expect,it,vi} from 'vitest';
import {Types} from 'mongoose';
const mocks=vi.hoisted(()=>({connect:vi.fn(),exams:vi.fn(),dates:vi.fn(),examExec:vi.fn(),dateExec:vi.fn(),option:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:mocks.connect}));
vi.mock('@/db/models/exam.model',()=>({Exam:{aggregate:mocks.exams},ExamDate:{aggregate:mocks.dates}}));
import {getExamPilotReadiness} from '@/services/admin/exam-pilot-readiness.service';
import {EXAM_PILOT_IDENTITY_LIMIT,EXAM_PILOT_DATE_LIMIT,EXAM_PILOT_MAX_TIME_MS,EXAM_PILOT_ROW_BYTES,getExamPilotReferenceIds} from '@/lib/admin/exam-pilot-readiness';
const actor={roles:['exam_manager'],permissions:['exam.read','exam.manage']};
const row={_id:new Types.ObjectId(),slug:'ordinary-test',name:'Ordinary Test',shortName:'OT',slugHistory:[],aliases:[],status:'archived',isDeleted:true};
beforeEach(()=>{mocks.connect.mockResolvedValue({});mocks.exams.mockReturnValue({option:mocks.option.mockReturnValue({exec:mocks.examExec})});mocks.dates.mockReturnValue({option:vi.fn().mockReturnValue({exec:mocks.dateExec})});mocks.examExec.mockResolvedValue([{row}]);mocks.dateExec.mockResolvedValue([]);});
it('requires staff and BOTH permissions before connecting or querying',async()=>{
 for(const a of [{...actor,permissions:['exam.read']},{...actor,permissions:['exam.manage']},{roles:['student'],permissions:['exam.read','exam.manage']}]){
  await expect(getExamPilotReadiness(a)).rejects.toMatchObject({code:'FORBIDDEN'});
 }
 expect(mocks.connect).not.toHaveBeenCalled();expect(mocks.exams).not.toHaveBeenCalled();expect(mocks.dates).not.toHaveBeenCalled();
});
it('all-status bounded positive projection, no applicant/contents, exact date IDs, no target identifiers returned',async()=>{
 const p=await getExamPilotReadiness(actor);expect(p).toMatchObject({available:true,blocked:0,noCheckedCollision:13});
 const ep=mocks.exams.mock.calls[0]![0],dp=mocks.dates.mock.calls[0]![0];
 expect(ep[0]).toEqual({$sort:{_id:1}});expect(ep[1]).toEqual({$limit:EXAM_PILOT_IDENTITY_LIMIT+1});expect(mocks.option).toHaveBeenCalledWith({maxTimeMS:EXAM_PILOT_MAX_TIME_MS});
 expect(ep.some((v:Record<string,unknown>)=>Object.hasOwn(v,'$match'))).toBe(false);
 expect(Object.keys(ep[2].$project).sort()).toEqual(['_id','aliases','category','conductingBody','examYear','isDeleted','level','mode','name','officialWebsite','shortName','slug','slugHistory','sourceIdentityDraft','status'].sort());
 expect(JSON.stringify(ep[3])).toContain(String(EXAM_PILOT_ROW_BYTES));
 expect(dp[0].$match.$or[0].exam.$in.map(String)).toEqual(getExamPilotReferenceIds()!.examIds);
 expect(dp[0].$match.$or[1]._id.$in.map(String)).toEqual(getExamPilotReferenceIds()!.eventIds);
 expect(dp[1]).toEqual({$limit:EXAM_PILOT_DATE_LIMIT+1});expect(Object.keys(dp[2].$project)).toEqual(['_id','exam']);
 expect(JSON.stringify(p)).not.toContain(String(row._id));expect(JSON.stringify(p)).not.toContain(row.name);
});
it('read error, malformed/oversize row and cap fail closed without reflected raw driver errors',async()=>{
 mocks.examExec.mockRejectedValueOnce(new Error('sensitive connection details'));
 expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'read_failed'});
 mocks.examExec.mockResolvedValueOnce([{row:null}]);expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_identity'});
 mocks.examExec.mockResolvedValueOnce(Array.from({length:EXAM_PILOT_IDENTITY_LIMIT+1},()=>({row})));expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'snapshot_limit'});
 mocks.dateExec.mockResolvedValueOnce(Array.from({length:EXAM_PILOT_DATE_LIMIT+1},()=>({_id:new Types.ObjectId(),exam:new Types.ObjectId()})));expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'snapshot_limit'});
 mocks.dateExec.mockResolvedValueOnce([{_id:new Types.ObjectId(),exam:null}]);expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_date'});
});
