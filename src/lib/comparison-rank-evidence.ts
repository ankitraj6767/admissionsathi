import { reportedYear } from '@/lib/college-comparison';

export type RankedComparisonScope={collegeId:string;collegeName:string;year:number;categoryName:string;rank:number};
export type RankingEvidenceRow={college:unknown;collegeName:string;year:number;categoryName:string;rank:number;publisher:string;status:string;sourceUrl?:string};

/** Exact official edition/category table names, not just an arbitrary NIRF
 * homepage or a generic institute source note. */
const TABLES:Record<string,string>={
    overall:'Overall',engineering:'Engineering',university:'University',college:'College',medical:'Medical',
    management:'Management',pharmacy:'Pharmacy',law:'Law',dental:'Dental',
    'architecture and planning':'Architecture','agriculture and allied sectors':'Agriculture',
    architecture:'Architecture',agriculture:'Agriculture',
};
function categoryKey(value:string){return value.trim().toLowerCase().replace(/\s+/g,' ');}
export function comparableNirfSource(value:unknown,year:number,categoryName:string):string|null {
    const table=TABLES[categoryKey(categoryName)];
    if(typeof value!=='string'||!table||reportedYear(year)===null||year<2016||year>new Date().getUTCFullYear())return null;
    try {
        const parsed=new URL(value);
        if(parsed.protocol!=='https:'||!['nirfindia.org','www.nirfindia.org'].includes(parsed.hostname)||
            parsed.username||parsed.password||parsed.port||parsed.search||parsed.hash||
            parsed.pathname.toLowerCase()!==('/Rankings/'+year+'/'+table+'Ranking.html').toLowerCase())return null;
        return parsed.href;
    } catch {return null;}
}
export function exactComparisonRanking(scope:RankedComparisonScope,rows:RankingEvidenceRow[]):{key:string;url:string}|null {
    const matches=rows.filter(row=>String(row.college)===scope.collegeId&&row.collegeName===scope.collegeName&&
        row.year===scope.year&&row.categoryName===scope.categoryName&&row.publisher==='NIRF'&&row.status==='active');
    // Multiple active records for the same edition/category are ambiguous.
    if(matches.length!==1||matches[0].rank!==scope.rank||!Number.isInteger(scope.rank)||scope.rank<=0)return null;
    const url=comparableNirfSource(matches[0].sourceUrl,scope.year,scope.categoryName);
    return url ? {key:`${scope.year}:${categoryKey(scope.categoryName)}`,url}:null;
}
export function safeComparisonRankSource(url:unknown,scope:string|null|undefined):string|null {
    const match=/^(\d{4}):(.+)$/.exec(scope??'');
    return match?comparableNirfSource(url,Number(match[1]),match[2]):null;
}
