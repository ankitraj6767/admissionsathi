import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { buildMediaReferencePipeline, getMediaReferenceInventory } from '@/services/admin/media-reference.service';
import { MEDIA_REFERENCE_FAMILIES, MEDIA_REFERENCE_LIMIT, MEDIA_REFERENCE_MAX_TIME_MS } from '@/lib/admin/media-references';

const mocks = vi.hoisted(() => {
    const model = () => {
        const exec = vi.fn(async (): Promise<unknown[]> => []);
        const option = vi.fn(() => ({ exec }));
        return { aggregate: vi.fn((_pipeline: unknown) => ({ option })), option, exec };
    };
    return {
        connect: vi.fn(async () => undefined), asset: model(),
        models: { College: model(), Course: model(), Article: model(), NewsPost: model(), Resource: model(), NavigationItem: model(), HomepageSection: model(), StaticPage: model(), SiteSetting: model() },
    };
});
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect, mongoose: { models: mocks.models } }));
vi.mock('@/db/models/site.model', () => ({ MediaAsset: mocks.asset }));
vi.mock('@/db/models/college.model', () => ({}));
vi.mock('@/db/models/course.model', () => ({}));
vi.mock('@/db/models/content.model', () => ({}));
vi.mock('@/config/site', () => ({ siteConfig: { url: 'https://admissions.example.org' } }));

const assetId = 'a'.repeat(24);
const asset = { _id: new Types.ObjectId(assetId), originalName: 'Public logo', url: '/uploads/logo.png', mimeType: 'image/png', usageCount: 0, usedInCount: 1 };
const actor = { roles: ['content_editor'], permissions: ['media.read', 'college.read'] };
const reference = { _id: 'b'.repeat(24), title: 'College', status: 'published', matches: [{ path: 'logo.mediaId', kind: 'id', matched: true }] };

