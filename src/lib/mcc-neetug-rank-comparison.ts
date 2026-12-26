export function mccUgRank(raw:string):number|null {
    if(!/^[1-9]\d{0,6}$/.test(raw))return null;
    const value=Number(raw);
    return Number.isSafeInteger(value)?value:null;
}
export function compareMccUgRank(raw:string,lastObservedRank:number):'at-or-better'|'beyond'|'invalid'{
    const value=mccUgRank(raw);
    if(value===null||!Number.isSafeInteger(lastObservedRank)||lastObservedRank<1)return 'invalid';
    return value<=lastObservedRank?'at-or-better':'beyond';
}
