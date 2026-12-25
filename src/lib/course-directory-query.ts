import { COURSE_LEVELS, STUDY_MODES } from '@/config/constants';

export interface CourseSearchParams {
    q?: string; category?: string; level?: string; mode?: string; duration?: string; exam?: string; feeMax?: string; sort?: string; page?: string;
}
const keys = ['q','category','level','mode','duration','exam','feeMax','sort','page'] as const;
const sorts = ['default','colleges','fee-low','fee-high','name-asc','popular','newest'];
export const COURSE_FILTER_LABELS: Record<string,string> = { category:'Stream',level:'Level',mode:'Study mode',duration:'Maximum duration',exam:'Entrance exam',feeMax:'Recorded fee' };

/** Canonical supported single-value facets; keep invalid values visible so
 * the directory can remove them rather than widening the request. */
export function normalizeCourseSearchParams(input: unknown): CourseSearchParams {
    if (!input || typeof input !== 'object') return {};
    const output: CourseSearchParams = {};
    for (const key of keys) {
        const raw = input instanceof URLSearchParams ? input.getAll(key) : (input as Record<string,unknown>)[key];
        const first = (Array.isArray(raw) ? raw.slice(0, 20) : [raw]).find(item => typeof item === 'string' && item.trim());
        if (typeof first !== 'string') continue;
        const value = first.trim().slice(0, key === 'q' ? 80 : 140);
        if (key === 'sort') {
            if (sorts.includes(value)) output.sort = value;
        } else if (key === 'page') {
            if (/^\d+$/.test(value) && Number.isFinite(Number(value)) && Number(value) >= 1) output.page = String(Math.min(10_000, Number(value)));
        } else if (value) output[key] = value;
    }
    return output;
}

export function courseNumericFilter(value: string | undefined, kind: 'duration' | 'fee'): number | undefined {
    if (value === undefined || !(kind === 'duration' ? /^\d+$/.test(value) : /^\d+(?:\.\d{1,2})?$/.test(value))) return undefined;
    const n = Number(value);
    if (!Number.isFinite(n) || n > Number.MAX_SAFE_INTEGER) return undefined;
    if (kind === 'duration') return n >= 1 && n <= 120 ? n : undefined;
    return n >= 0 ? n : undefined;
}
export function invalidCourseFilterKeys(params: CourseSearchParams): string[] {
    const invalid: string[] = [];
    if (params.level && !(COURSE_LEVELS as readonly string[]).includes(params.level)) invalid.push('level');
    if (params.mode && !(STUDY_MODES as readonly string[]).includes(params.mode)) invalid.push('mode');
    for (const key of ['category','exam'] as const) if (params[key] && !/^[a-z0-9][a-z0-9-]{0,139}$/.test(params[key]!)) invalid.push(key);
    if (params.duration !== undefined && courseNumericFilter(params.duration,'duration') === undefined) invalid.push('duration');
    if (params.feeMax !== undefined && courseNumericFilter(params.feeMax,'fee') === undefined) invalid.push('feeMax');
    return invalid;
}

/** Exact stored value, not an inferred current fee range or INR conversion. */
export function recordedCourseFee(value: number | undefined, currency: string | undefined): string {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 'Not recorded';
    const code = currency?.trim().toUpperCase();
    if (!code || !/^[A-Z]{3}$/.test(code)) return value.toLocaleString('en-IN') + ' (currency not recorded)';
    return new Intl.NumberFormat('en-IN',{style:'currency',currency:code,minimumFractionDigits:0,maximumFractionDigits:2}).format(value);
}
