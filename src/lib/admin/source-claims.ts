import { ConflictError } from '@/lib/action-helpers';
import { isDemoLoanProvider } from '@/lib/finance/catalogue-trust';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';

type RecordValues = Record<string, unknown>;

const EVIDENCE_FIELDS = ['sourceUrl', 'sourceRetrievedAt', 'sourceNote'] as const;
const CLAIM_FIELDS: Record<string, readonly string[]> = {
    Ranking: ['college', 'publisher', 'year', 'categoryName', 'rank', 'score'],
    LoanProvider: [
        'name', 'slug', 'providerType', 'summary', 'detailsHtml', 'eligibilityHtml', 'applyUrl',
        'sourceScope', 'interestRateMin', 'interestRateMax', 'maxLoanAmount', 'maxLoanAmountWithoutCollateral',
        'collateralRequiredAbove', 'processingFeePercent', 'processingFeeNote', 'moratoriumMonths',
        'maxTenureYears', 'processingTimeDays', 'coversAbroad', 'documentsRequired',
    ],
    ExamDate: ['exam', 'examYear', 'event', 'description', 'startDate', 'endDate', 'isTentative', 'sessionLabel'],
    Scholarship: [
        'name', 'provider', 'providerType', 'benefitType', 'amountMin', 'amountMax', 'amountNote',
        'description', 'detailsHtml', 'eligibilityHtml', 'documentsRequired', 'targetLevels',
        'targetCategories', 'targetCourses', 'targetStates', 'minPercentage', 'maxFamilyIncome',
        'genderRestriction', 'applicationStart', 'applicationDeadline', 'applicationUrl',
    ],
};

export function hasSourceClaimPolicy(model: string): boolean {
    return Object.hasOwn(CLAIM_FIELDS, model);
}

export function isSourceClaimField(model: string, field: string): boolean {
    return hasSourceClaimPolicy(model) && [...CLAIM_FIELDS[model], ...EVIDENCE_FIELDS].includes(field);
}

/** Older forms can omit newly exposed evidence/claim fields rather than erase them. */
export function preserveOmittedSourceClaimFields(model: string, provided: RecordValues, parsed: RecordValues): RecordValues {
    if (!hasSourceClaimPolicy(model)) return parsed;
    const result = { ...parsed };
    for (const field of [...CLAIM_FIELDS[model], ...EVIDENCE_FIELDS]) {
        if (!Object.hasOwn(provided, field)) delete result[field];
    }
    return result;
}

/** Bounded fields required for activation preflight and concurrent-write guard. */
export function sourceClaimGuardFields(model: string): string[] {
    if (!hasSourceClaimPolicy(model)) return [];
    const structural = model === 'Ranking' ? ['college', 'publisher', 'categoryName', 'year', 'rank', 'score']
        : model === 'ExamDate' ? ['exam', 'event', 'examYear', 'startDate', 'endDate', 'isTentative']
        : model === 'LoanProvider' ? CLAIM_FIELDS.LoanProvider
        : ['name', 'provider', 'benefitType', 'amountMin', 'amountMax', 'minPercentage', 'maxFamilyIncome', 'applicationStart', 'applicationDeadline', 'applicationUrl'];
    return [...EVIDENCE_FIELDS, ...structural];
}

function publicStatus(model: string, value: unknown): boolean {
    return model === 'Scholarship' || model === 'LoanProvider' ? value === 'published' || value === 'scheduled' : value === 'active';
}

function day(value: unknown): string | undefined {
    if (!value) return undefined;
    if (typeof value === 'string' && !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value)) return undefined;
    const date = value instanceof Date ? value : typeof value === 'string' ? new Date(value) : undefined;
    if (!date || !Number.isFinite(date.getTime())) return undefined;
    const normalized = date.toISOString().slice(0, 10);
    if (typeof value === 'string' && normalized !== value.slice(0, 10)) return undefined;
    return normalized;
}

