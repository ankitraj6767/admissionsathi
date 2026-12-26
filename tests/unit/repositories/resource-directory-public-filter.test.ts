import {expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({page:vi.fn().mockResolvedValue({items:[]}),one:vi.fn(),find:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/base.repository',async(original)=>({...await original<typeof import('@/db/repositories/base.repository')>(),paginate:mocks.page,findOneLean:mocks.one,findLean:mocks.find}));
import {listResources} from '@/db/repositories/content.repository';
import {findResourceExamOptionBySlug,listPublishedExamOptions} from '@/db/repositories/exam.repository';
it('filters exact linked published exam ID and recorded metadata, never gated material bodies or file URLs',async()=>{
    await listResources({q:'physics[1]',type:'previous_year_paper',examId:'000000000000000000000001',year:2026,page:3,pageSize:15});
    const query=mocks.page.mock.calls[0][1];
    expect(query.filter).toMatchObject({status:'published',isDeleted:{$ne:true},type:'previous_year_paper',relatedExam:'000000000000000000000001',year:2026,$nor:expect.any(Array)});
    expect(query.filter.$or.map((entry:Record<string,RegExp>)=>Object.keys(entry)[0])).toEqual(['title','description','relatedExamName','subject']);
    expect(query.filter.$or[0].title.test('physics[1]')).toBe(true);
    expect(query.filter.$or[0].title.test('physics1')).toBe(false);
    expect(query.projection).toMatchObject({title:1,description:1,isFree:1,requiresLogin:1});
    for(const field of ['contentHtml','fileUrl','externalUrl','videoUrl'])expect(query.projection).not.toHaveProperty(field);
});
it('resolves exact published nondeleted exam slug with minimal identity projection and bounded public options',async()=>{
    mocks.one.mockResolvedValue({_id:'000000000000000000000001',slug:'jee-main',shortName:'JEE Main'});
    expect(await findResourceExamOptionBySlug('jee-main')).toEqual({id:'000000000000000000000001',slug:'jee-main',shortName:'JEE Main'});
    expect(mocks.one.mock.calls[0][1]).toEqual({slug:'jee-main',status:'published',isDeleted:{$ne:true}});
    expect(mocks.one.mock.calls[0][2]).toEqual({projection:{_id:1,slug:1,shortName:1}});
    mocks.one.mockResolvedValue(null);
    expect(await findResourceExamOptionBySlug('hidden-exam')).toBeNull();
    await listPublishedExamOptions({limit:12,sort:{displayOrder:1,shortName:1}});
    expect(mocks.find.mock.calls[0][1]).toMatchObject({status:'published',isDeleted:{$ne:true}});
    expect(mocks.find.mock.calls[0][2]).toMatchObject({limit:12,projection:{shortName:1,slug:1}});
});
