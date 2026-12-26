export const MAX_PROGRAMMES = 4;
export const PROGRAMME_COMPARE_PATH = '/compare-programmes';
export const PROGRAMME_COMPARE_STORAGE = 'admissionsathi.public-programme-comparison.v1';
const ID = /^[a-f0-9]{24}$/i;
/** Reject oversized/malformed requests rather than querying a partial selection. */
export function parseProgrammeComparisonIds(input: unknown): string[] | null {
    if (input == null || input === '') return [];
    if (typeof input !== 'string' || input.length > 99) return null;
    const values = input.split(',');
    if (values.length > MAX_PROGRAMMES || values.some(value => !ID.test(value))) return null;
    return [...new Set(values.map(value => value.toLowerCase()))];
}
export function programmeComparisonHref(ids: readonly string[]) {
    const parsed = parseProgrammeComparisonIds(ids.join(','));
    return parsed?.length ? PROGRAMME_COMPARE_PATH + '?programmes=' + parsed.join(',') : PROGRAMME_COMPARE_PATH;
}
export function addProgrammeComparisonId(current: readonly string[], id: string): string[] | null {
    const existing = parseProgrammeComparisonIds(current.join(','));
    if (!existing || !ID.test(id)) return null;
    const normalized = id.toLowerCase();
    if (existing.includes(normalized)) return existing;
    return existing.length < MAX_PROGRAMMES ? [...existing, normalized] : null;
}