function indiaToday(now: Date): string {
    return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function validPublicEvidenceUrl(value: unknown): boolean {
    const safe = safeCatalogueEvidenceUrl(value);
    if (!safe) return false;
    const parsed = new URL(safe);
    const sensitiveKey = /^(?:token|access[_-]?token|auth|authorization|api[_-]?key|password|secret|signature|session(?:[_-]?id)?|sid|credential|x-amz-.*)$/i;
    const fragmentParams = new URLSearchParams(parsed.hash.slice(1));
    for (const key of [...parsed.searchParams.keys(), ...fragmentParams.keys()]) {
        if (sensitiveKey.test(key)) return false;
    }
    return true;
}

function comparable(value: unknown): unknown {
    if (value === undefined || value === null || value === '') return null;
    if (value instanceof Date) return day(value);
    if (Array.isArray(value)) return value.length ? value.map(comparable) : null;
    if (typeof value === 'object' && '_bsontype' in value && value._bsontype === 'ObjectId') return String(value);
    return typeof value === 'string' ? value.trim() || null : value;
}

function differs(field: string, before: unknown, after: unknown): boolean {
    if (field === 'isTentative' && !before && after === false) return false;
    return JSON.stringify(comparable(before)) !== JSON.stringify(comparable(after));
}

function optionalNonnegative(value: unknown, label: string, max = Number.POSITIVE_INFINITY): void {
    if (value === null || value === undefined || value === '') return;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
        throw new ConflictError(label + ' must be a valid non-negative number.');
    }
}

function validateRange(values: RecordValues, start: string, end: string, label: string) {
    const from = day(values[start]), to = day(values[end]);
    if ((values[start] && !from) || (values[end] && !to) || (from && to && from > to)) {
        throw new ConflictError(label + ' dates are invalid or out of order.');
    }
}

function validateClaims(model: string, values: RecordValues) {
    if (model === 'Ranking' || model === 'ExamDate') {
        const year = model === 'Ranking' ? values.year : values.examYear;
        if (typeof year !== 'number' || !Number.isInteger(year) || year < 2000 || year > 2100) {
            throw new ConflictError('Enter a valid integer reporting year (2000–2100).');
        }
    }
    if (model === 'Ranking') {
        if (typeof values.rank !== 'number' || !Number.isInteger(values.rank) || values.rank < 1) {
            throw new ConflictError('Ranking must be a positive integer.');
        }
        optionalNonnegative(values.score, 'Ranking score');
    }
    if (model === 'ExamDate') {
        validateRange(values, 'startDate', 'endDate', 'Exam event');
        if (!day(values.startDate) && values.isTentative !== true) {
            throw new ConflictError('Enter an exam event date or explicitly mark the event tentative.');
        }
    }
    if (model === 'LoanProvider') {
        if (values.sourceScope !== 'identity-only') throw new ConflictError('Choose identity-only evidence scope for the lender profile.');
        if (values.applyUrl && !validPublicEvidenceUrl(values.applyUrl)) throw new ConflictError('Use a public HTTPS lender/application link without credentials.');
        optionalNonnegative(values.interestRateMin, 'Recorded minimum interest rate', 100);
        optionalNonnegative(values.interestRateMax, 'Recorded maximum interest rate', 100);
        optionalNonnegative(values.processingFeePercent, 'Recorded processing fee', 100);
        optionalNonnegative(values.maxLoanAmount, 'Recorded maximum amount');
        optionalNonnegative(values.maxLoanAmountWithoutCollateral, 'Recorded collateral-free limit');
        optionalNonnegative(values.collateralRequiredAbove, 'Recorded collateral threshold');
        optionalNonnegative(values.moratoriumMonths, 'Recorded moratorium', 120);
        optionalNonnegative(values.maxTenureYears, 'Recorded tenure', 30);
        if (typeof values.interestRateMin === 'number' && typeof values.interestRateMax === 'number' && values.interestRateMin > values.interestRateMax) {
            throw new ConflictError('Recorded minimum rate must not exceed the recorded maximum rate.');
        }
        if (typeof values.maxLoanAmount === 'number' && typeof values.maxLoanAmountWithoutCollateral === 'number' && values.maxLoanAmountWithoutCollateral > values.maxLoanAmount) {
            throw new ConflictError('Recorded collateral-free limit must not exceed the recorded maximum amount.');
        }
    }
    if (model === 'Scholarship') {
        optionalNonnegative(values.amountMin, 'Minimum benefit');
        optionalNonnegative(values.amountMax, 'Maximum benefit');
        optionalNonnegative(values.minPercentage, 'Minimum marks', 100);
        optionalNonnegative(values.maxFamilyIncome, 'Maximum family income');
        if (typeof values.amountMin === 'number' && typeof values.amountMax === 'number' && values.amountMin > values.amountMax) {
            throw new ConflictError('Minimum benefit cannot exceed the maximum benefit.');
        }
        validateRange(values, 'applicationStart', 'applicationDeadline', 'Scholarship application');
        if (values.applicationUrl && !validPublicEvidenceUrl(values.applicationUrl)) {
            throw new ConflictError('Application URL must be a public HTTPS link without credentials.');
        }
    }
}

