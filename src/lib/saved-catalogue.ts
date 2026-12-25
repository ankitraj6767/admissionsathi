export const SAVED_ENTITY_TYPES = ['college', 'course', 'exam', 'article', 'scholarship', 'comparison', 'resource'] as const;
export type SavedEntityType = typeof SAVED_ENTITY_TYPES[number];
const prefixes: Record<Exclude<SavedEntityType, 'comparison'>, string> = {
    college: '/colleges', course: '/courses', exam: '/exams', article: '/articles', scholarship: '/scholarships', resource: '/resources',
};
export function isSavedEntityType(value: unknown): value is SavedEntityType {
    return typeof value === 'string' && SAVED_ENTITY_TYPES.includes(value as SavedEntityType);
}
export function isSavedObjectId(value: unknown): value is string {
    return typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value) && !/\s/.test(value);
}
export function isSavedPublicSlug(value: unknown): value is string {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,139}$/.test(value) && !/\s/.test(value);
}
export function safeSavedLabel(value: unknown): string {
    return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 240) : '';
}
/** Never resolve arbitrary stored strings into browser navigation. */
export function savedCatalogueHref(type: unknown, slug: unknown): string {
    if (!isSavedEntityType(type) || type === 'comparison' || !isSavedPublicSlug(slug)) return '';
    return prefixes[type] + '/' + slug;
}
/** Comparison history links contain only currently published public slugs,
 * never the account owner's private short-share or revocation capability. */
export function savedComparisonHref(slugs: unknown): string {
    if (!Array.isArray(slugs)) return '';
    const valid = [...new Set(slugs.slice(0, 4).filter(isSavedPublicSlug))];
    return valid.length ? '/compare-colleges?colleges=' + valid.map(encodeURIComponent).join(',') : '';
}
export interface SavedCanonicalEntity {
    entityType: SavedEntityType;
    entityId: string;
    name: string;
    slug: string;
    href: string;
    partiallyUnavailable?: boolean;
}
export interface SavedEntityReference { entityType: unknown; entityId: unknown }
export const savedEntityKey = (type: string, id: string) => type + ':' + id.toLowerCase();
