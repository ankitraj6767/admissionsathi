/** A measured comparison to a recorded cutoff, not a prediction. A smaller
 * rank and a larger score/percentile are favorable; equality is shown separately.
 * Invalid or absent values never imply a match or zero cutoff.
 */
export function compareRecordedClosing(metric: 'rank' | 'score' | 'percentile', incoming: unknown, closing: unknown): string {
    if (typeof incoming !== 'number' || typeof closing !== 'number' || !Number.isFinite(incoming) || !Number.isFinite(closing) || incoming < 0 || closing <= 0) return 'Not comparable';
    if (metric === 'rank' && (!Number.isInteger(incoming) || !Number.isInteger(closing) || incoming < 1)) return 'Not comparable';
    if (metric === 'percentile' && (incoming > 100 || closing > 100)) return 'Not comparable';
    if (incoming === closing) return 'Equal to recorded closing';
    const within = metric === 'rank' ? incoming < closing : incoming > closing;
    return within ? 'Within recorded closing threshold' : 'Outside recorded closing threshold';
}