/**
 * Preserve imported/legacy public records on unrelated edits; enforce complete
 * source claims on publication, activation, restoration or substantive changes.
 * Drafts and disabling remain possible. This records editorial evidence, not
 * independent verification of the remote page.
 */
export function validateSourceClaimMutation(
    model: string, previous: RecordValues | null, patch: RecordValues,
    options: { restore?: boolean; now?: Date } = {},
): void {
    if (!hasSourceClaimPolicy(model)) return;
    const next = { ...previous, ...patch };
    const status = next.status ?? (model === 'Scholarship' || model === 'LoanProvider' ? 'draft' : 'active');
    // Drafts may omit evidence but may not introduce unsafe credentialed URLs
    // or impossible retrieval dates. An unchanged legacy value never blocks disabling.
    if (Object.hasOwn(patch, 'sourceUrl') && differs('sourceUrl', previous?.sourceUrl, patch.sourceUrl)
        && patch.sourceUrl && !validPublicEvidenceUrl(patch.sourceUrl)) {
        throw new ConflictError('Use a public HTTPS evidence URL without access credentials.');
    }
    if (Object.hasOwn(patch, 'sourceRetrievedAt') && differs('sourceRetrievedAt', previous?.sourceRetrievedAt, patch.sourceRetrievedAt)
        && patch.sourceRetrievedAt) {
        const retrieved = day(patch.sourceRetrievedAt);
        if (!retrieved || retrieved < '2000-01-01' || retrieved > indiaToday(options.now ?? new Date())) {
            throw new ConflictError('Source checked date must be valid and no later than today.');
        }
    }
    if (typeof patch.sourceNote === 'string' && patch.sourceNote.length > 600) {
        throw new ConflictError('Source evidence note must be at most 600 characters.');
    }
    if (!publicStatus(model, status)) return;
    const requiresEvidence = !previous || options.restore || !publicStatus(model, previous.status)
        || [...CLAIM_FIELDS[model], ...EVIDENCE_FIELDS].some((field) =>
            Object.hasOwn(patch, field) && differs(field, previous?.[field], patch[field]));
    if (!requiresEvidence) return;
    // Do not publish a known demo record as a real bank by adding a source link.
    // An independently verified identity should have a separately reviewed record.
    if (model === 'LoanProvider' && (isDemoLoanProvider(next) || (previous && isDemoLoanProvider(previous)))) {
        throw new ConflictError('Known demonstration lender records cannot be published as real lenders. Create a separately reviewed provider record.');
    }

    if (!validPublicEvidenceUrl(next.sourceUrl)) {
        throw new ConflictError('Add a public HTTPS official source URL for this claim before publishing.');
    }
    const retrieved = day(next.sourceRetrievedAt);
    const today = indiaToday(options.now ?? new Date());
    if (!retrieved || retrieved < '2000-01-01' || retrieved > today) {
        throw new ConflictError('Add the actual source retrieval date, no later than today.');
    }
    if (typeof next.sourceNote !== 'string' || next.sourceNote.trim().length < 12 || next.sourceNote.trim().length > 600) {
        throw new ConflictError('Add a source note (12–600 characters) identifying the exact table, notice or benefit evidence.');
    }
    validateClaims(model, next);
}
