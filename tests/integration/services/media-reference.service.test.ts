import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { College } from '@/db/models/college.model';
import { Article } from '@/db/models/content.model';
import { MediaAsset, HomepageSection, NavigationItem, SiteSetting, StaticPage } from '@/db/models/site.model';
import { getMediaReferenceInventory } from '@/services/admin/media-reference.service';

const actor = { roles: ['content_editor'], permissions: ['media.read', 'college.read', 'article.read', 'homepage.manage', 'navigation.manage', 'settings.manage', 'page.manage'] };
describe('media reference Mongo aggregation', () => {
    it('finds exact gallery IDs and URL-only links, nested live/draft homepage fields and respects known public scope', async () => {
        const assetId = new Types.ObjectId();
        const url = '/uploads/reference-test/logo.png';
        await MediaAsset.collection.insertOne({ _id: assetId, originalName: 'Reference logo', url, mimeType: 'image/png', usageCount: 0,
            usedIn: [{ model: 'PrivateRecord', documentId: new Types.ObjectId() }], isDeleted: true });
        const first = new Types.ObjectId();
        await College.collection.insertMany([
            { _id: first, name: 'College A', slug: 'reference-college-a', status: 'published', logo: { mediaId: assetId, url: '/uploads/old.png' }, gallery: [{ url }, { mediaId: assetId }] },
            { name: 'Deleted College', slug: 'reference-college-deleted', status: 'published', logo: { mediaId: assetId }, isDeleted: true },
            { name: 'Different asset', slug: 'reference-other', status: 'published', logo: { url: url + '-suffix' } },
        ]);
        await Article.collection.insertOne({ title: 'Article A', slug: 'reference-article', status: 'draft', seo: { ogImage: url }, contentHtml: '<p>Do not return HTML body</p>' });
        await HomepageSection.collection.insertOne({ name: 'Hero', key: 'hero', isEnabled: false, config: { heroImage: { mediaId: String(assetId) },
            groups: [{ items: [{ url }] }] }, draftConfig: { heroImageMobile: { url } } });
        await NavigationItem.collection.insertMany([
            { label: 'Resource link', menuKey: 'header', visibility: 'public', status: 'active', url },
            { label: 'Private staff link', menuKey: 'header', visibility: 'staff', status: 'active', url },
        ]);
        await StaticPage.collection.insertOne({ title: 'Public page', slug: 'reference-static', status: 'published', seo: { ogImage: url }, contentHtml: '<p>Private test sentinel do not return</p>' });
        await SiteSetting.collection.insertMany([
            { key: 'site.logoUrl', label: 'Public logo', isPublic: true, isSecret: false, value: url },
            { key: 'site.logoDarkUrl', label: 'Secret test setting', isPublic: true, isSecret: true, value: url },
        ]);

        const report = await getMediaReferenceInventory(actor, String(assetId));
        expect(report.state).toBe('ok');
        if (report.state !== 'ok') throw new Error('Expected report');
        expect(report.asset).toMatchObject({ archived: true, recordedUsage: 1 });
        const family = (key: string) => report.groups.find(group => group.key === key)!;
        expect(family('colleges')).toMatchObject({ state: 'complete', records: [{ id: String(first), title: 'College A', matches: expect.arrayContaining([
            { path: 'logo.mediaId', kind: 'id' }, { path: 'gallery.url', kind: 'url' }, { path: 'gallery.mediaId', kind: 'id' },
        ]) }] });
        expect(family('articles')).toMatchObject({ state: 'complete', records: [{ title: 'Article A', state: 'draft', matches: [{ path: 'seo.ogImage', kind: 'url' }] }] });
        expect(family('homepage')).toMatchObject({ state: 'complete', records: [{ state: 'Disabled section', matches: expect.arrayContaining([
            { path: 'config.heroImage.mediaId', kind: 'id' }, { path: 'config.groups.items.url', kind: 'url' }, { path: 'draftConfig.heroImageMobile.url', kind: 'url' },
        ]) }] });
        expect(family('navigation').records.map(row => row.title)).toEqual(['Resource link']);
        expect(family('settings').records.map(row => row.title)).toEqual(['Public logo']);
        expect(family('pages').records).toHaveLength(1);
        expect(family('courses').state).toBe('restricted');
        expect(JSON.stringify(report)).not.toMatch(/PrivateRecord|Secret test setting|Private staff link|Do not return HTML|reference-test\/logo\.png/);
    });
});
