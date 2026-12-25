import { beforeEach,describe,expect,it,vi } from 'vitest';
import { listCourses } from '@/db/repositories/course.repository';
const mocks=vi.hoisted(()=>({paginate:vi.fn(),find:vi.fn()}));
vi.mock('@/db/repositories/base.repository',async original=>({...await original<typeof import('@/db/repositories/base.repository')>(),paginate:mocks.paginate,findOneLean:mocks.find}));
beforeEach(()=>{mocks.paginate.mockReset().mockResolvedValue({items:[],total:0});});
describe('course directory public read scope',()=>{
    it('uses actual scalar INR non-negative fee floors and excludes deleted courses, including a genuine zero limit',async()=>{
        await listCourses({q:'B.Tech',feeMax:0,durationMax:48,page:1,pageSize:12,examId:'exam'});
        const filter=mocks.paginate.mock.calls[0][1].filter;
        expect(filter).toMatchObject({status:'published',isDeleted:{$ne:true},'averageFee.currency':'INR','averageFee.min':{$type:'number',$gte:0,$lte:0},durationMonths:{$type:'number',$gte:1,$lte:48},entranceExams:'exam'});
        expect(filter.$and).toContainEqual({$expr:{$and:[{$isNumber:'$durationMonths'},{$isNumber:'$averageFee.min'},{$eq:['$averageFee.currency','INR']}]}});
    });
    it('short-circuits unresolved or invalid requested filters without a broader query',async()=>{
        expect(await listCourses({unresolvedFilters:['exam'],page:3,pageSize:12})).toMatchObject({items:[],total:0,page:3});
        expect(await listCourses({feeMax:-1})).toMatchObject({items:[],total:0});
        expect(await listCourses({durationMax:0})).toMatchObject({items:[],total:0});
        expect(mocks.paginate).not.toHaveBeenCalled();
    });
});