describe('media reference inventory', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.asset.exec.mockResolvedValue([asset]);
        for (const model of Object.values(mocks.models)) model.exec.mockResolvedValue([]);
    });

    it('enforces staff and media scope before any reads, rejects non-ID user input', async () => {
        await expect(getMediaReferenceInventory({ roles: ['student'], permissions: ['media.read'] }, assetId)).rejects.toThrow();
        await expect(getMediaReferenceInventory({ ...actor, permissions: ['college.read'] }, assetId)).rejects.toThrow();
        expect(await getMediaReferenceInventory(actor, '../etc')).toEqual({ state: 'invalid' });
        expect(mocks.connect).not.toHaveBeenCalled();
    });

    it('queries only permitted CMS collections with exact bounded projected paths', async () => {
        mocks.models.College.exec.mockResolvedValueOnce([{ ...reference, contact: 'do-not-return', url: 'private-test' }]);
        const result = await getMediaReferenceInventory(actor, assetId);
        if (result.state !== 'ok') throw new Error('Expected report');
        expect(result.asset).toEqual({ id: assetId, name: 'Public logo', archived: false, urlAliasCount: 2, recordedUsage: 1 });
        expect(result.groups[0]).toMatchObject({ state: 'complete', records: [{ title: 'College', state: 'published', href: '/admin/colleges/' + reference._id, matches: [{ path: 'logo.mediaId', kind: 'id' }] }] });
        expect(result.groups.slice(1).every(group => group.state === 'restricted')).toBe(true);
        expect(mocks.models.Course.aggregate).not.toHaveBeenCalled();
        expect(JSON.stringify(result)).not.toContain('do-not-return');
        expect(JSON.stringify(result)).not.toContain('private-test');
        const pipeline = mocks.models.College.aggregate.mock.calls[0][0];
        expect(pipeline).toEqual(expect.arrayContaining([
            { $match: expect.objectContaining({ isDeleted: { $ne: true }, $or: expect.arrayContaining([
                { 'logo.url': { $in: ['/uploads/logo.png', 'https://admissions.example.org/uploads/logo.png'] } },
                { 'logo.mediaId': { $in: [new Types.ObjectId(assetId), assetId, assetId.toUpperCase()] } },
            ]) }) },
            { $limit: MEDIA_REFERENCE_LIMIT + 1 },
        ]));
        expect(mocks.models.College.option).toHaveBeenCalledWith({ maxTimeMS: MEDIA_REFERENCE_MAX_TIME_MS, allowDiskUse: false });
        expect(JSON.stringify(mocks.asset.aggregate.mock.calls[0][0])).toContain('usedInCount');
    });

    it('reports sentinel truncation, partial projections, outages and ID-only scope honestly', async () => {
        mocks.asset.exec.mockResolvedValueOnce([{ ...asset, url: 'javascript:alert(1)', isDeleted: true }]);
        mocks.models.College.exec.mockResolvedValueOnce(Array.from({ length: MEDIA_REFERENCE_LIMIT + 1 }, (_, index) => ({ ...reference, _id: String(index) })));
        mocks.models.Course.exec.mockResolvedValueOnce([{ _id: 'c', title: 'Incomplete', status: 'published', matches: [] }]);
        mocks.models.Article.exec.mockRejectedValueOnce(new Error('timeout'));
        const report = await getMediaReferenceInventory({ ...actor, permissions: ['media.read', 'college.read', 'course.read', 'article.read', 'navigation.manage', 'page.manage'] }, assetId);
        if (report.state !== 'ok') throw new Error('Expected report');
        expect(report.asset).toMatchObject({ urlAliasCount: 0, archived: true });
        expect(report.groups.find(group => group.key === 'colleges')).toMatchObject({ state: 'truncated' });
        expect(report.groups.find(group => group.key === 'colleges')?.records).toHaveLength(MEDIA_REFERENCE_LIMIT);
        expect(report.groups.find(group => group.key === 'courses')).toMatchObject({ state: 'partial', records: [] });
        expect(report.groups.find(group => group.key === 'articles')).toMatchObject({ state: 'unavailable', records: [] });
        expect(report.groups.find(group => group.key === 'navigation')).toMatchObject({ state: 'not-checked' });
        expect(report.groups.find(group => group.key === 'pages')).toMatchObject({ state: 'not-checked' });
        expect(mocks.models.NavigationItem.aggregate).not.toHaveBeenCalled();
        expect(JSON.stringify(report)).not.toContain('javascript:');
    });

    it('does not represent a missing asset or unavailable database as an empty reference report', async () => {
        mocks.asset.exec.mockResolvedValueOnce([]);
        expect(await getMediaReferenceInventory(actor, assetId)).toEqual({ state: 'not-found' });
        mocks.connect.mockRejectedValueOnce(new Error('offline'));
        expect(await getMediaReferenceInventory(actor, assetId)).toEqual({ state: 'unavailable' });
        expect(mocks.models.College.aggregate).not.toHaveBeenCalled();
    });

    it('restricts navigation and public setting predicates, and omits raw CMS bodies', () => {
        const candidates = { id: [new Types.ObjectId(assetId)], url: ['/uploads/logo.png'] };
        const navigation = buildMediaReferencePipeline(MEDIA_REFERENCE_FAMILIES.find(family => family.key === 'navigation')!, candidates);
        expect(navigation[0]).toEqual({ $match: { menuKey: { $in: ['header', 'footer', 'legal'] }, visibility: { $in: ['public', 'guest', 'authenticated'] }, $or: [{ url: { $in: candidates.url } }] } });
        const settings = buildMediaReferencePipeline(MEDIA_REFERENCE_FAMILIES.find(family => family.key === 'settings')!, candidates);
        expect(settings[0]).toMatchObject({ $match: { isPublic: true, isSecret: false } });
        const articles = buildMediaReferencePipeline(MEDIA_REFERENCE_FAMILIES.find(family => family.key === 'articles')!, candidates);
        expect(JSON.stringify(articles)).not.toMatch(/contentHtml|revisions|authorName|contact/);
    });
});
