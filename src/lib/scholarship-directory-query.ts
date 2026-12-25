import { COURSE_LEVELS, RESERVATION_CATEGORIES } from '@/config/constants';

export const SCHOLARSHIP_PROVIDERS = ['Government', 'Private', 'Institute', 'NGO', 'International'] as const;
export const SCHOLARSHIP_BENEFITS = ['Full Tuition', 'Partial Tuition', 'Fixed Amount', 'Monthly Stipend', 'Other'] as const;
export const SCHOLARSHIP_DEADLINES = [
    {label:'Listed deadline today or later',value:'today-or-later'},
    {label:'Listed deadline before today',value:'past'},
    {label:'No catalogue deadline recorded',value:'unknown'},
] as const;
export const SCHOLARSHIP_SORTS = [
    {label:'Featured first', value:'default'},
    {label:'Recorded deadline (earliest first)', value:'deadline'},
    {label:'Recorded maximum amount (highest first)', value:'amount'},
];

export interface ScholarshipSearchParams {
    q?: string;
    provider?: string;
    level?: string;
    category?: string;
    course?: string;
    benefit?: string;
    state?: string;
    deadline?: string;
    deadlineFrom?: string;
    deadlineTo?: string;
    sort?: string;
    page?: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 86_400_000, IST = 330 * 60_000;
export function scholarshipDay(value?: string): Date | null {
    if (!value || !DATE.test(value)) return null;
    const parsed = new Date(value + 'T00:00:00.000Z');
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== value || parsed.getUTCFullYear() < 1900 || parsed.getUTCFullYear() > 2200) return null;
    return new Date(parsed.getTime() - IST);
}

export function normalizeScholarshipQuery(input: ScholarshipSearchParams) {
    const params: ScholarshipSearchParams = {};
    const invalid: string[] = [];
    for (const key of ['q','provider','level','category','course','state','deadline','deadlineFrom','deadlineTo','sort','page'] as const) {
        const value = input[key];
        if (value === undefined || value === '') continue;
        if (typeof value !== 'string') { invalid.push(key); continue; }
        const cleaned = value.trim();
        if (cleaned) params[key] = cleaned.slice(0, key === 'q' ? 120 : 160);
    }
    const benefit = input.benefit as string | string[] | undefined;
    const values = (Array.isArray(benefit) ? benefit.slice(0,5) : typeof benefit === 'string' ? [benefit] : []).flatMap(v => typeof v === 'string' ? v.slice(0,160).split(',') : []).map(v => v.trim()).filter(Boolean);
    const benefits = [...new Set(values)];
    if (benefits.some(v => !(SCHOLARSHIP_BENEFITS as readonly string[]).includes(v))) invalid.push('benefit');
    if (benefits.length) params.benefit = benefits.join(',');
    for (const [key, options] of [
        ['provider', SCHOLARSHIP_PROVIDERS], ['level', COURSE_LEVELS], ['category', RESERVATION_CATEGORIES], ['deadline', SCHOLARSHIP_DEADLINES.map(v=>v.value)],
    ] as const) {
        if (params[key] && !(options as readonly string[]).includes(params[key]!)) invalid.push(key);
    }
    for (const key of ['course','state'] as const) {
        if (params[key] && !/^[a-z0-9][a-z0-9-]{0,159}$/.test(params[key]!)) invalid.push(key);
    }
    const start = scholarshipDay(params.deadlineFrom);
    const end = scholarshipDay(params.deadlineTo);
    if (params.deadlineFrom && !start) invalid.push('deadlineFrom');
    if (params.deadlineTo && !end) invalid.push('deadlineTo');
    if (start && end && start > end) invalid.push('deadline range');
    const page = params.page && /^\d{1,6}$/.test(params.page) ? Math.min(1000,Math.max(1,Number(params.page))) : 1;
    params.page = page > 1 ? String(page) : undefined;
    params.sort = SCHOLARSHIP_SORTS.some(v=>v.value===params.sort) && params.sort !== 'default' ? params.sort : undefined;
    return { params, invalid, benefits, page };
}

/** Calendar dates use Indian day boundaries. These filters describe listed
 * dates only, not live portal availability or an academic-year inference. */
export function scholarshipDeadlineConditions(params: ScholarshipSearchParams, now: Date): Record<string, unknown>[] {
    const start = scholarshipDay(params.deadlineFrom);
    const end = scholarshipDay(params.deadlineTo);
    const today = new Date(Math.floor((now.getTime() + IST) / DAY) * DAY - IST);
    const conditions: Record<string, unknown>[] = [];
    if (start || end) conditions.push({ applicationDeadline: { $type:'date', ...(start ? {$gte:start} : {}), ...(end ? {$lt:new Date(end.getTime()+DAY)} : {}) } });
    if (params.deadline === 'today-or-later') conditions.push({applicationDeadline:{$type:'date',$gte:today}});
    if (params.deadline === 'past') conditions.push({applicationDeadline:{$type:'date',$lt:today}});
    if (params.deadline === 'unknown') conditions.push({applicationDeadline:null});
    return conditions;
}
