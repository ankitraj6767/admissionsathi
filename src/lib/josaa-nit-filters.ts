export const JOSAA_NIT_PATH='/josaa-nit-historical-ranks';
export const JOSAA_NIT_SOURCE='https://josaa.admissions.nic.in/Applicant/seatallotmentresult/currentorcr.aspx';
export const JOSAA_NIT_PORTAL='https://josaa.nic.in/or-cr/';
export const JOSAA_NIT_PROGRAMME='Computer Science and Engineering (4 Years, Bachelor of Technology)';
export const JOSAA_NIT_EXTRA_PROGRAMMES=['Electronics and Communication Engineering (4 Years, Bachelor of Technology)','Electrical Engineering (4 Years, Bachelor of Technology)','Mechanical Engineering (4 Years, Bachelor of Technology)'] as const;
export const JOSAA_NIT_RANK_LISTS=['Common Rank List','Category rank','PwD category rank','Preparatory Rank List'] as const;
export type JosaaNitRankList=(typeof JOSAA_NIT_RANK_LISTS)[number];
export type JosaaNitRow={sourceTableRow:number;institute:string;programme:string;quota:string;seatType:string;genderPool:string;openingRankRaw:string;closingRankRaw:string;openingRankList:JosaaNitRankList;closingRankList:JosaaNitRankList};
export type JosaaNitFilters={programme:string;institute:string;quota:string;seatType:string;genderPool:string};
export const DEFAULT_JOSAA_NIT_FILTERS:JosaaNitFilters={programme:JOSAA_NIT_PROGRAMME,institute:'all',quota:'OS',seatType:'OPEN',genderPool:'Gender-Neutral'};
export function filterJosaaNitRows(rows:JosaaNitRow[],f:JosaaNitFilters){return rows.filter(r=>r.programme===f.programme&&r.quota===f.quota&&r.seatType===f.seatType&&r.genderPool===f.genderPool&&(f.institute==='all'||r.institute===f.institute)).sort((a,b)=>a.institute.localeCompare(b.institute));}
export function josaaNitOptions(rows:JosaaNitRow[],key:'institute'|'programme'|'quota'|'seatType'|'genderPool'){return [...new Set(rows.map(r=>r[key]))].sort();}
export type JosaaNitPackedRow=[number,string,string,string,string,string,string,string,JosaaNitRankList,JosaaNitRankList];
export function packJosaaNitRows(rows:JosaaNitRow[]):JosaaNitPackedRow[]{return rows.map(r=>[r.sourceTableRow,r.institute,r.programme,r.quota,r.seatType,r.genderPool,r.openingRankRaw,r.closingRankRaw,r.openingRankList,r.closingRankList]);}
export function unpackJosaaNitRows(rows:JosaaNitPackedRow[]):JosaaNitRow[]{return rows.map(([sourceTableRow,institute,programme,quota,seatType,genderPool,openingRankRaw,closingRankRaw,openingRankList,closingRankList])=>({sourceTableRow,institute,programme,quota,seatType,genderPool,openingRankRaw,closingRankRaw,openingRankList,closingRankList}));}
