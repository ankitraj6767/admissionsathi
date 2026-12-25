import { APPROVAL_BODIES, ACCREDITATIONS, OWNERSHIP_TYPES, STUDY_MODES } from '@/config/constants';

export interface CollegeSearchParams {
    q?: string;
    state?: string;
    city?: string;
    course?: string;
    category?: string;
    exam?: string;
    ownership?: string;
    approval?: string;
    accreditation?: string;
    ranking?: string;
    feeMax?: string;
    mode?: string;
    rating?: string;
    hostel?: string;
    placement?: string;
    sort?: string;
    page?: string;
}

const keys = ['q','state','city','course','category','exam','ownership','approval','accreditation','ranking','feeMax','mode','rating','hostel','placement','sort','page'] as const satisfies readonly (keyof CollegeSearchParams)[];
const multiKeys = new Set<keyof CollegeSearchParams>(['ownership', 'approval', 'accreditation']);
const validSorts = ['relevance','ranking','rating','fee-low','fee-high','placement','name-asc','newest'];
export const COLLEGE_MAX_PAGE = 10_000;

/** Normalize real Next query values (including repeated keys) to canonical,
 * supported filter names. Retain invalid selections so they can be removed
 * and fail closed rather than silently broadening a search. */
export function normalizeCollegeSearchParams(input: unknown): CollegeSearchParams {
    if (!input || typeof input !== 'object') return {};
    const normalized: CollegeSearchParams = {};
    for (const key of keys) {
        const raw = input instanceof URLSearchParams
            ? input.getAll(key)
            : (input as Record<string, unknown>)[key];
        const candidates = (Array.isArray(raw) ? raw.slice(0, 20) : [raw]).filter((value): value is string => typeof value === 'string');
        const values = multiKeys.has(key) ? [...new Set(candidates.flatMap(value => value.split(',')).map(value => value.trim().slice(0, 140)).filter(Boolean))] : [];
        const value = multiKeys.has(key) ? values.join(',').slice(0, 400) : (candidates[0] ?? '').trim().slice(0, key === 'q' ? 80 : 140);
        if (!value) continue;
        if (key === 'sort') {
            if (validSorts.includes(value)) normalized.sort = value;
            continue;
        }
        if (key === 'page') {
            const page = Number(value);
            if (Number.isFinite(page) && page >= 1) normalized.page = String(Math.min(COLLEGE_MAX_PAGE, Math.floor(page)));
            continue;
        }
        if (key === 'hostel' && ['false','0'].includes(value)) continue;
        normalized[key] = key === 'hostel' && value === '1' ? 'true' : value;
    }
    return normalized;
}

const enums = { ownership: OWNERSHIP_TYPES, approval: APPROVAL_BODIES, accreditation: ACCREDITATIONS, mode: STUDY_MODES } as const;
const referenceKeys = ['state','city','course','category','exam'] as const;
export const COLLEGE_FILTER_LABELS: Record<string, string> = {
    ownership: 'Ownership', approval: 'Approvals', accreditation: 'Accreditation', mode: 'Study mode',
    state: 'State', city: 'City', course: 'Course', category: 'Stream', exam: 'Exam',
    ranking: 'NIRF rank', feeMax: 'Annual fee', rating: 'Stored catalogue rating', hostel: 'Hostel', placement: 'Placement rate',
};
export function collegeNumericFilter(value?: string): number | undefined {
    return value !== undefined && /^(?:\d+)(?:\.\d+)?$/.test(value) && Number.isFinite(Number(value)) ? Number(value) : undefined;
}
export function invalidCollegeFilterKeys(params: CollegeSearchParams): string[] {
    const invalid: string[] = [];
    for (const key of Object.keys(enums) as (keyof typeof enums)[]) {
        const value = params[key];
        if (value && value.split(',').some(item => !(enums[key] as readonly string[]).includes(item))) invalid.push(key);
    }
    if (params.mode?.includes(',') && !invalid.includes('mode')) invalid.push('mode');
    for (const key of referenceKeys) if (params[key] && !/^[a-z0-9][a-z0-9-]{0,139}$/.test(params[key]!)) invalid.push(key);
    const rules = { ranking: (n: number) => Number.isSafeInteger(n) && n > 0, feeMax: (n: number) => Number.isSafeInteger(n) && n >= 0, rating: (n: number) => n >= 0 && n <= 5, placement: (n: number) => n >= 0 && n <= 100 };
    for (const key of Object.keys(rules) as (keyof typeof rules)[]) {
        if (params[key] === undefined) continue;
        const n = collegeNumericFilter(params[key]);
        if (n === undefined || !rules[key](n)) invalid.push(key);
    }
    if (params.hostel && params.hostel !== 'true') invalid.push('hostel');
    return invalid;
}
