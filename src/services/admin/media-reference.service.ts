import 'server-only';
import { Types, type PipelineStage } from 'mongoose';
import { connectToDatabase, mongoose } from '@/db/connect';
import { MediaAsset } from '@/db/models/site.model';
import '@/db/models/college.model';
import '@/db/models/course.model';
import '@/db/models/content.model';
import { siteConfig } from '@/config/site';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { MEDIA_REFERENCE_FAMILIES, MEDIA_REFERENCE_LIMIT, MEDIA_REFERENCE_MAX_TIME_MS, mediaUrlAliases, type MediaField, type ReferenceFamily } from '@/lib/admin/media-references';

type Expr = Record<string, unknown>;
type Candidates = { id: (Types.ObjectId | string)[]; url: string[] };
const asArray = (expression: unknown): Expr => ({ $cond: [{ $isArray: expression }, expression, [expression]] });
const flatten = (expression: unknown): Expr => ({
    $reduce: { input: asArray(expression), initialValue: [], in: { $concatArrays: ['$$value', asArray('$$this')] } },
});
const asText = (field: string, max: number): Expr => ({
    $substrCP: [{ $convert: { input: field, to: 'string', onError: '', onNull: '' } }, 0, max],
});

/**
 * Query exact equality only on reviewed paths. Project boolean field matches
 * instead of returning image objects, arbitrary Mixed config, HTML, contact
 * metadata, user ids, or media URLs to the application.
 */
export function buildMediaReferencePipeline(family: ReferenceFamily, candidates: Candidates): PipelineStage[] {
    const fields = family.fields.filter(field => candidates[field.kind].length > 0);
    if (!fields.length) return [{ $match: { _id: { $exists: false } } }, { $limit: 1 }];
    return [
        { $match: { ...family.filter, $or: fields.map(field => ({ [field.path]: { $in: candidates[field.kind] } })) } },
        { $sort: { _id: 1 } },
        { $limit: MEDIA_REFERENCE_LIMIT + 1 },
        { $project: {
            _id: 1, title: asText('$' + family.titleField, 200), status: asText('$status', 40),
            ...(family.key === 'homepage' ? { enabled: '$isEnabled', sectionKey: asText('$key', 60) } : {}),
            ...(family.key === 'navigation' ? { menuKey: asText('$menuKey', 40) } : {}),
            ...(family.key === 'settings' ? { settingKey: asText('$key', 100) } : {}),
            matches: {
                $filter: {
                    input: fields.map(field => ({
                        path: field.path, kind: field.kind,
                        // Supports scalar, gallery arrays and nested homepage
                        // groups/items or columns/links. No unbounded recursion.
                        matched: { $gt: [{ $size: { $setIntersection: [flatten(flatten('$' + field.path)), candidates[field.kind]] } }, 0] },
                    })),
                    as: 'field', cond: '$$field.matched',
                },
            },
        } },
    ];
}

interface RawReference {
    _id: unknown; title: string; status: string; enabled?: boolean; sectionKey?: string; menuKey?: string; settingKey?: string;
    matches?: (MediaField & { matched: boolean })[];
}
export interface ReferenceRecord {
    id: string; title: string; state: string; location?: string; href: string; matches: MediaField[];
}
export interface MediaReferenceGroup {
    key: string; label: string;
    state: 'complete' | 'truncated' | 'partial' | 'restricted' | 'unavailable' | 'not-checked';
    records: ReferenceRecord[];
}
export type MediaReferenceResult =
    | { state: 'invalid' | 'not-found' | 'unavailable' }
    | { state: 'ok'; asset: { id: string; name: string; archived: boolean; urlAliasCount: number; recordedUsage: number }; groups: MediaReferenceGroup[] };

