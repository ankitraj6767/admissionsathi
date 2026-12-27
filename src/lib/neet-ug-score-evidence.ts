/** Aggregate-only NTA release, 16 July 2026. Not a future ranking model. */
export const NEET_UG_SCORE_EVIDENCE = {
    year: 2026,
    releaseDate: '2026-07-16',
    source: 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/07/20260716477215762.pdf',
    summarySource: 'https://cdnbbsr.s3waas.gov.in/s37bc1ec1d9c3426357e69acd5bf320061/uploads/2026/07/202607161539405935.pdf',
    issuerIndex: 'https://neet.nta.nic.in/documents/',
    appeared: 1999895,
    qualified: 1121185,
    maxScore: 715,
    // NTA says above 700, above 690, then 650/600/500 and above.
    cumulative: [{ score: 701, count: 19 }, { score: 691, count: 138 }, { score: 650, count: 1492 }, { score: 600, count: 10160 }, { score: 500, count: 90780 }],
} as const;

/** Match exact percentile eligibility minima, not admission cutoffs. */
export const NEET_UG_QUALIFYING_EVIDENCE = [
    {year: 2024, appeared: 2333297, qualified: 1315853, max: 720, general: 162, reserved: 127, generalPwbd: 144},
    {year: 2025, appeared: 2209318, qualified: 1236531, max: 686, general: 144, reserved: 113, generalPwbd: 127},
    {year: 2026, appeared: 1999895, qualified: 1121185, max: 715, general: 213, reserved: 177, generalPwbd: 194},
] as const;

export type HistoricalAirEnvelope = { lower: number; upper: number; strictlyHigherThreshold: number | null; atLeastThreshold: number };

/** If ranked in 2026, all candidates scoring strictly above the given mark precede it;
 * all candidates with at least that mark include anyone tied. No interpolation or extrapolation.
 * The official aggregates are not candidate-level rank pairs, nor future quantiles. */
export function historicalNeetAirEnvelope(score: number): HistoricalAirEnvelope | null {
    const {cumulative, maxScore} = NEET_UG_SCORE_EVIDENCE;
    if (!Number.isInteger(score) || score < cumulative[cumulative.length - 1].score || score > maxScore) return null;
    const higher = [...cumulative].reverse().find(anchor => anchor.score > score);
    const atLeast = cumulative.find(anchor => anchor.score <= score);
    if (!atLeast) return null;
    return { lower: higher ? higher.count + 1 : 1, upper: atLeast.count,
        strictlyHigherThreshold: higher?.score ?? null, atLeastThreshold: atLeast.score };
}

/** Inclusive marks sharing exactly the same published aggregate envelope. */
export function historicalNeetAirBand(score: number): { minScore: number; maxScore: number } | null {
    const envelope = historicalNeetAirEnvelope(score);
    if (!envelope) return null;
    return {
        minScore: envelope.atLeastThreshold,
        maxScore: envelope.strictlyHigherThreshold === null ? NEET_UG_SCORE_EVIDENCE.maxScore : envelope.strictlyHigherThreshold - 1,
    };
}

/** Reject the whole entry rather than silently interpreting a numeric prefix. */
export function parseNeetUgMarks(raw: string): number | null {
    const input = raw.trim();
    if (raw.length > 64 || !/^\d{1,3}$/.test(input)) return null;
    const score = Number(input);
    return score <= 720 ? score : null;
}
