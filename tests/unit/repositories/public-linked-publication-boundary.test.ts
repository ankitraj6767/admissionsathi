import { describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({one:vi.fn(),list:vi.fn()}));
vi.mock('@/db/repositories/base.repository',()=>({
    findOneLean:mock.one,findLean:mock.list,aggregateLean:vi.fn(),countDocs:vi.fn(),distinctLean:vi.fn(),listSlugRows:vi.fn(),paginate:vi.fn(),
}));
import { getCollegeBySlug } from '@/db/repositories/college.repository';
import { getCourseBySlug,getCourseSectionBySlug } from '@/db/repositories/course.repository';
import { getExamBySlug,listExamLinksByIds,listExamsByIds } from '@/db/repositories/exam.repository';
const published={status:'published',isDeleted:{$ne:true}},active={status:'active',isDeleted:{$ne:true}};
describe('public linked record publication filters',()=>{
    it('requires target status before projecting college, course and exam references',async()=>{
        await getCollegeBySlug('fixture');
        expect(mock.one.mock.calls[0][2].populate).toEqual([
            expect.objectContaining({path:'examsAccepted',match:published,select:'name shortName slug'}),
            expect.objectContaining({path:'categories',match:active,select:'name slug icon themeColor'}),
        ]);
        await getCourseBySlug('fixture');
        expect(mock.one.mock.calls[1][2].populate).toEqual([
            expect.objectContaining({path:'entranceExams',match:published,options:{limit:12}}),
            expect.objectContaining({path:'category',match:active}),
        ]);
        await getCourseSectionBySlug('fixture','admission');
        expect(mock.one.mock.calls[2][2].populate).toMatchObject({path:'entranceExams',match:published});
        expect(mock.one.mock.calls[2][2].projection).toEqual({name:1,shortName:1,slug:1,categoryName:1,entranceExams:1,eligibility:1,admissionProcess:1,level:1,durationMonths:1,status:1,isDeleted:1});
        await getExamBySlug('fixture');
        expect(mock.one.mock.calls[3][2].populate).toMatchObject({path:'relatedCourses',match:published,select:'name slug level'});
    });
    it('filters exam references in direct reads and preserves editorial order for remaining current links',async()=>{
        const currentA={_id:'a',name:'Current A',shortName:'A',slug:'current-a'},currentB={_id:'b',name:'Current B',shortName:'B',slug:'current-b'};
        mock.list.mockResolvedValue([currentA,currentB]);
        const result=await listExamLinksByIds(['draft','b','archived','a','deleted']);
        expect(mock.list).toHaveBeenCalledWith(expect.anything(),{_id:{$in:['draft','b','archived','a','deleted']},...published},expect.objectContaining({projection:{name:1,shortName:1,slug:1}}));
        expect(result).toEqual([{id:'b',name:'Current B',shortName:'B',slug:'current-b'},{id:'a',name:'Current A',shortName:'A',slug:'current-a'}]);
        await listExamsByIds(['draft','a']);
        expect(mock.list).toHaveBeenCalledWith(expect.anything(),{_id:{$in:['draft','a']},...published},expect.objectContaining({limit:20}));
    });
});
