/** BITSAT historical numeric cutoffs, never marks-to-rank or odds. */
export const BITSAT_CYCLES=['2025-2026','2026-2027'] as const;
export const BITSAT_CAMPUSES=['Pilani','K K Birla Goa','Hyderabad'] as const;
export type BitsatCycle=typeof BITSAT_CYCLES[number];
export type BitsatCampus=typeof BITSAT_CAMPUSES[number];
export type BitsatObservation={cycle:BitsatCycle;campus:BitsatCampus;programme:string;score:number;maxMarks:390;table:number;row:number};
export type BitsatPair={campus:BitsatCampus;programme:string;prior:BitsatObservation|null;current:BitsatObservation|null};

export function bitsatScoreDraft(raw:string):number|null{
    // The archive expressly labels this 390-mark scope. Reject the full
    // malformed value; scores outside the source scale are not assessed here.
    if(!/^(?:0|[1-9]\d{0,2})$/.test(raw))return null;
    const score=Number(raw);
    return score<=390?score:null;
}

export function bitsatHistoricalThreshold(raw:string,observation:BitsatObservation|null,cycle:BitsatCycle){
    if(!observation||observation.cycle!==cycle||observation.maxMarks!==390||
        !Number.isSafeInteger(observation.score)||observation.score<0||observation.score>390)return 'not-comparable' as const;
    const score=bitsatScoreDraft(raw);
    if(score===null)return 'not-comparable' as const;
    if(score===observation.score)return 'at-cutoff' as const;
    return score>observation.score?'above':'below';
}
