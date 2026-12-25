import { describe, expect, it } from 'vitest';
import { Article, NewsPost } from '@/db/models/content.model';
import { StaticPage } from '@/db/models/site.model';
import { articleAutocomplete,countPublishedArticles,getArticleBySlug,getNewsBySlug,listArticles,listArticleSitemapSlugs,listNews,listNewsSitemapSlugs,listTrendingUpdates,searchArticlePassages,searchNewsPassages } from '@/db/repositories/content.repository';
import { findStaticPageBySlug,listPublishedStaticPages,listStaticPageSitemapSlugs } from '@/db/repositories/site.repository';
const past=new Date('2020-01-01T00:00:00Z'),future=new Date('2090-01-01T00:00:00Z');
const row=(key:string,overrides:Record<string,unknown>={})=>({title:'Embargo fixture '+key,slug:'embargo-'+key,category:'exam',group:'other',contentHtml:'<p>Embargo fixture</p>',status:'published',isDeleted:false,showInTrending:true,updatedAt:past,...overrides});
const slugs=(items:{slug:string}[])=>items.map(item=>item.slug).sort();
describe('real public editorial embargo predicates (ephemeral Mongo only)',()=>{
    it('does not expose future, scheduled or malformed scalar/array dates on lists, detail, AI and sitemap',async()=>{
        // Raw synthetic writes simulate old inconsistent/legacy records that
        // no longer pass the current editor validation.
        await Article.collection.insertMany([
            row('current',{publishedAt:past}),row('undated'),row('future',{publishedAt:future}),row('schedule-date',{publishedAt:past,scheduledFor:future}),
            row('scheduled',{publishedAt:past,status:'scheduled'}),row('bad-date',{publishedAt:'invalid'}),row('bad-array',{publishedAt:[past,future,null]}),
        ] as never[]);
        const expected=['embargo-current','embargo-undated'];
        expect(slugs((await listArticles({q:'Embargo fixture'})).items)).toEqual(expected);
        expect(slugs(await articleAutocomplete('Embargo',10))).toEqual(expected);
        expect(slugs(await searchArticlePassages(['Embargo'],10))).toEqual(expected);
        expect(slugs(await listArticleSitemapSlugs(20))).toEqual(expected);
        expect(await countPublishedArticles()).toBe(2);
        for(const key of ['future','schedule-date','scheduled','bad-date','bad-array'])expect(await getArticleBySlug('embargo-'+key)).toBeNull();
        await NewsPost.collection.insertMany([row('current',{publishDate:past}),row('undated'),row('future',{publishDate:future}),row('scheduled',{publishDate:past,status:'scheduled'}),row('bad-date',{publishDate:'invalid'})] as never[]);
        expect(slugs((await listNews({q:'Embargo fixture'})).items)).toEqual(expected);
        expect(slugs(await searchNewsPassages(['Embargo'],10))).toEqual(expected);
        expect(slugs(await listNewsSitemapSlugs(20))).toEqual(expected);
        expect(slugs(await listTrendingUpdates({limit:20}))).toEqual(['embargo-current']);
        for(const key of ['future','scheduled','bad-date'])expect(await getNewsBySlug('embargo-'+key)).toBeNull();
        await StaticPage.collection.insertMany([row('current',{publishedAt:past}),row('undated'),row('future',{publishedAt:future}),row('scheduled',{publishedAt:past,status:'scheduled'}),row('bad-date',{publishedAt:'invalid'})] as never[]);
        expect(slugs(await listPublishedStaticPages())).toEqual(expected);
        expect(slugs(await listStaticPageSitemapSlugs(20))).toEqual(expected);
        for(const key of ['future','scheduled','bad-date'])expect(await findStaticPageBySlug('embargo-'+key)).toBeNull();
        expect(await findStaticPageBySlug('embargo-future',true)).toMatchObject({slug:'embargo-future'});
    });
});
