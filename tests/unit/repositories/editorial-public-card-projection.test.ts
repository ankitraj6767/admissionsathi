import {expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({page:vi.fn().mockResolvedValue({items:[]}),aggregate:vi.fn().mockResolvedValue([{_id:'Custom published topic'}])}));
vi.mock('@/db/repositories/base.repository',async(original)=>({...await original<typeof import('@/db/repositories/base.repository')>(),paginate:mocks.page,aggregateLean:mocks.aggregate}));
import {listArticles,listNews,listPublishedArticleCategories} from '@/db/repositories/content.repository';
it('uses exact published article categories/tags and visible editorial date predicate before list projection and options grouping',async()=>{
    await listArticles({category:'Custom published topic',tag:'career planning',sort:'popular'});
    const {filter,projection,sort}=mocks.page.mock.calls[0][1];
    expect(filter).toMatchObject({status:'published',isDeleted:{$ne:true},category:'Custom published topic',tags:'career planning',$and:expect.any(Array)});
    expect(JSON.stringify(filter.$and)).toContain('scheduledFor');
    expect(sort).toEqual({viewCount:-1});
    expect(projection).toMatchObject({title:1,excerpt:1,tags:1,authorName:1});
    for(const key of ['contentHtml','revisions','featuredImage'])expect(projection).not.toHaveProperty(key);
    expect(await listPublishedArticleCategories()).toEqual(['Custom published topic']);
    const pipeline=mocks.aggregate.mock.calls[0][1];
    expect(pipeline[0].$match).toMatchObject({status:'published',isDeleted:{$ne:true},$and:expect.any(Array)});
    expect(pipeline[2]).toEqual({$group:{_id:'$category'}});
    expect(pipeline.at(-1)).toEqual({$limit:24});
});
it('retains exact demo/news publication filter while projecting only rendered public notice card fields',async()=>{
    await listNews({category:'registration',q:'exam[1]'});
    const {filter,projection}=mocks.page.mock.calls[0][1];
    expect(filter).toMatchObject({status:'published',isDeleted:{$ne:true},category:'registration',$and:expect.any(Array),$nor:expect.any(Array)});
    expect(filter.$or.map((entry:Record<string,RegExp>)=>Object.keys(entry)[0])).toEqual(['title','summary','targetExamName','targetStateName']);
    expect(filter.$or[0].title.test('exam[1]')).toBe(true);
    expect(projection).toMatchObject({title:1,summary:1,category:1,externalUrl:1,internalUrl:1,publishDate:1,expiryDate:1});
    for(const key of ['contentHtml','createdBy','updatedBy','seo','targetExam','targetCollege','targetState'])expect(projection).not.toHaveProperty(key);
});
