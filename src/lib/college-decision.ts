import { isPlannerCatalogueSlug } from '@/lib/admission-planner';

export const DECISION_STORAGE_KEY = 'admission-sathi.college-decision.v1';
export const MAX_DECISION_CANDIDATES = 8;
export const MAX_DECISION_NAME = 240;
export const MAX_DECISION_NOTE = 400;

/** Student priorities, not institutional ranking factors or admissions odds. */
export const DECISION_CRITERIA = [
    { id: 'programme', label: 'Programme fit', question: 'Review the official programme curriculum, specialisation availability and recognition for your goals.' },
    { id: 'affordability', label: 'Affordability', question: 'Check total tuition, recurring expenses, housing, travel and aid eligibility against your own budget.' },
    { id: 'learning', label: 'Learning environment', question: 'Investigate teaching format, laboratories, mentoring and access to academic support.' },
    { id: 'location', label: 'Location and living', question: 'Check realistic commute, housing arrangements and the location constraints that matter to you.' },
    { id: 'career', label: 'Career preparation', question: 'Review internship support and source-linked outcomes for the relevant programme and reporting year.' },
    { id: 'support', label: 'Campus support and accessibility', question: 'Investigate accessibility, student services, wellbeing and campus support relevant to you.' },
] as const;

export type DecisionCriterion = (typeof DECISION_CRITERIA)[number]['id'];
export type DecisionWeight = 0 | 1 | 2 | 3;
export type DecisionRating = 1 | 2 | 3 | 4 | 5 | null;

export const WEIGHT_OPTIONS = [
    { value: 0, label: 'Not considered' },
    { value: 1, label: 'Low priority' },
    { value: 2, label: 'Medium priority' },
    { value: 3, label: 'High priority' },
] as const;

export const RATING_OPTIONS = [
    { value: 1, label: '1 — Very weak fit' },
    { value: 2, label: '2 — Weak fit' },
    { value: 3, label: '3 — Mixed fit' },
    { value: 4, label: '4 — Good fit' },
    { value: 5, label: '5 — Strong fit' },
] as const;

type CriterionRecord<T> = Record<DecisionCriterion, T>;
export interface DecisionCandidate {
    id: string;
    name: string;
    catalogueSlug?: string;
    ratings: CriterionRecord<DecisionRating>;
    notes: CriterionRecord<string>;
}

export interface DecisionWorksheet {
    weights: CriterionRecord<DecisionWeight>;
    candidates: DecisionCandidate[];
}

export function criterionMap<T>(value: T): CriterionRecord<T> {
    return Object.fromEntries(DECISION_CRITERIA.map((criterion) => [criterion.id, value])) as CriterionRecord<T>;
}

export function emptyDecisionWorksheet(): DecisionWorksheet {
    return { weights: criterionMap<DecisionWeight>(0), candidates: [] };
}

export function createDecisionCandidate(name: string, id: string, catalogueSlug?: string): DecisionCandidate {
    return {
        id, name: name.trim(),
        ...(isPlannerCatalogueSlug(catalogueSlug) ? { catalogueSlug } : {}),
        ratings: criterionMap<DecisionRating>(null),
        notes: criterionMap(''),
    };
}

