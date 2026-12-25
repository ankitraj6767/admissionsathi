import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { recordedLoanNumber } from '@/lib/finance/catalogue-trust';

type IdentityEvidenceRecord = {
    sourceUrl?: string | null;
    sourceRetrievedAt?: Date | string | null;
    sourceNote?: string | null;
    sourceScope?: string | null;
};

const sensitiveKey = /^(?:token|access[_-]?token|auth|authorization|api[_-]?key|password|secret|signature|session(?:[_-]?id)?|sid|credential|x-amz-.*)$/i;

export function recordedLoanInformationUrl(value: unknown): string | null {
    const url = safeCatalogueEvidenceUrl(value);
    if (!url) return null;
    const parsedUrl = new URL(url);
    if ([...parsedUrl.searchParams.keys(), ...new URLSearchParams(parsedUrl.hash.slice(1)).keys()].some(key => sensitiveKey.test(key))) return null;
    return url;
}

export function loanProviderIdentityEvidence(record: IdentityEvidenceRecord, now = new Date()) {
    if (record.sourceScope !== 'identity-only' || !record.sourceNote || record.sourceNote.trim().length < 12 || record.sourceNote.length > 600) return null;
    const url = recordedLoanInformationUrl(record.sourceUrl);
    if (!url || !record.sourceRetrievedAt) return null;
    if (typeof record.sourceRetrievedAt === 'string' && !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(record.sourceRetrievedAt)) return null;
    const retrieved = new Date(record.sourceRetrievedAt);
    if (!Number.isFinite(retrieved.getTime())) return null;
    const date = retrieved.toISOString().slice(0, 10);
    if (typeof record.sourceRetrievedAt === 'string' && record.sourceRetrievedAt.slice(0, 10) !== date) return null;
    const indiaToday = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
    if (date < '2000-01-01' || date > indiaToday) return null;
    return { url, date, note: record.sourceNote.trim(), scope: 'identity-only' as const };
}

type RecordedTerms = {
    interestRateMin?: number | null;
    interestRateMax?: number | null;
    maxLoanAmount?: number | null;
    maxLoanAmountWithoutCollateral?: number | null;
    collateralRequiredAbove?: number | null;
    processingFeePercent?: number | null;
    processingFeeNote?: string | null;
    moratoriumMonths?: number | null;
    maxTenureYears?: number | null;
    processingTimeDays?: string | null;
    coversAbroad?: boolean | null;
};

/** Identifies whether a table adds information, not whether any recorded term is verified. */
export function hasRecordedLoanTerms(record: RecordedTerms): boolean {
    return [record.interestRateMin, record.interestRateMax, record.processingFeePercent]
        .some(value=>recordedLoanNumber(value)&&value<=100)
        || [record.maxLoanAmount,record.maxLoanAmountWithoutCollateral,record.collateralRequiredAbove,record.moratoriumMonths,record.maxTenureYears].some(recordedLoanNumber)
        || Boolean(record.processingFeeNote?.trim()) || Boolean(record.processingTimeDays?.trim()) || record.coversAbroad === true;
}
