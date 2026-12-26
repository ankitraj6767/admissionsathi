import type { ProbabilityBand } from '@/config/constants';

export const HISTORY_BAND_LABELS: Record<ProbabilityBand, string> = {
    very_high: 'Stored band: Very high',
    high: 'Stored band: High',
    moderate: 'Stored band: Moderate',
    low: 'Stored band: Low',
    very_low: 'Stored band: Very low',
};

export type RecordedMetricKind = 'rank' | 'percentile' | 'score';
export function recordedMetricKind(value: unknown): RecordedMetricKind | undefined {
    return value === 'rank' || value === 'percentile' || value === 'score' ? value : undefined;
}
export function recordedDatasetYear(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isInteger(value) && value >= 2000 && value <= 2100 ? value : undefined;
}
export function canonicalHistorySlug(value: unknown): value is string {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,139}$/.test(value);
}