export function newDecisionId(): string {
    return typeof globalThis.crypto?.randomUUID === 'function'
        ? globalThis.crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function validDecisionName(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= MAX_DECISION_NAME
        && !/[\u0000-\u001f\u007f]/.test(value);
}

function validDecisionNote(value: unknown): value is string {
    return typeof value === 'string' && value.length <= MAX_DECISION_NOTE
        && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export function isDuplicateDecisionCandidate(
    candidates: DecisionCandidate[], name: string, catalogueSlug?: string, exceptId?: string,
): boolean {
    return candidates.some((candidate) => candidate.id !== exceptId
        && (candidate.catalogueSlug && catalogueSlug
            ? candidate.catalogueSlug === catalogueSlug
            : normalize(candidate.name) === normalize(name)));
}

export function validateDecisionCandidate(
    candidates: DecisionCandidate[], name: string, catalogueSlug?: string, exceptId?: string,
): string | null {
    if (!validDecisionName(name)) return `Enter a college name of 1–${MAX_DECISION_NAME} characters.`;
    if (catalogueSlug !== undefined && !isPlannerCatalogueSlug(catalogueSlug)) return 'Choose a valid public college.';
    if (isDuplicateDecisionCandidate(candidates, name, catalogueSlug, exceptId)) return 'This college is already in your worksheet.';
    if (!exceptId && candidates.length >= MAX_DECISION_CANDIDATES) return `You can compare up to ${MAX_DECISION_CANDIDATES} colleges. Remove one to add another.`;
    return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function decodeCriterionRecord<T>(value: unknown, valid: (candidate: unknown) => candidate is T): CriterionRecord<T> | null {
    if (!isRecord(value) || Object.keys(value).length !== DECISION_CRITERIA.length) return null;
    const result: Partial<CriterionRecord<T>> = {};
    for (const { id } of DECISION_CRITERIA) {
        if (!valid(value[id])) return null;
        result[id] = value[id];
    }
    return result as CriterionRecord<T>;
}

const validWeight = (value: unknown): value is DecisionWeight => value === 0 || value === 1 || value === 2 || value === 3;
const validRating = (value: unknown): value is DecisionRating => value === null || value === 1 || value === 2 || value === 3 || value === 4 || value === 5;

/** Reject unknown or corrupt versions rather than destroying prior local work. */
export function decodeDecisionWorksheet(raw: string | null): DecisionWorksheet | null {
    if (raw === null) return emptyDecisionWorksheet();
    if (raw.length > 300_000) return null;
    try {
        const payload: unknown = JSON.parse(raw);
        if (!isRecord(payload) || payload.version !== 1 || !Array.isArray(payload.candidates)
            || payload.candidates.length > MAX_DECISION_CANDIDATES) return null;
        const weights = decodeCriterionRecord(payload.weights, validWeight);
        if (!weights) return null;
        const candidates: DecisionCandidate[] = [];
        const ids = new Set<string>();
        for (const candidate of payload.candidates as unknown[]) {
            if (!isRecord(candidate) || typeof candidate.id !== 'string'
                || !/^[a-zA-Z0-9_-]{1,100}$/.test(candidate.id) || ids.has(candidate.id)
                || !validDecisionName(candidate.name)
                || (candidate.catalogueSlug !== undefined && !isPlannerCatalogueSlug(candidate.catalogueSlug))) return null;
            const ratings = decodeCriterionRecord(candidate.ratings, validRating);
            const notes = decodeCriterionRecord(candidate.notes, validDecisionNote);
            const slug = isPlannerCatalogueSlug(candidate.catalogueSlug) ? candidate.catalogueSlug : undefined;
            if (!ratings || !notes || validateDecisionCandidate(candidates, candidate.name, slug)) return null;
            ids.add(candidate.id);
            candidates.push({ id: candidate.id, name: candidate.name.trim(), ...(slug ? { catalogueSlug: slug } : {}), ratings, notes });
        }
        return { weights, candidates };
    } catch {
        return null;
    }
}

export function encodeDecisionWorksheet(state: DecisionWorksheet): string {
    return JSON.stringify({ version: 1, weights: state.weights, candidates: state.candidates });
}

export interface DecisionAssessment {
    activeCount: number;
    ratedCount: number;
    totalWeight: number;
    ratedWeight: number;
    /** The complete-case weighted mean of the student's own 1–5 ratings. */
    score: number | null;
    missing: DecisionCriterion[];
    tradeOffs: DecisionCriterion[];
}

export function assessDecisionCandidate(candidate: DecisionCandidate, weights: DecisionWorksheet['weights']): DecisionAssessment {
    const active = DECISION_CRITERIA.map(({ id }) => id).filter((id) => weights[id] > 0);
    const reviewed = active.filter((id) => candidate.ratings[id] !== null);
    const missing = active.filter((id) => candidate.ratings[id] === null)
        .sort((a, b) => weights[b] - weights[a]);
    const tradeOffs = reviewed.filter((id) => (candidate.ratings[id] ?? 5) <= 2)
        .sort((a, b) => weights[b] - weights[a] || (candidate.ratings[a] ?? 5) - (candidate.ratings[b] ?? 5));
    const totalWeight = active.reduce((total, id) => total + weights[id], 0);
    const ratedWeight = reviewed.reduce((total, id) => total + weights[id], 0);
    const weightedScore = reviewed.reduce((total, id) => total + weights[id] * (candidate.ratings[id] ?? 0), 0);

    return {
        activeCount: active.length, ratedCount: reviewed.length, totalWeight, ratedWeight, missing, tradeOffs,
        // Do not renormalise an incomplete candidate against its known subset.
        // Only complete assessments with the same user weights are comparable.
        score: totalWeight > 0 && missing.length === 0 ? weightedScore / totalWeight : null,
    };
}

export function formatDecisionScore(score: number | null): string {
    return score === null ? 'Not scored' : score.toFixed(1) + ' / 5';
}
