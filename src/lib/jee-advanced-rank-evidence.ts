import data from '../../data/verified/jee-advanced-crl-score-anchors.json';

export interface Cohort {
    year: number;
    maxMarks: number;
    sourceUrl: string;
    sourcePages: number[];
    pdfSha256: string;
    rankScorePairs: number[][];
}
export interface RankRange { lower: number; upper: number }
export const JEE_ADVANCED_CRL_COHORTS: readonly Cohort[] = data.years;
export const JEE_ADVANCED_EVIDENCE_REVIEWED_ON = data.reviewedOn;

// Bracket a hypothetical rank-listed candidate. Scores with no bounding lower
// anchor (including the lowest observed score) get no finite upper rank bound.
// An exact-score tie is a range, not a unique rank.
export function historicalRankRange(cohort: Cohort, score: number): RankRange | null {
    const points = cohort.rankScorePairs;
    if (!Number.isInteger(score) || score > cohort.maxMarks || score < 0 || points.length < 2 ||
        score > points[0][1] || score <= points[points.length - 1][1]) return null;
    let lower = 1;
    for (const [rank, mark] of points) {
        if (mark > score) lower = rank + 1;
        else if (mark < score) return { lower, upper: rank - 1 };
    }
    return null;
}

export const SCORE_SUPPORT = {
    min: Math.max(...JEE_ADVANCED_CRL_COHORTS.filter(c => c.year <= 2025).map(c => c.rankScorePairs.at(-1)![1])) + 1,
    max: Math.min(...JEE_ADVANCED_CRL_COHORTS.filter(c => c.year <= 2025).map(c => c.rankScorePairs[0][1])),
};

const train = JEE_ADVANCED_CRL_COHORTS.filter(c => c.year <= 2023);
const calibration = JEE_ADVANCED_CRL_COHORTS.filter(c => c.year === 2024 || c.year === 2025);
const heldOut = JEE_ADVANCED_CRL_COHORTS.find(c => c.year === 2026)!;
function supported(score: number): boolean {
    return Number.isInteger(score) && score >= SCORE_SUPPORT.min && score <= SCORE_SUPPORT.max;
}
function baseEnvelope(score: number): RankRange | null {
    if (!supported(score)) return null;
    const bands = train.map(c => historicalRankRange(c, score));
    if (bands.some(b => b === null)) return null;
    const ranges = bands as RankRange[];
    return { lower: Math.min(...ranges.map(b => b.lower)), upper: Math.max(...ranges.map(b => b.upper)) };
}
function anchorEvidence(cohorts: readonly Cohort[]) {
    return cohorts.flatMap(c => c.rankScorePairs.flatMap(([rank, marks]) => {
        const base = baseEnvelope(marks);
        return base ? [{ year: c.year, rank, marks, base }] : [];
    }));
}
// Frozen calibration uses 2024–25 only, never the independent 2026 outcome.
// Maximum one-sided multiplicative misses widen both ends conservatively.
const calibrationAnchors = anchorEvidence(calibration);
export const CALIBRATION_FACTOR = Math.max(1, ...calibrationAnchors.map(a =>
    Math.max(a.base.lower / a.rank, a.rank / a.base.upper)));
export function calibratedPlanningRange(score: number): RankRange | null {
    const range = baseEnvelope(score);
    return range ? {
        lower: Math.max(1, Math.floor(range.lower / CALIBRATION_FACTOR)),
        upper: Math.ceil(range.upper * CALIBRATION_FACTOR),
    } : null;
}
function median(values: number[]): number {
    const sorted = [...values].sort((a,b) => a-b);
    const m = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
}
// An anchor at a nearby score is not independent validation of this exact
// score. Never imply precision from the aggregate coverage of sampled ranks.
export function heldOutSupportForScore(score: number) {
    const range = calibratedPlanningRange(score);
    if (!range) return null;
    const exactAnchors = heldOut.rankScorePairs.filter(([, mark]) => mark === score);
    return {
        year: heldOut.year,
        testedAnchors: exactAnchors.length,
        coveredAnchors: exactAnchors.filter(([rank]) => rank >= range.lower && rank <= range.upper).length,
    };
}

export function evaluateHeldOut() {
    const anchors = anchorEvidence([heldOut]);
    let covered = 0, baselineCovered = 0;
    const widths: number[] = [];
    for (const a of anchors) {
        const range = calibratedPlanningRange(a.marks)!;
        if (a.rank >= range.lower && a.rank <= range.upper) covered++;
        if (a.rank >= a.base.lower && a.rank <= a.base.upper) baselineCovered++;
        widths.push(range.upper - range.lower);
    }
    const calibrationTotalAnchors = calibration.reduce((sum, cohort) => sum + cohort.rankScorePairs.length, 0);
    return {
        trainYears: train.map(c => c.year),
        calibrationYears: calibration.map(c => c.year),
        calibrationAnchors: calibrationAnchors.length,
        calibrationTotalAnchors,
        calibrationExcludedAnchors: calibrationTotalAnchors - calibrationAnchors.length,
        heldOutYear: heldOut.year,
        testedAnchors: anchors.length,
        heldOutTotalAnchors: heldOut.rankScorePairs.length,
        heldOutExcludedAnchors: heldOut.rankScorePairs.length - anchors.length,
        testedDistinctScores: new Set(anchors.map(a => a.marks)).size,
        coveredAnchors: covered,
        baselineCoveredAnchors: baselineCovered,
        medianIntervalWidth: median(widths),
        factor: CALIBRATION_FACTOR,
    };
}
