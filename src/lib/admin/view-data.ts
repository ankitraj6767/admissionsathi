import type { AdminField, AdminResource } from '@/config/admin-resources';
import { isClosedAccountTombstone } from '@/lib/auth/closed-account';
import { hasOfficialResourceMarker, reviewedOfficialResourceMetadata } from '@/lib/official-resource-integrity';
import { canonicalHistoricalRanking } from '@/lib/admin/historical-nirf-integrity';

type Doc = Record<string, unknown>;
type Projection = Record<string, 1>;
const safePath = (path: string) => path.split('.').every(part => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(part) && !['__proto__', 'prototype', 'constructor'].includes(part));
const scalar = (value: unknown) => value === null || ['string', 'number', 'boolean'].includes(typeof value);

function pathsProjection(paths: readonly string[]): Projection {
    const unique = [...new Set(paths.filter(safePath))];
    // Mongo rejects overlapping parent/child projections. A declared full
    // field (e.g. an intentional JSON editor) owns its own descendants.
    return Object.fromEntries(unique.filter(path => !unique.some(other => path !== other && path.startsWith(other + '.'))).map(path => [path, 1]));
}
function read(doc: Doc, path: string): unknown {
    return path.split('.').reduce<unknown>((value, key) => value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
        ? (value as Doc)[key] : undefined, doc);
}
function set(doc: Doc, path: string, value: unknown): void {
    if (!safePath(path) || value === undefined) return;
    const parts = path.split('.');
    let current = doc;
    for (const part of parts.slice(0, -1)) {
        if (!Object.hasOwn(current, part) || !current[part] || typeof current[part] !== 'object' || Array.isArray(current[part])) current[part] = {};
        current = current[part] as Doc;
    }
    current[parts[parts.length - 1]] = value;
}
function pickScalars(value: unknown, names: readonly string[]): Doc | undefined {
    if (value === null || !value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const doc = value as Doc;
    return Object.fromEntries(names.filter(name => Object.hasOwn(doc, name) && scalar(doc[name])).map(name => [name, doc[name]]));
}

/** These exact shape fields are the supported image/gallery client/editor input.
 * Unknown nested legacy fields are not passed through to the browser. */
const IMAGE_KEYS = ['url', 'alt', 'width', 'height', 'mediaId'] as const;
const GALLERY_KEYS = ['kind', 'url', 'alt', 'caption', 'width', 'height', 'mediaId', 'videoProvider', 'embedUrl', 'thumbnailUrl', 'displayOrder'] as const;

function editorValue(field: AdminField, value: unknown): unknown {
    if (value === undefined || value === null) return value;
    if (field.type === 'image') return pickScalars(value, IMAGE_KEYS);
    if (field.type === 'gallery') return Array.isArray(value) ? value.flatMap(item => {
        const picked = pickScalars(item, GALLERY_KEYS);
        return picked ? [picked] : [];
    }) : undefined;
    if (field.type === 'json') return value; // explicitly displayed and edited in full
    if (field.type === 'tags' || field.type === 'multiselect') return Array.isArray(value) ? value.filter(scalar) : undefined;
    return scalar(value) ? value : undefined;
}

/** Positive projection only: list columns, title and id. Not search/sort-only
 * fields, hidden detail fields or whole documents. */
export function adminListProjection(resource: AdminResource): Projection {
    return pathsProjection(['_id', resource.titleField, ...resource.columns.map(column => column.name), ...(resource.model === 'User' ? ['selfClosedAt', 'email'] : []), ...(resource.model === 'Ranking' ? ['college','sourceUrl'] : []), ...(resource.model==='Resource'?['officialReference']:[])]);
}
export function adminListViewRow(resource: AdminResource, plain: Doc): Doc {
    const result: Doc = {};
    for (const path of ['_id', resource.titleField]) {
        const value = read(plain, path);
        if (scalar(value)) set(result, path, value);
    }
    for (const column of resource.columns) {
        const value = resource.model==='Resource'&&column.name.startsWith('officialReference.')
            ?read({officialReference:reviewedOfficialResourceMetadata(plain.officialReference)},column.name):read(plain,column.name);
        if (scalar(value)) set(result, column.name, value);
        else if (column.type === 'badge' && Array.isArray(value)) set(result, column.name, value.filter(scalar));
    }
    if (resource.model === 'User' && isClosedAccountTombstone(plain)) result.closedAccount = true;
    if(resource.model==='Ranking'&&canonicalHistoricalRanking(plain))result.historicalRankingLocked=true;
    if(resource.model==='Resource'&&hasOfficialResourceMarker(plain))result.officialResourceLocked=true;
    return result;
}
function detailMetadata(resource: AdminResource): string[] {
    return [
        '_id', resource.titleField, 'status', 'isDeleted', 'updatedAt', ...(resource.model === 'CounsellingBooking' ? ['source'] : []), ...(resource.slugField ? [resource.slugField] : []),
        ...resource.fields.filter(field => field.type === 'reference').map(field => field.name + 'Name'),
    ];
}
/** Detail header and declared editor fields only. Mutation authorization reads
 * continue to use their independent server-only snapshots. */
export function adminDetailProjection(resource: AdminResource): Projection {
    return pathsProjection([...detailMetadata(resource), ...resource.fields.map(field => field.name), ...(resource.model === 'User' ? ['selfClosedAt', 'email'] : []), ...(resource.model==='Resource'?['officialReference']:[])]);
}

export function adminFormViewSnapshot(resource: AdminResource, plain: Doc): Doc {
    const result: Doc = {};
    for (const field of resource.fields) {
        const value=resource.model==='Resource'&&field.name.startsWith('officialReference.')
            ?read({officialReference:reviewedOfficialResourceMetadata(plain.officialReference)},field.name):read(plain,field.name);
        set(result, field.name, editorValue(field, value));
    }
    return result;
}
export function adminDetailViewSnapshot(resource: AdminResource, plain: Doc): Doc {
    const result = adminFormViewSnapshot(resource, plain);
    for (const path of detailMetadata(resource)) {
        const value = read(plain, path);
        if (scalar(value)) set(result, path, value);
    }
    if (resource.model === 'User' && isClosedAccountTombstone(plain)) result.closedAccount = true;
    if(resource.model==='Resource'&&hasOfficialResourceMarker(plain))result.officialResourceLocked=true;
    return result;
}
