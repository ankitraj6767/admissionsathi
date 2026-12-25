import { EXAM_CATEGORIES, EXAM_LEVELS, EXAM_MODES } from '@/config/constants';
export interface ExamSearchParams {
    q?: string; category?: string; level?: string; mode?: string; year?: string; sort?: string; page?: string;
}
const keys = ['q','category','level','mode','year','sort','page'] as const;
const sorts = ['default','upcoming','popular','name-asc'];
export const EXAM_FILTER_LABELS: Record<string,string> = { category:'Category',level:'Level',mode:'Recorded exam mode',year:'Exam cycle year' };

export function normalizeExamSearchParams(input: unknown): ExamSearchParams {
    if (!input || typeof input !== 'object') return {};
    const output: ExamSearchParams = {};
    for (const key of keys) {
        const raw = input instanceof URLSearchParams ? input.getAll(key) : (input as Record<string,unknown>)[key];
        const first = (Array.isArray(raw) ? raw.slice(0,20) : [raw]).find(value => typeof value === 'string' && value.trim());
        if (typeof first !== 'string') continue;
        const value = first.trim().slice(0,key === 'q' ? 80 : 140);
        if (key === 'sort') { if (sorts.includes(value)) output.sort = value; }
        else if (key === 'page') {
            if (/^\d+$/.test(value) && Number.isFinite(Number(value)) && Number(value)>=1) output.page=String(Math.min(10_000,Number(value)));
        } else if (value) output[key]=value;
    }
    return output;
}
export function examCycleYear(value?: string): number | undefined {
    return value && /^\d{4}$/.test(value) && Number(value)>=2000 && Number(value)<=2100 ? Number(value) : undefined;
}
export function invalidExamFilterKeys(params: ExamSearchParams): string[] {
    const invalid: string[] = [];
    for (const [key,options] of Object.entries({category:EXAM_CATEGORIES,level:EXAM_LEVELS,mode:EXAM_MODES})) {
        const value=params[key as keyof ExamSearchParams];
        if (value && !(options as readonly string[]).includes(value)) invalid.push(key);
    }
    if (params.year !== undefined && examCycleYear(params.year) === undefined) invalid.push('year');
    return invalid;
}
