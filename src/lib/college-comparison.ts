export type ComparisonValue = string | number | null;
export type ComparisonSourceStatus = 'demonstration' | 'source-recorded' | 'unverified';

export interface ComparisonRow {
    label: string;
    group: string;
    values: ComparisonValue[];
    /** Mark the strongest recorded rank only when all numeric values share a known scope. */
    higherIsBetter?: boolean;
    comparisonKeys?: (string | null)[];
    /** Exact public issuer link for this rank cell, never free-form source notes. */
    sourceUrls?: (string | null)[];
    description?: string;
}

export const COMPARISON_MAX = 4;
export const COMPARISON_NOT_REPORTED = 'Not reported';

export function normalizeComparisonSlugs(raw: unknown, max: number = COMPARISON_MAX): string[] {
    if (!Number.isFinite(max) || max < 1) return [];
    max = Math.min(COMPARISON_MAX, Math.floor(max));
    const values = (Array.isArray(raw) ? raw.slice(0, 40) : [raw])
        .filter((value): value is string => typeof value === 'string');
    const unique = new Set<string>();
    for (const value of values) {
        for (const candidate of value.slice(0, 4096).split(',')) {
            const slug = candidate.trim().toLowerCase();
            if (/^[a-z0-9][a-z0-9-]{0,139}$/.test(slug)) unique.add(slug);
            if (unique.size >= max) return [...unique];
        }
    }
    return [...unique];
}

export function comparisonSourceStatus(verified: boolean | undefined, sourceNote: string | undefined): ComparisonSourceStatus {
    if (/demonstration data|illustrative samples?|synthetic data|development sample|demo data/i.test(sourceNote ?? '')) {
        return 'demonstration';
    }
    return verified && Boolean(sourceNote?.trim()) ? 'source-recorded' : 'unverified';
}

export function readableComparisonText(value: string | null | undefined): string | null {
    const cleaned = typeof value === 'string' ? value.trim() : null;
    return !cleaned || /^(?:—|–|-|n\/?a|not reported|unknown|not available|not recorded|not verified|not confirmed|unverified)$/i.test(cleaned) ? null : cleaned;
}

export function reportedComparisonNumber(value: number | null | undefined): number | null {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

/** A zero default is not a student rating when nobody has reviewed it. */
export function reportedStudentRating(overall: number | undefined, count: number | undefined): number | null {
    return typeof count === 'number' && Number.isInteger(count) && count > 0
        && typeof overall === 'number' && Number.isFinite(overall) && overall > 0 && overall <= 5
        ? overall : null;
}

export function reportedYear(value: number | undefined): number | null {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1800 && value <= 2100 ? value : null;
}

export function rankingScope(
    status: ComparisonSourceStatus,
    year: number | undefined,
    category: string | undefined,
): string | null {
    const validYear = reportedYear(year);
    const validCategory = readableComparisonText(category);
    return status === 'source-recorded' && validYear !== null && validCategory
        ? `${validYear}:${validCategory.toLowerCase().replace(/\s+/g, ' ')}`
        : null;
}

/** Missing or different years/categories must not be crowned a "best" rank. */
export function bestComparisonIndexes(row: ComparisonRow): Set<number> {
    if (row.higherIsBetter === undefined || !row.comparisonKeys || row.comparisonKeys.length !== row.values.length) return new Set();
    const numeric = row.values.flatMap((value, index) =>
        typeof value === 'number' && Number.isInteger(value) && value > 0 ? [{ value, index, scope: row.comparisonKeys?.[index] }] : []);
    if (numeric.length < 2 || !numeric[0].scope || numeric.some((entry) => entry.scope !== numeric[0].scope)) return new Set();
    const values = numeric.map((entry) => entry.value);
    const best = row.higherIsBetter ? Math.max(...values) : Math.min(...values);
    // Ties aren't useful "winners" and avoid visually exaggerating identical ranks.
    if (values.filter((value) => value === best).length !== 1) return new Set();
    return new Set(numeric.filter((entry) => entry.value === best).map((entry) => entry.index));
}

export function comparisonValueMissing(value: ComparisonValue): boolean {
    return value === null || value === undefined
        || (typeof value === 'number' ? !Number.isFinite(value) || value < 0 : readableComparisonText(value) === null);
}

export function comparisonRowHasDifferences(row: ComparisonRow): boolean {
    if (row.values.length < 2) return false;
    const normalized = row.values.map((value) => comparisonValueMissing(value) ? null
        : typeof value === 'string' ? value.trim().toLowerCase() : value);
    const keys = row.comparisonKeys?.map((key) => key ?? null);
    return new Set(normalized).size > 1 || Boolean(keys && new Set(keys).size > 1);
}

/** Formats missing values explicitly, preserving actual zeros and reporting years. */
export function formatComparisonValue(label: string, value: string | number | null): string {
    if (comparisonValueMissing(value)) return COMPARISON_NOT_REPORTED;
    if (typeof value === 'number') {
        const lower = label.toLowerCase();
        if (lower.includes('fee') || lower.includes('package')) return '₹ ' + value.toLocaleString('en-IN',{minimumFractionDigits:Number.isInteger(value)?0:2,maximumFractionDigits:2});
        if (lower.includes('rating')) return value.toLocaleString('en-IN',{minimumFractionDigits:1,maximumFractionDigits:2});
        if (lower.includes('year') || lower === 'established') return String(value);
        if (lower.includes('rank')) return `#${value}`;
        if (lower.includes('(%)')) return `${value.toLocaleString('en-IN')}%`;
        return value.toLocaleString('en-IN');
    }
    return value ?? COMPARISON_NOT_REPORTED;
}