export async function getMediaReferenceInventory(actor: Pick<SessionActor, 'roles' | 'permissions'>, assetId: unknown): Promise<MediaReferenceResult> {
    if (!isStaff(actor) || !can(actor, 'media.read')) throw new AuthorizationError();
    if (typeof assetId !== 'string' || !/^[a-f0-9]{24}$/i.test(assetId)) return { state: 'invalid' };
    type SelectedAsset = { _id: unknown; originalName?: string; url?: string; secureUrl?: string; mimeType?: string; isDeleted?: boolean; usageCount?: number; usedInCount?: number };
    let asset: SelectedAsset | undefined;
    try {
        await connectToDatabase();
        // Selected asset only, including archived library metadata; compute
        // the recorded pointer count without reading raw usedIn document IDs.
        [asset] = await MediaAsset.aggregate<SelectedAsset>([
            { $match: { _id: new Types.ObjectId(assetId) } }, { $limit: 1 },
            { $project: { _id: 1, originalName: 1, url: 1, secureUrl: 1, mimeType: 1, isDeleted: 1, usageCount: 1,
                usedInCount: { $size: { $cond: [{ $isArray: '$usedIn' }, '$usedIn', []] } } } },
        ]).option({ maxTimeMS: MEDIA_REFERENCE_MAX_TIME_MS, allowDiskUse: false }).exec();
    } catch { return { state: 'unavailable' }; }
    if (!asset) return { state: 'not-found' };

    const resolvedId = String(asset._id);
    const urls = mediaUrlAliases(asset, siteConfig.url);
    const candidates = { id: [new Types.ObjectId(resolvedId), resolvedId, resolvedId.toUpperCase()], url: urls };
    const groups: MediaReferenceGroup[] = [];
    // One bounded query per permitted collection, sequentially, to avoid
    // overwhelming the shared cluster on a single asset inspection.
    for (const family of MEDIA_REFERENCE_FAMILIES) {
        const summary = { key: family.key, label: family.label };
        if (!can(actor, family.permission)) {
            groups.push({ ...summary, state: 'restricted', records: [] });
            continue;
        }
        if (family.fields.every(field => !candidates[field.kind].length)) {
            groups.push({ ...summary, state: 'not-checked', records: [] });
            continue;
        }
        try {
            const model = mongoose.models[family.model];
            if (!model) throw new Error('Model unavailable');
            const found = await model.aggregate<RawReference>(buildMediaReferencePipeline(family, candidates))
                .option({ maxTimeMS: MEDIA_REFERENCE_MAX_TIME_MS, allowDiskUse: false }).exec();
            const records: ReferenceRecord[] = [];
            let inconsistent = false;
            for (const row of found.slice(0, MEDIA_REFERENCE_LIMIT)) {
                const matches = (row.matches ?? []).filter(item => item.matched && family.fields.some(field => field.path === item.path && field.kind === item.kind))
                    .map(({ path, kind }) => ({ path, kind }));
                if (!matches.length) { inconsistent = true; continue; }
                const id = String(row._id);
                records.push({
                    id, title: row.title || 'Untitled CMS record',
                    state: family.key === 'homepage' ? (row.enabled === true ? 'Enabled section' : row.enabled === false ? 'Disabled section' : 'Enabled state not recorded') : row.status || 'Status not recorded',
                    location: row.sectionKey || row.menuKey || row.settingKey || undefined,
                    href: family.directEditor ? family.editorPath + '/' + encodeURIComponent(id) : family.editorPath,
                    matches,
                });
            }
            const missingUrlChecks = !urls.length && family.fields.some(field => field.kind === 'url');
            groups.push({ ...summary, state: found.length > MEDIA_REFERENCE_LIMIT ? 'truncated' : inconsistent || missingUrlChecks ? 'partial' : 'complete', records });
        } catch {
            groups.push({ ...summary, state: 'unavailable', records: [] });
        }
    }
    return { state: 'ok', asset: {
        id: resolvedId, name: asset.originalName || 'Unnamed media asset', archived: asset.isDeleted === true,
        urlAliasCount: urls.length, recordedUsage: Math.max(typeof asset.usageCount === 'number' && Number.isFinite(asset.usageCount) ? asset.usageCount : 0, typeof asset.usedInCount === 'number' && Number.isFinite(asset.usedInCount) ? asset.usedInCount : 0),
    }, groups };
}
