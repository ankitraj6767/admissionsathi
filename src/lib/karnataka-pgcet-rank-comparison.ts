/** Local-only comparison of a known same-list rank against a printed historical
 * cutoff. No probability, future limit, marks conversion or seat claim. */
export function parseKeaPgcetRank(raw:string):number|null{
    if(!/^[1-9]\d{0,5}$/.test(raw.trim()))return null;
    return Number(raw.trim());
}
export function compareKeaPgcetRank(raw:string,cutoff:number|null,ambiguous:boolean){
    if(ambiguous)return 'ambiguous-source-row' as const;
    if(cutoff===null)return 'not-reported' as const;
    const rank=parseKeaPgcetRank(raw);
    if(rank===null||!Number.isInteger(cutoff)||cutoff<1||cutoff>999999)return 'invalid-input' as const;
    return rank<=cutoff?'at-or-ahead-of-recorded-cutoff' as const:'behind-recorded-cutoff' as const;
}
