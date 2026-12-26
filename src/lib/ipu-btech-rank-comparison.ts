/** No probability or national/category rank conversion. Only compare a
 * user-confirmed matching source rank against an unannotated ordered pair. */
export function parseIpuBtechRank(raw:string):number|null{
    if(!/^[1-9]\d{0,6}$/.test(raw.trim()))return null;
    return Number(raw.trim());
}
export function compareIpuBtechRank(raw:string,minRank:number,maxRank:number,minAnnotation:string,maxAnnotation:string,confirmedSameList:boolean){
    if(minAnnotation||maxAnnotation||minRank>maxRank)return 'source-priority-not-comparable' as const;
    if(!confirmedSameList)return 'confirm-source-rank-list' as const;
    const rank=parseIpuBtechRank(raw);
    if(rank===null||!Number.isInteger(minRank)||!Number.isInteger(maxRank)||minRank<1||maxRank>9999999)return 'invalid-input' as const;
    return rank<=maxRank?'at-or-ahead-of-printed-max-rank' as const:'behind-printed-max-rank' as const;
}
