import { afterEach, describe, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({list:vi.fn(),one:vi.fn(),paginate:vi.fn(),slugs:vi.fn(),count:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:vi.fn()}));
vi.mock('@/db/models/content.model',()=>({Article:{name:'Article'},NewsPost:{name:'NewsPost'},Resource:{},FAQ:{},Review:{}}));
vi.mock('@/db/models/college.model',()=>({College:{}}));
vi.mock('@/db/models/site.model',()=>({StaticPage:{name:'StaticPage'},HomepageSection:{},MediaAsset:{},NavigationItem:{},NavigationMenu:{},Redirect:{}}));
vi.mock('@/db/repositories/base.repository',()=>({findLean:m.list,findOneLean:m.one,paginate:m.paginate,listSlugRows:m.slugs,countDocs:m.count,aggregateLean:vi.fn()}));
import { listLatestArticleCards,listArticles,getArticleBySlug,listRelatedArticles,listArticlesForEntity,articleAutocomplete,countPublishedArticles,listArticleSitemapSlugs,searchArticlePassages,listTrendingUpdates,listNews,getNewsBySlug,searchNewsPassages,listNewsSitemapSlugs } from '@/db/repositories/content.repository';
import { findStaticPageBySlug,listPublishedStaticPages,listStaticPageSitemapSlugs } from '@/db/repositories/site.repository';
const now=new Date('2026-12-25T10:00:00Z');
const date=(field:string,allow=true)=>[{$or:[{[field]:{$type:'date',$lte:now}},...(allow?[{[field]:null}]:[])]},{$expr:{$in:[{$type:'$'+field},allow?['date','null','missing']:['date']]}}];
afterEach(()=>vi.useRealTimers());
describe('public editorial window predicates before pagination and keyword search',()=>{
    it('applies both date predicates to all Article listings, detail, AI and sitemap',async()=>{
        vi.useFakeTimers();vi.setSystemTime(now);
        await listLatestArticleCards({},4);await listArticles({q:'Fixture'});await getArticleBySlug('fixture');
        await listRelatedArticles({_id:'fixture' as never,category:'general',tags:['fixture']});await listArticlesForEntity('relatedColleges','fixture');
        await articleAutocomplete('fixture');await countPublishedArticles();await listArticleSitemapSlugs(4);await searchArticlePassages(['Fixture']);
        const filters=[...m.list.mock.calls.map(c=>c[1]),...m.one.mock.calls.map(c=>c[1]),...m.paginate.mock.calls.map(c=>c[1].filter),...m.slugs.mock.calls.map(c=>c[1]),...m.count.mock.calls.map(c=>c[1])];
        expect(filters).toHaveLength(9);
        for(const filter of filters)expect(filter).toMatchObject({status:'published',isDeleted:{$ne:true},$and:[...date('publishedAt'),...date('scheduledFor')]});
        expect(m.paginate.mock.calls[0][1].filter.$or).toBeDefined();
    });
    it('gates all News and custom-page reads, preserves undated published rows outside trending',async()=>{
        vi.useFakeTimers();vi.setSystemTime(now);
        await listTrendingUpdates({});await listNews({q:'Fixture'});await getNewsBySlug('fixture');await searchNewsPassages(['Fixture']);await listNewsSitemapSlugs(4);
        await findStaticPageBySlug('fixture');await listPublishedStaticPages();await listStaticPageSitemapSlugs(4);
        expect(m.list.mock.calls[0][1]).toMatchObject({status:'published',$and:date('publishDate',false)});
        for(const [,filter] of [m.one.mock.calls[0],m.list.mock.calls[1],m.slugs.mock.calls[0]])expect(filter).toMatchObject({status:'published',$and:date('publishDate')});
        expect(m.paginate.mock.calls[0][1].filter).toMatchObject({status:'published',$and:date('publishDate'),$or:expect.any(Array)});
        for(const [,filter] of [m.one.mock.calls[1],m.list.mock.calls[2],m.slugs.mock.calls[1]])expect(filter).toMatchObject({status:'published',$and:date('publishedAt')});
        await findStaticPageBySlug('fixture',true);
        expect(m.one.mock.calls[2][1]).not.toHaveProperty('status');
    });
});
