/** Dataset-specific historical rank comparison. Never derive an applicant's
 * rank list, home-state eligibility, seat pool, or allotted seat category
 * from their identity or an unrelated exam metric.
 */
export const JOSAA_SEAT_TYPES=['OPEN','EWS','OBC-NCL','SC','ST','OPEN (PwD)','EWS (PwD)','OBC-NCL (PwD)','SC (PwD)','ST (PwD)'] as const;
export const JOSAA_SOURCE_QUOTAS=['AI','HS','OS','GO','JK','LA'] as const;
export const JOSAA_GENDER_POOLS=['Gender-Neutral','Female-only (including Supernumerary)'] as const;
export const JOSAA_RANK_LISTS=['Common Rank List','Category rank','PwD category rank'] as const;
export type JosaaRankList=typeof JOSAA_RANK_LISTS[number];
export type SourceRankDecision={valid:true;rankList:string}|{valid:false;reason:string};

export function positiveRank(value:string):number|null{
    if(!/^[1-9]\d{0,6}$/.test(value))return null;
    const rank=Number(value);
    return Number.isSafeInteger(rank)?rank:null;
}
export function josaaRankListForSeatType(seatType:string):JosaaRankList|null{
    if(seatType==='OPEN')return 'Common Rank List';
    if(['OPEN (PwD)','EWS (PwD)','OBC-NCL (PwD)','SC (PwD)','ST (PwD)'].includes(seatType))return 'PwD category rank';
    if(['EWS','OBC-NCL','SC','ST'].includes(seatType))return 'Category rank';
    return null;
}
export type JosaaRankScope={
    year:number;round:number;programme:string;quota:string;seatType:string;genderPool:string;
    rankList:string;institute:string;confirmedPool:boolean;
};
export type JosaaScopeEvidence={programmes:readonly string[];institutes:readonly string[];quotas:readonly string[];seatTypes:readonly string[];genderPools:readonly string[]};
export function validateJosaaRankScope(input:JosaaRankScope,evidence:JosaaScopeEvidence):SourceRankDecision{
    if(input.year!==2026||input.round!==5)return {valid:false,reason:'Only JoSAA 2026 Round 5 is covered. Other rounds are not inferred.'};
    if(!evidence.programmes.includes(input.programme)||!evidence.quotas.includes(input.quota)||!evidence.seatTypes.includes(input.seatType)||!evidence.genderPools.includes(input.genderPool)||input.institute&&!evidence.institutes.includes(input.institute)||!JOSAA_SOURCE_QUOTAS.some(x=>x===input.quota)||!JOSAA_GENDER_POOLS.some(x=>x===input.genderPool))return {valid:false,reason:'Select an exact published programme, quota and seat pool.'};
    const expected=josaaRankListForSeatType(input.seatType);
    if(!expected||input.rankList!==expected)return {valid:false,reason:'The chosen scorecard rank list does not match the published seat type.'};
    // HS/OS or special quota eligibility is institution-specific; do not treat
    // one user-entered home state as automatic universal eligibility.
    if(input.quota!=='AI'&&!input.institute)return {valid:false,reason:'For HS, OS or special quota, select one exact institution and confirm its official quota rules.'};
    if(!input.confirmedPool)return {valid:false,reason:'Confirm you checked the official programme, quota, seat-pool and rank-list criteria; eligibility is not inferred.'};
    return {valid:true,rankList:expected};
}
export type MccRankScope={
    exam:'NEET UG'|'NEET PG';year:number;round:number;programme:string;quota:string;allottedCategory:string;
    rankList:string;confirmedScope:boolean;
};
export type MccScopeEvidence={
    exam:'NEET UG'|'NEET PG';year:number;round:number;programmes:readonly string[];quotas:readonly string[];allottedCategories:readonly string[];
};
export function validateMccRankScope(input:MccRankScope,evidence:MccScopeEvidence):SourceRankDecision{
    if(input.exam!==evidence.exam||input.year!==evidence.year||input.round!==evidence.round||evidence.round!==1)return {valid:false,reason:'Only the exact MCC exam edition and Round 1 dataset is covered.'};
    if(input.rankList!=='MCC reported overall rank')return {valid:false,reason:'Use the MCC reported overall rank; state merit and category ranks are not compatible.'};
    if(!evidence.programmes.includes(input.programme)||!evidence.quotas.includes(input.quota)||!evidence.allottedCategories.includes(input.allottedCategory))return {valid:false,reason:'Select an exact source programme, allotted quota and allotted seat category.'};
    if(!input.confirmedScope)return {valid:false,reason:'Confirm the official allotted seat scope; applicant category does not determine the allotted seat category.'};
    return {valid:true,rankList:input.rankList};
}
export function compareExactClosingRank(raw:string,closing:string):'at-or-better'|'beyond'|'not-comparable'{
    const a=positiveRank(raw),b=positiveRank(closing);
    if(a===null||b===null)return 'not-comparable';
    return a<=b?'at-or-better':'beyond';
}
