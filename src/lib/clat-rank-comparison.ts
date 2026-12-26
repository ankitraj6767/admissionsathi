export function validClatRank(raw:string):number|null{
    if(!/^[1-9]\d{0,6}$/.test(raw))return null;
    const n=Number(raw);
    return Number.isSafeInteger(n)?n:null;
}
export function compareClatRank(raw:string,cutoff:string|null):'at-or-better'|'beyond'|'not-listed'|'deemed-fulfilled'|'invalid'{
    const rank=validClatRank(raw);
    if(rank===null)return 'invalid';
    if(cutoff==='**')return 'deemed-fulfilled';
    if(!cutoff)return 'not-listed';
    const historical=validClatRank(cutoff);
    if(historical===null)return 'not-listed';
    return rank<=historical?'at-or-better':'beyond';
}
