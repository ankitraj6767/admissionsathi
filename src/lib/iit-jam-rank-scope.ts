export const JAM_RANK_PATH='/iit-jam-historical-ranks';
export const JAM_RANK_SOURCE='https://jam2026.iitb.ac.in/files/rankv2.csv';
export const JAM_RANK_PORTAL='https://jam2026.iitb.ac.in/ocRank.html';
export const JAM_MEQ_SOURCE='https://jam2026.iitb.ac.in/files/MEQ26.xlsx';
export const JAM_MEQ_PORTAL='https://jam2026.iitb.ac.in/admMeq.html';
export const JAM_BROCHURE='https://jam2026.iitb.ac.in/files/JAM2026_Admission_Brochure.pdf';
export const JAM_CATEGORIES=['GEN','OBC','SC','ST','EWS','GEN-PwD','OBC-PwD','SC-PwD','ST-PwD','EWS-PwD'] as const;
export const JAM_PAPERS=['BT','CY','EN','GG','MA','MS','PH'] as const;
export const JAM_ROUNDS=[1,2,3,4,5,6] as const;
export type JamPaper=typeof JAM_PAPERS[number];
export type JamCategory=typeof JAM_CATEGORIES[number];
export type JamRound=typeof JAM_ROUNDS[number];
export type JamScope={paper:JamPaper;round:JamRound};
export type JamPair=[number,number]|null;
export type JamScopedRow={institute:string;code:string;programme:string;csvRow:number;meqRow:number;pairs:JamPair[]};
export const JAM_PAPER_NAMES:Record<JamPaper,string>={BT:'Biotechnology',CY:'Chemistry',EN:'Economics',GG:'Geology',MA:'Mathematics',MS:'Mathematical Statistics',PH:'Physics'};
export function parseJamScope(q:Record<string,string|string[]|undefined>):JamScope|null{
 if(Object.keys(q).length===0)return {round:1,paper:'PH'};
 if(Object.keys(q).length!==2||typeof q.round!=='string'||typeof q.paper!=='string'||!/^[1-6]$/.test(q.round)||!JAM_PAPERS.includes(q.paper as JamPaper))return null;
 return {round:Number(q.round) as JamRound,paper:q.paper as JamPaper};
}
export function jamScopeHref(scope:JamScope){return JAM_RANK_PATH+'?round='+scope.round+'&paper='+scope.paper;}
export function parseJamAir(raw:string):number|null{
 const s=raw.trim();
 if(raw.length>64||! /^[1-9][0-9]{0,7}$/.test(s))return null;
 return Number(s);
}
export function compareJamAir(pair:JamPair,rank:number|null,confirmed:boolean){
 if(pair===null)return 'not-reported';
 if(rank===null||!Number.isSafeInteger(rank)||rank<1||!confirmed)return 'uncompared';
 return rank<pair[0]?'numerically-before-opening':rank>pair[1]?'numerically-after-closing':'inside-printed-range';
}
