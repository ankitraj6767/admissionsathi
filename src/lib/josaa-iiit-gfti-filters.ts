export const JOSAA_IIIT_GFTI_PATH='/josaa-iiit-gfti-historical-ranks';
export const JOSAA_IIIT_GFTI_SOURCE='https://josaa.admissions.nic.in/Applicant/seatallotmentresult/currentorcr.aspx';
export const JOSAA_IIIT_GFTI_PORTAL='https://josaa.nic.in/or-cr/';
export const JOSAA_IIIT_GFTI_PROGRAMME='Computer Science and Engineering (4 Years, Bachelor of Technology)';
export const JOSAA_IIIT_GFTI_EXTRA_PROGRAMMES=["Electronics and Communication Engineering (4 Years, Bachelor of Technology)", "Electrical Engineering (4 Years, Bachelor of Technology)", "Electrical and Electronics Engineering (4 Years, Bachelor of Technology)", "Mechanical Engineering (4 Years, Bachelor of Technology)"] as const;
export const JOSAA_IIIT_GFTI_RANK_LISTS=['Common Rank List','Category rank','PwD category rank','Preparatory Rank List'] as const;
export type JosaaIiitGftiRankList=(typeof JOSAA_IIIT_GFTI_RANK_LISTS)[number];
export type JosaaIiitGftiScope='IIIT'|'GFTI';
export const JOSAA_IIIT_GFTI_SCOPES:JosaaIiitGftiScope[]=['IIIT','GFTI'];
export const JOSAA_IIIT_GFTI_LABELS={IIIT:'Indian Institute of Information Technology',GFTI:'Government Funded Technical Institutions'} as const;
export type JosaaIiitGftiRow={scope:JosaaIiitGftiScope;sourceTableRow:number;institute:string;programme:string;quota:string;seatType:string;genderPool:string;openingRankRaw:string;closingRankRaw:string;openingRankList:JosaaIiitGftiRankList;closingRankList:JosaaIiitGftiRankList};
export type JosaaIiitGftiFilters={scope:JosaaIiitGftiScope;programme:string;institute:string;quota:string;seatType:string;genderPool:string};
export const DEFAULT_JOSAA_IIIT_GFTI_FILTERS:JosaaIiitGftiFilters={scope:'IIIT',programme:JOSAA_IIIT_GFTI_PROGRAMME,institute:'all',quota:'AI',seatType:'OPEN',genderPool:'Gender-Neutral'};
export function filterJosaaIiitGftiRows(rows:JosaaIiitGftiRow[],f:JosaaIiitGftiFilters){return rows.filter(r=>r.scope===f.scope&&r.programme===f.programme&&r.quota===f.quota&&r.seatType===f.seatType&&r.genderPool===f.genderPool&&(f.institute==='all'||r.institute===f.institute)).sort((a,b)=>a.institute.localeCompare(b.institute));}
export function josaaIiitGftiOptions(rows:JosaaIiitGftiRow[],key:'programme'|'institute'|'quota'|'seatType'|'genderPool'){return [...new Set(rows.map(r=>r[key]))].sort();}
export type JosaaIiitGftiPackedRow=[JosaaIiitGftiScope,number,string,string,string,string,string,string,string,JosaaIiitGftiRankList,JosaaIiitGftiRankList];
export function packJosaaIiitGftiRows(rows:JosaaIiitGftiRow[]):JosaaIiitGftiPackedRow[]{return rows.map(r=>[r.scope,r.sourceTableRow,r.institute,r.programme,r.quota,r.seatType,r.genderPool,r.openingRankRaw,r.closingRankRaw,r.openingRankList,r.closingRankList]);}
export function unpackJosaaIiitGftiRows(rows:JosaaIiitGftiPackedRow[]):JosaaIiitGftiRow[]{return rows.map(([scope,sourceTableRow,institute,programme,quota,seatType,genderPool,openingRankRaw,closingRankRaw,openingRankList,closingRankList])=>({scope,sourceTableRow,institute,programme,quota,seatType,genderPool,openingRankRaw,closingRankRaw,openingRankList,closingRankList}));}
