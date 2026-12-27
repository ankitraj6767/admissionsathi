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


export type ClatComparisonMetric='air'|'categoryRank';
export type ClatComparisonScope={entryId:number|null;reservation:string};
type ClatComparisonRow={entryId:number;reservation:string;type:'vertical'|'horizontal';air:string|null;categoryRank:string|null};
export function clatCategoryScopeSelected(scope:ClatComparisonScope):boolean{
    return scope.entryId!==null&&Number.isSafeInteger(scope.entryId)&&scope.entryId>0&&scope.reservation.length>0;
}
/** AIR and category rank are separate printed values. A shared reservation
 * label is not proof of a common category-rank list across NLU programmes. */
export function compareClatScopedRank(raw:string,row:ClatComparisonRow,metric:ClatComparisonMetric,scope:ClatComparisonScope,confirmedBasis:boolean){
    if(!scope.reservation||scope.reservation!==row.type+'|'+row.reservation||
        (scope.entryId!==null&&scope.entryId!==row.entryId)||validClatRank(raw)===null)return null;
    if(metric==='categoryRank'&&(!clatCategoryScopeSelected(scope)||!confirmedBasis))return null;
    return compareClatRank(raw,row[metric]);
}
export function clatComparisonScopeKey(scope:ClatComparisonScope):string{
    return JSON.stringify([scope.entryId,scope.reservation]);
}
