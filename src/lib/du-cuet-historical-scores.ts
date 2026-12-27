import 'server-only';
import {historicalComparisonPageSize} from './historical-comparison-page-size';
import data from '../../data/verified/du-cuet-2026-round1-scores.json';

export const DU_ROUND_ONE_SOURCE = data.sourceUrl;
export const DU_ROUND_ONE_REVIEWED = data.reviewedOn;
export const DU_ROUND_ONE_CATEGORIES = [
    'UR','OBC-NCL','SC','ST','EWS','SIKH','PwBD','KM','SGC','ORPHAN FEMALE','ORPHAN MALE',
] as const;
export type DuCategory = typeof DU_ROUND_ONE_CATEGORIES[number];
type DuRow = {serial:number;sourcePage:number;college:string;programme:string;scores:(string|null)[]};
// Validate the tracked mixed-type JSON row structure explicitly before exposing
// typed source records. A dynamic category index can only address score cells.
const rows:DuRow[]=data.rows.map((raw,index)=>{
    const [serial,sourcePage,college,programme,...scores]=raw;
    if(typeof serial!=='number'||serial!==index+1||typeof sourcePage!=='number'||
        !Number.isInteger(sourcePage)||sourcePage<1||sourcePage>58||
        typeof college!=='string'||!college||typeof programme!=='string'||!programme||
        scores.length!==DU_ROUND_ONE_CATEGORIES.length||
        !scores.every((score):score is string|null=>score===null||(typeof score==='string'&&/^-?\d+(?:\.\d{1,4})?$/.test(score)))) {
        throw new Error('Invalid reviewed DU score row');
    }
    return {serial,sourcePage,college,programme,scores};
});
export const DU_ROUND_ONE_COLLEGES = [...new Set(rows.map(r => r.college))].sort((a,b) => a.localeCompare(b,'en-IN'));
export const DU_ROUND_ONE_PROGRAMMES = [...new Set(rows.map(r => r.programme))].sort((a,b) => a.localeCompare(b,'en-IN'));
export const DU_ROUND_ONE_COUNTS = {
    rows: rows.length,
    colleges: DU_ROUND_ONE_COLLEGES.length,
    programmeLabels: DU_ROUND_ONE_PROGRAMMES.length,
    scores: rows.reduce((n,r) => n+r.scores.filter(value => value!==null).length,0),
    blanks: rows.reduce((n,r) => n+r.scores.filter(value => value===null).length,0),
};
export type DuPublicRow = { serial: number; sourcePage: number; sourceEndPage: number; college: string; programme: string; category: DuCategory; score: string | null };
type Query = Record<string,string|string[]|undefined>;
const sortOptions=['issuer','score-desc','score-asc'] as const;
type Sort = typeof sortOptions[number];
export type DuFilters = { college: string; programme: string; category: DuCategory; sort: Sort; page: number; invalid:boolean };
export const PAGE_SIZE = 24;
function one(value: Query[string]) { return typeof value === 'string' && value.length <= 220 ? value : ''; }
export function parseDuFilters(query: Query): DuFilters {
    const college = one(query.college);
    const programme = one(query.programme);
    const rawCategory = one(query.category);
    const rawSort = one(query.sort);
    const page = one(query.page);
    return {
        college: DU_ROUND_ONE_COLLEGES.includes(college) ? college : '',
        programme: DU_ROUND_ONE_PROGRAMMES.includes(programme) ? programme : '',
        category: DU_ROUND_ONE_CATEGORIES.find(x => x===rawCategory) ?? 'UR',
        sort: sortOptions.find(x=>x===rawSort) ?? 'issuer',
        page: /^[1-9]\d{0,2}$/.test(page) ? Number(page) : 1,
        invalid: (query.college!==undefined && query.college!=='' && !DU_ROUND_ONE_COLLEGES.includes(college)) ||
            (query.programme!==undefined && query.programme!=='' && !DU_ROUND_ONE_PROGRAMMES.includes(programme)) ||
            (query.category!==undefined && !DU_ROUND_ONE_CATEGORIES.some(x=>x===rawCategory)) ||
            (query.sort!==undefined && !sortOptions.some(x=>x===rawSort)) ||
            (query.page!==undefined && !/^[1-9]\d{0,2}$/.test(page)),
    };
}
export function queryDuScores(filters: DuFilters) {
    // Recheck at use boundary: unknown/repeated parameters must not broaden a
    // request into a misleading category or cross-programme score analysis.
    if (filters.invalid) throw new Error('Invalid or ambiguous DU score filter');
    const index = DU_ROUND_ONE_CATEGORIES.indexOf(filters.category);
    if (index < 0) throw new Error('Unknown issuer category');
    const filtered: DuPublicRow[] = rows
        .filter(row => (!filters.college || row.college===filters.college) && (!filters.programme || row.programme===filters.programme))
        .map(row => ({serial:row.serial,sourcePage:row.sourcePage,sourceEndPage:data.continuations.find(x=>x.serial===row.serial)?.toPage??row.sourcePage,college:row.college,programme:row.programme,category:filters.category,score:row.scores[index] ?? null}));
    if (filters.programme && filters.sort !== 'issuer') filtered.sort((a,b) => {
        if (a.score===null) return b.score===null?a.serial-b.serial:1;
        if (b.score===null) return -1;
        const diff=Number(a.score)-Number(b.score);
        return (filters.sort==='score-desc'?-diff:diff)||a.serial-b.serial;
    });
    const pageSize=historicalComparisonPageSize(Boolean(filters.programme),filtered.length,PAGE_SIZE);
    const pageCount = Math.max(1,Math.ceil(filtered.length/pageSize));
    const page=Math.min(Math.max(1,filters.page),pageCount);
    return { rows:filtered.slice((page-1)*pageSize,page*pageSize),total:filtered.length,
        listed:filtered.filter(x=>x.score!==null).length,page,pageCount };
}
export function duScoresHref(filters: DuFilters, page: number) {
    const q = new URLSearchParams();
    if (filters.college) q.set('college',filters.college);
    if (filters.programme) q.set('programme',filters.programme);
    if (filters.category!=='UR') q.set('category',filters.category);
    if (filters.sort!=='issuer') q.set('sort',filters.sort);
    if (page>1) q.set('page',String(page));
    const query=q.toString();
    return '/du-cuet-historical-scores'+(query?'?'+query:'');
}
