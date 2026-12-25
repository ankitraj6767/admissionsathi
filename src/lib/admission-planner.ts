/**
 * Personal, browser-only application planning state. No institution data is
 * asserted or submitted by this workflow; every target date is user-entered.
 */
export const PLANNER_STORAGE_KEY = 'admission-sathi.planner.v1';
export const MAX_PLAN_ITEMS = 60;
export const MAX_PLAN_TEXT = 240;

export const PLAN_STEPS = [
    { id: 'research', label: 'Research college and programme' },
    { id: 'eligibility', label: 'Confirm eligibility and selection process' },
    { id: 'dates', label: 'Check official application dates' },
    { id: 'documents', label: 'Prepare required documents' },
    { id: 'funding', label: 'Review fees, scholarships and funding' },
    { id: 'submit', label: 'Submit on the college’s official portal' },
    { id: 'follow-up', label: 'Check decision and follow-up actions' },
] as const;

export const PLAN_STATUSES = [
    { id: 'planning', label: 'Planning' },
    { id: 'applied', label: 'Applied' },
    { id: 'counselling', label: 'Interview / counselling' },
    { id: 'offered', label: 'Offer received' },
    { id: 'enrolled', label: 'Enrolled' },
    { id: 'closed', label: 'Not proceeding' },
] as const;

export type PlanStep = (typeof PLAN_STEPS)[number]['id'];
export type PlanStatus = (typeof PLAN_STATUSES)[number]['id'];
export type PlanInput = {
    college: string;
    programme: string;
    targetDate: string;
    /** Optional public college identity, never an admission or programme guarantee. */
    catalogueSlug?: string;
};

export function isPlannerCatalogueSlug(value: unknown): value is string {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,139}$/.test(value);
}

export type PlanItem = PlanInput & {
    id: string;
    status: PlanStatus;
    completed: PlanStep[];
};

const steps = new Set<string>(PLAN_STEPS.map((step) => step.id));
const statuses = new Set<string>(PLAN_STATUSES.map((status) => status.id));

/** Valid Gregorian dates in native input format. No UTC/local conversion. */
export function isPlanDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return false;
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year
        && date.getUTCMonth() === month - 1
        && date.getUTCDate() === day;
}

export function todayDate(date = new Date()): string {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function isActivePlan(item: PlanItem): boolean {
    return item.status !== 'enrolled' && item.status !== 'closed';
}

export function isPastTarget(item: PlanItem, today: string): boolean {
    return isActivePlan(item) && item.status === 'planning'
        && Boolean(item.targetDate) && item.targetDate < today;
}

export function isDuplicatePlan(items: PlanItem[], input: PlanInput, exceptId?: string): boolean {
    const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
    return items.some((item) => item.id !== exceptId
        && (item.catalogueSlug && input.catalogueSlug
            ? item.catalogueSlug === input.catalogueSlug
            : normalize(item.college) === normalize(input.college))
        && normalize(item.programme) === normalize(input.programme));
}

export function validatePlanInput(input: PlanInput): string | null {
    if (!input.college.trim()) return 'Enter the name of a college or university.';
    if (input.college.trim().length > MAX_PLAN_TEXT || input.programme.trim().length > MAX_PLAN_TEXT) {
        return `College and programme names must be ${MAX_PLAN_TEXT} characters or fewer.`;
    }
    if (input.catalogueSlug !== undefined && !isPlannerCatalogueSlug(input.catalogueSlug)) return 'Choose a valid catalogue college.';
    if (input.targetDate && !isPlanDate(input.targetDate)) return 'Choose a valid personal target date.';
    return null;
}

export function createPlan(input: PlanInput, id: string): PlanItem {
    return {
        id,
        college: input.college.trim(),
        programme: input.programme.trim(),
        targetDate: input.targetDate,
        ...(input.catalogueSlug ? { catalogueSlug: input.catalogueSlug } : {}),
        status: 'planning',
        completed: [],
    };
}

export function togglePlanStep(item: PlanItem, step: PlanStep): PlanItem {
    return {
        ...item,
        completed: item.completed.includes(step)
            ? item.completed.filter((value) => value !== step)
            : [...item.completed, step],
    };
}

/** Active plans first, with the closest dated planning target first. */
export function sortPlans(items: PlanItem[]): PlanItem[] {
    return [...items].sort((a, b) => {
        const active = Number(isActivePlan(b)) - Number(isActivePlan(a));
        if (active) return active;
        const aDate = a.status === 'planning' && a.targetDate ? a.targetDate : '9999-12-31';
        const bDate = b.status === 'planning' && b.targetDate ? b.targetDate : '9999-12-31';
        return aDate.localeCompare(bDate);
    });
}

export function encodePlans(items: PlanItem[]): string {
    return JSON.stringify({ version: 1, items });
}

/**
 * Reject unrecognised or corrupted data rather than silently overwriting it.
 * Local storage may have been manually edited or originate from an old client.
 */
export function decodePlans(raw: string | null): PlanItem[] | null {
    if (raw === null) return [];
    try {
        const payload: unknown = JSON.parse(raw);
        if (!payload || typeof payload !== 'object' || !('version' in payload) || payload.version !== 1
            || !('items' in payload) || !Array.isArray(payload.items)
            || payload.items.length > MAX_PLAN_ITEMS) return null;
        const items: PlanItem[] = [];
        const ids = new Set<string>();

        for (const value of payload.items) {
            if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
            const record = value as Record<string, unknown>;
            const { id, college, programme, targetDate, status, completed, catalogueSlug } = record;
            if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id) || ids.has(id)
                || typeof college !== 'string' || typeof programme !== 'string' || typeof targetDate !== 'string'
                || (catalogueSlug !== undefined && !isPlannerCatalogueSlug(catalogueSlug))
                || typeof status !== 'string' || !statuses.has(status)
                || !Array.isArray(completed) || completed.some((step) => typeof step !== 'string' || !steps.has(step))) {
                return null;
            }
            const input: PlanInput = { college: college.trim(), programme: programme.trim(), targetDate,
                ...(isPlannerCatalogueSlug(catalogueSlug) ? { catalogueSlug } : {}) };
            if (validatePlanInput(input) || isDuplicatePlan(items, input)) return null;
            ids.add(id);
            items.push({
                ...input,
                id,
                status: status as PlanStatus,
                completed: [...new Set(completed as PlanStep[])],
            });
        }
        return items;
    } catch {
        return null;
    }
}
