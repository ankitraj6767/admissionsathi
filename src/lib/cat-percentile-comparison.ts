/** Numeric screening only. Percentiles are not raw scores, marks or ranks.
 * Decimal hundredths are compared exactly; other admissions criteria and
 * profile-based shortlisting are deliberately not evaluated here.
 */
export const CAT_PERCENTILE_FIELDS=['overall','varc','dilr','qa'] as const;
export type CatField=typeof CAT_PERCENTILE_FIELDS[number];
export type CatPercentiles=Record<CatField,string>;
export type Thresholds={overall:number;varc:number|null;dilr:number|null;qa:number|null};
export function percentileHundredths(raw:string):number|null{
    if(!/^(?:100(?:\.0{1,2})?|(?:0|[1-9]\d?)(?:\.\d{1,2})?)$/.test(raw))return null;
    const [whole,fraction='']=raw.split('.');
    return Number(whole)*100+Number(fraction.padEnd(2,'0'));
}
export type CatNumericComparison=
    | {status:'invalid-input'}
    | {status:'below-listed-minimum';below:CatField[]}
    | {status:'at-source-boundary';equal:CatField[]}
    | {status:'numerical-minimums-reached'};
export function compareCatPercentiles(input:CatPercentiles,thresholds:Thresholds,wording:'at-least'|'above'):CatNumericComparison{
    const sections=[thresholds.varc,thresholds.dilr,thresholds.qa];
    if(!sections.every(v=>v===null)&&!sections.every(v=>v!==null))return {status:'invalid-input'};
    const below:CatField[]=[],equal:CatField[]=[];
    for(const field of CAT_PERCENTILE_FIELDS){
        const min=thresholds[field];
        if(min===null&&field!=='overall')continue;
        if(min===null)return {status:'invalid-input'};
        const actual=percentileHundredths(input[field].trim());
        const expected=Math.round(min*100);
        if(actual===null||!Number.isFinite(min)||min<0||min>100||Math.abs(min*100-expected)>1e-8)return {status:'invalid-input'};
        if(actual<expected)below.push(field);
        else if(actual===expected)equal.push(field);
    }
    if(below.length)return {status:'below-listed-minimum',below};
    // Where the official FABM prose says "above", a boundary equality is
    // explicitly not asserted as a cleared threshold.
    if(wording==='above'&&equal.length)return {status:'at-source-boundary',equal};
    return {status:'numerical-minimums-reached'};
}
