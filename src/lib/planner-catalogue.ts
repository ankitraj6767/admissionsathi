import { isPlannerCatalogueSlug, MAX_PLAN_TEXT } from '@/lib/admission-planner';
import { normalizeComparisonSlugs } from '@/lib/college-comparison';

export const PLANNER_CATALOGUE_LIMIT = 4;
export const PLANNER_PROGRAMME_LIMIT = 30;

export interface PlannerCatalogueCollege {
    slug: string;
    name: string;
    location: string;
    /** Source-linked active programme titles associated with this institution. */
    programmes: string[];
}

export interface PlannerCatalogueResponse {
    colleges: PlannerCatalogueCollege[];
    missingCount: number;
}

export function normalizePlannerCatalogueSlugs(value: unknown): string[] {
    return normalizeComparisonSlugs(value, PLANNER_CATALOGUE_LIMIT);
}

/** An optional discovery/review link contains only up to four plain public slugs. */
export function plannerLinkedColleges(values: readonly string[]): string[] | null {
    if (values.length === 0) return [];
    if (values.length > PLANNER_CATALOGUE_LIMIT || values.some((value) => !isPlannerCatalogueSlug(value))) return null;
    return [...new Set(values)];
}

export function plannerCatalogueSelectionHref(slugs: string[]): string {
    const selected = plannerLinkedColleges(slugs);
    if (!selected?.length) return '/admission-planner';
    const query = new URLSearchParams();
    for (const slug of selected) query.append('college', slug);
    return `/admission-planner?${query.toString()}#catalogue-import`;
}

export function plannerCatalogueHref(slug: string): string {
    return plannerCatalogueSelectionHref([slug]);
}

export function validCatalogueLabel(value: unknown): value is string {
    return typeof value === 'string'
        && value.trim().length > 0 && value.trim().length <= MAX_PLAN_TEXT
        && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
}

/** Validate the server response before adding any public names to the private planner. */
export function parsePlannerCatalogueResponse(value: unknown, requested: string[]): PlannerCatalogueResponse | null {
    if (!value || typeof value !== 'object' || !('colleges' in value) || !Array.isArray(value.colleges)
        || value.colleges.length > PLANNER_CATALOGUE_LIMIT) return null;

    const colleges: PlannerCatalogueCollege[] = [];
    const seen = new Set<string>();
    for (const candidate of value.colleges as unknown[]) {
        if (!candidate || typeof candidate !== 'object') return null;
        const row = candidate as Record<string, unknown>;
        if (!isPlannerCatalogueSlug(row.slug) || !requested.includes(row.slug) || seen.has(row.slug)
            || !validCatalogueLabel(row.name) || typeof row.location !== 'string' || row.location.length > 300
            || !Array.isArray(row.programmes) || row.programmes.length > PLANNER_PROGRAMME_LIMIT
            || !row.programmes.every(validCatalogueLabel)) return null;
        seen.add(row.slug);
        const programmes = [...new Set(row.programmes.map((name) => name.trim()))];
        colleges.push({ slug: row.slug, name: row.name.trim(), location: row.location, programmes });
    }

    return { colleges, missingCount: requested.filter((slug) => !seen.has(slug)).length };
}
