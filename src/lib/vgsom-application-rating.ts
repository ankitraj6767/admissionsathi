/** Literal published 2027–29 percentage-based AR bins; missing table cells abstain. */
export const VGSOM_POLICY={
 source:'https://som.iitkgp.ac.in/MBA/selectionprocess.php',eligibility:'https://som.iitkgp.ac.in/MBA/eligibilitycriteria.php',
 reviewedOn:'2026-12-28',cycle:'2027–29',exam:'CAT 2026',
 bands:{A:[[85,3],[75,2],[65,1]],B:[[85,4],[75,3],[65,2],[55,1]],C:[[90,7],[80,6],[70,5],[60,4]],D:[[80,4],[70,2],[60,1]],E:[[75,3],[65,2],[55,1]]},
 overallMinimums:[['General/EWS',90],['OBC',81],['SC',60],['ST',60],['PwD',60]],
} as const;
type Band=keyof typeof VGSOM_POLICY.bands;
type Choice=''|'yes'|'no';
export type ArInput={route:''|'technical'|'masters';class10:string;class12:string;bachelors:string;masters:string;postgraduate:Choice;professional:Choice;days:string;confirmed:boolean};
export const emptyArInput=():ArInput=>({route:'',class10:'',class12:'',bachelors:'',masters:'',postgraduate:'',professional:'',days:'',confirmed:false});
export function parseVgsomPercent(raw:string){
 const s=raw.trim();
 return raw.length<=64&&/^(?:100(?:\.0{1,6})?|(?:0|[1-9]\d?)(?:\.\d{1,6})?)$/.test(s)?Number(s):null;
}
export function parseVgsomDays(raw:string){
 const s=raw.trim();
 return raw.length<=64&&/^(?:0|[1-9]\d{0,4})$/.test(s)?Number(s):null;
}
export function vgsomRating(band:Band,pct:number){
 if(!Number.isFinite(pct)||pct<0||pct>100)return null;
 return VGSOM_POLICY.bands[band].find(([minimum])=>pct>=minimum)?.[1]??null;
}
/** Use coefficients as printed; avoid inventing official rounding or clamping G. */
export function vgsomExperience(days:number){
 if(!Number.isSafeInteger(days)||days<0)return null;
 // Exact millionths: source coefficients have six decimal places.
 return days<180||days>1827?0:days<=730?(2000000+(days-180)*3636)/1000000:(4000000-(days-730)*3646)/1000000;
}
export function vgsomApplicationRating(i:ArInput){
 if(!['technical','masters'].includes(i.route)||!['yes','no'].includes(i.professional)||!['yes','no'].includes(i.postgraduate))return {status:'missing-input'} as const;
 const a=parseVgsomPercent(i.class10),b=parseVgsomPercent(i.class12),c=parseVgsomPercent(i.bachelors),m=i.route==='masters'?parseVgsomPercent(i.masters):null,d=parseVgsomDays(i.days);
 if(a===null||b===null||c===null||d===null||(i.route==='masters'&&m===null))return {status:'missing-input'} as const;
 const A=vgsomRating('A',a),B=vgsomRating('B',b),C=i.route==='technical'?vgsomRating('C',c):null,D=i.route==='masters'?vgsomRating('D',c):null,E=m===null?null:vgsomRating('E',m);
 if(A===null||B===null||(i.route==='technical'?C===null:D===null||E===null))return {status:'unlisted-band'} as const;
 if(!i.confirmed)return {status:'unconfirmed'} as const;
 const F=(i.postgraduate==='yes'?1:0)+(i.professional==='yes'?1:0),G=vgsomExperience(d)!;
 const components={A,B,C,D,E,F,G};
 const total=(A+B+(C??0)+(D??0)+(E??0)+F)+G;
 return {status:'application-rating-only',components,total} as const;
}
