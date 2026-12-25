/** Read-only catalogue-quality filters and evidence-link safety. */
export const QUALITY_REVIEW_PAGE_SIZE = 20;

export const QUALITY_SCOPES = [
    { key: 'published', label: 'Published only' },
    { key: 'draft', label: 'Drafts' },
    { key: 'in_review', label: 'In review' },
    { key: 'scheduled', label: 'Scheduled' },
    { key: 'archived', label: 'Archived' },
    { key: 'all', label: 'All non-deleted records' },
] as const;

export const QUALITY_FLAGS = [
    { key: 'sampleMarked', label: 'Sample marker', description: 'Explicit demonstration-data notice' },
    { key: 'missingSource', label: 'Missing provenance note', description: 'No recorded source note' },
    { key: 'missingAuthorityReference', label: 'No recognised authority link', description: 'Source note has no link to a recognised authority' },
    { key: 'missingWebsite', label: 'Website missing / unsafe', description: 'No usable HTTPS website address' },
    { key: 'missingFees', label: 'Incomplete fee range', description: 'Missing, negative or inconsistent fee-range values' },
    { key: 'missingPlacement', label: 'No placement metrics', description: 'No usable package or placement-rate figure' },
    { key: 'missingProgrammes', label: 'No linked programmes', description: 'No course associations recorded' },
    { key: 'missingAdmissions', label: 'Admission details missing', description: 'No admission-process content recorded' },
    { key: 'unverified', label: 'Not marked verified', description: 'Editorial verification flag is false or absent' },
] as const;

export type QualityFlag = typeof QUALITY_FLAGS[number]['key'];
export type QualityScope = typeof QUALITY_SCOPES[number]['key'];
export type QualityFilter = 'needs-review' | 'all' | QualityFlag;
export type QualityFlags = Record<QualityFlag, boolean>;
export type QualityCounts = Record<QualityFlag, number> & { total: number; needsReview: number };

export interface CatalogueQualityQuery {
    q: string;
    scope: QualityScope;
    filter: QualityFilter;
    page: number;
}

export function parseCatalogueQualityQuery(params: Record<string, string | string[] | undefined>): CatalogueQualityQuery {
    const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
    const scope = QUALITY_SCOPES.some((item) => item.key === params.scope) ? params.scope as QualityScope : 'published';
    const filter = params.filter === 'all' || QUALITY_FLAGS.some((item) => item.key === params.filter)
        ? params.filter as QualityFilter
        : 'needs-review';
    const page = typeof params.page === 'string' && /^\d{1,4}$/.test(params.page)
        ? Math.min(1000, Math.max(1, Number(params.page))) : 1;
    return { q, scope, filter, page };
}

export function catalogueQualityHref(query: CatalogueQualityQuery, patch: Partial<CatalogueQualityQuery> = {}): string {
    const merged = { ...query, ...patch };
    const params = new URLSearchParams();
    if (merged.q) params.set('q', merged.q);
    if (merged.scope !== 'published') params.set('scope', merged.scope);
    if (merged.filter !== 'needs-review') params.set('filter', merged.filter);
    if (merged.page > 1) params.set('page', String(merged.page));
    const suffix = params.toString();
    return '/admin/catalogue-quality' + (suffix ? '?' + suffix : '');
}

/** Exact host allow-list. Inclusion identifies an evidence source, not factual verification. */
export const AUTHORITY_HOSTS = [
    'nirfindia.org', 'ugc.gov.in', 'aicte-india.org', 'aicte.gov.in',
    'naac.gov.in', 'nbaind.org', 'nmc.org.in', 'education.gov.in',
    'josaa.nic.in', 'nta.ac.in',
] as const;

export const AUTHORITY_REFERENCE_PATTERN = new RegExp(
    '(?:^|[\\s(,])https:\\/\\/(?:www\\.)?(?:' + AUTHORITY_HOSTS.map((host) => host.replace(/\./g, '\\.')).join('|') + ')(?=[/?#\\s]|$)',
    'i',
);

/** A safe link to open manually, not evidence that the website belongs to the institution. */
export function safeCatalogueEvidenceUrl(value: unknown): string | undefined {
    if (typeof value !== 'string' || value.length > 2000 || !WEBSITE_CANDIDATE_PATTERN.test(value.trim())) return undefined;
    try {
        const url = new URL(value);
        const hostname = url.hostname.toLowerCase();
        if (url.protocol !== 'https:' || url.username || url.password || url.port
            || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(hostname)
            || /^\d+(?:\.\d+){3}$/.test(hostname)
            || /(?:^|\.)(?:example\.(?:com|org|net)|invalid|localhost|test|example|local|internal)$/.test(hostname)) return undefined;
        return url.href;
    } catch {
        return undefined;
    }
}

export function isRecognisedAuthorityUrl(value: unknown): boolean {
    const safe = safeCatalogueEvidenceUrl(value);
    if (!safe) return false;
    const host = new URL(safe).hostname.toLowerCase().replace(/^www\./, '');
    return AUTHORITY_HOSTS.some((authority) => authority === host);
}

export function sourceReferences(note: unknown): { url: string; recognisedAuthority: boolean }[] {
    if (typeof note !== 'string') return [];
    const unique = new Set<string>();
    const result: { url: string; recognisedAuthority: boolean }[] = [];
    for (const match of note.matchAll(/https:\/\/[^\s<>"']+/gi)) {
        const reference = safeCatalogueEvidenceUrl(match[0].replace(/[),.;\]]+$/, ''));
        if (!reference || unique.has(reference)) continue;
        unique.add(reference);
        result.push({ url: reference, recognisedAuthority: isRecognisedAuthorityUrl(reference) });
        if (result.length === 6) break;
    }
    return result;
}

/** Placeholder, non-TLS/credentialed/loopback-style inputs are never counted as usable. */
export const WEBSITE_CANDIDATE_PATTERN = /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?=[/?#]|$)[^\s]*$/i;
export const PLACEHOLDER_WEBSITE_PATTERN = /^https:\/\/(?:[a-z0-9-]+\.)*(?:example\.(?:com|org|net)|invalid|localhost|test|example|local|internal)(?=[/?#]|$)/i;
export const IP_WEBSITE_PATTERN = /^https:\/\/(?:0x[0-9a-f]+|\d+)(?:\.(?:0x[0-9a-f]+|\d+))+(?=[/?#]|$)/i;
