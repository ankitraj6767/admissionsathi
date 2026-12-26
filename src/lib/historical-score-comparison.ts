/** Parse exact decimal evidence and user input without binary rounding drift. */
export function decimalScore(value: string): number | null {
    if (!/^-?\d{1,4}(?:\.\d{1,4})?$/.test(value)) return null;
    const [whole,fraction=''] = value.replace(/^-/, '').split('.');
    const units=Number(whole)*10_000+Number(fraction.padEnd(4,'0'));
    return Number.isSafeInteger(units) ? (value.startsWith('-')?-units:units) : null;
}
export function compareHistoricalScore(input:string,cutoff:string|null): 'at-or-above' | 'below' | 'not-listed' | 'invalid' {
    const score=decimalScore(input),threshold=cutoff===null?null:decimalScore(cutoff);
    if(score===null)return 'invalid';
    if(threshold===null)return 'not-listed';
    return score>=threshold?'at-or-above':'below';
}
