import {compareCatPercentiles,percentileHundredths,type CatPercentiles,type Thresholds} from './cat-percentile-comparison';

export const IIMG_PROFILE_POLICY={
 source:'https://www.iimg.ac.in/admission-process/',
 reviewedOn:'2026-12-28',
 sourceSnapshotSha256:'9de7e1837b3c64929e577af1ed29d80dcd0868d20ed9b09ad3b566a526978aeb',
 examYear:2026,academicCycle:'2027-29',
 catWeight:0.65,academicWeight:0.35,academicDenominator:37,
 gradeBands:[{max:55,points:1},{max:60,points:2},{max:70,points:3},{max:80,points:5},{max:90,points:8},{max:100,points:10}],
 workExperience:{lower:12,upper:36,multiplier:0.20,offset:11,cap:5},
 diversityPoints:1,
} as const;
export type IimgScope=Thresholds&{categoryLabel:'GENERAL'|'EWS'|'NC-OBC'|'SC'|'ST';sourceColumn:'Non-PwBD CAT Cut-off'|'PwBD CAT Cut-off';degreeMinimum:45|50};
export type IimgProfileInput={
 percentiles:CatPercentiles;class10:string;class12:string;degree:string;months:string;
 nonMale:''|'yes'|'no';nonEngineering:''|'yes'|'no';
 positiveRaw:boolean;academicEligibility:boolean;confirmed:boolean;
};
export const emptyIimgProfileInput=():IimgProfileInput=>({percentiles:{overall:'',varc:'',dilr:'',qa:''},class10:'',class12:'',degree:'',months:'',nonMale:'',nonEngineering:'',positiveRaw:false,academicEligibility:false,confirmed:false});

/** Exact entered percentage to six decimal places; no prefix or rounding. */
export function parseAcademicPercentage(raw:string):number|null{
 const s=raw.trim();
 if(raw.length>64||! /^(?:100(?:\.0{1,6})?|(?:0|[1-9]\d?)(?:\.\d{1,6})?)$/.test(s))return null;
 return Number(s);
}
export function parseExperienceMonths(raw:string):number|null{
 const s=raw.trim();
 if(raw.length>64||! /^(?:0|[1-9]\d{0,3})$/.test(s))return null;
 return Number(s);
}
export function gradePoints(p:number):number|null{
 return Number.isFinite(p)&&p>=0&&p<=100?IIMG_PROFILE_POLICY.gradeBands.find(b=>p<=b.max)?.points??null:null;
}
export function experiencePoints(months:number):number|null{
 if(!Number.isSafeInteger(months)||months<0)return null;
 const w=IIMG_PROFILE_POLICY.workExperience;
 return months<w.lower?0:months<=w.upper?(months-w.offset)/5:w.cap;
}
export function iimgProfileScore(scope:IimgScope|undefined,input:IimgProfileInput){
 if(!scope)return {status:'missing-scope'} as const;
 const pct=compareCatPercentiles(input.percentiles,scope,'at-least');
 const c10=parseAcademicPercentage(input.class10),c12=parseAcademicPercentage(input.class12),degree=parseAcademicPercentage(input.degree),months=parseExperienceMonths(input.months);
 const overall=percentileHundredths(input.percentiles.overall.trim());
 if(c10===null||c12===null||degree===null||months===null||overall===null||pct.status==='invalid-input'||!['yes','no'].includes(input.nonMale)||!['yes','no'].includes(input.nonEngineering))return {status:'invalid-or-missing'} as const;
 if(degree<scope.degreeMinimum)return {status:'below-degree-minimum',minimum:scope.degreeMinimum} as const;
 if(pct.status==='below-listed-minimum')return {status:'below-cat-minimum',below:pct.below} as const;
 if(pct.status!=='numerical-minimums-reached')return {status:'invalid-or-missing'} as const;
 if(!input.positiveRaw||!input.academicEligibility||!input.confirmed)return {status:'prerequisites-unconfirmed'} as const;
 const components={A:gradePoints(c10)!,B:gradePoints(c12)!,C:gradePoints(degree)!,D:experiencePoints(months)!,E:input.nonMale==='yes'?1:0,F:input.nonEngineering==='yes'?1:0};
 const academicTotal=Object.values(components).reduce((a,b)=>a+b,0);
 const ncat=overall/10000, nar=academicTotal/IIMG_PROFILE_POLICY.academicDenominator;
 const catContribution=ncat*IIMG_PROFILE_POLICY.catWeight,academicContribution=nar*IIMG_PROFILE_POLICY.academicWeight;
 return {status:'educational-score',components,academicTotal,ncat,nar,catContribution,academicContribution,composite:catContribution+academicContribution} as const;
}
