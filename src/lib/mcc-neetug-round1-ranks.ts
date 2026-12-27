import 'server-only';
import data from '../../data/verified/mcc-neetug-2026-round1-ranks.json';

export const MCC_UG_SOURCE=data.sourceUrl;
export const MCC_UG_SOURCE_INDEX=data.sourceIndex;
export const MCC_UG_SOURCE_SHA256=data.sourceSha256;
export const MCC_UG_REVIEWED=data.reviewedOn;
export type MccRankRow={quota:string;institution:string;programme:string;allottedCategory:string;firstRank:number;lastRank:number;firstPage:number;lastPage:number;allotmentCount:number};
// Compact reviewed dictionaries keep the source file small. The client receives
// only a bounded page; rows are decoded after server-side filtering.
const rows=data.rows;
const sortLabels=(values:string[])=>[...values].sort((a,b)=>a.localeCompare(b,'en-IN'));
export const MCC_UG_QUOTAS=sortLabels(data.quotas);
export const MCC_UG_PROGRAMMES=sortLabels(data.programmeLabels);
export const MCC_UG_CATEGORIES=sortLabels(data.allottedCategories);
export const MCC_UG_COUNTS={
    sourcePages:data.sourcePages,
    sourceRecords:data.sourceRecordCount,
    specialNriExcluded:data.remarks.nriPriorityAnnotatedExcluded,
    specialCwExcluded:data.remarks.cwRankAnnotatedExcluded,
    allotments:rows.reduce((sum,row)=>sum+row[8],0),
    groups:rows.length,
    institutionLabels:data.institutionLabels.length,
    programmeLabels:MCC_UG_PROGRAMMES.length,
};
const PAGE_SIZE=24;
type Query=Record<string,string|string[]|undefined>;
type Filters={quota:string;programme:string;category:string;institution:string;q:string;page:number;invalid:boolean};
const one=(value:Query[string])=>typeof value==='string'&&value.length<=250?value:'';
export function parseMccUgFilters(query:Query):Filters{
    const quota=one(query.quota),programme=one(query.programme),category=one(query.category),page=one(query.page);
    const institution=one(query.institution);
    const rawTerm=typeof query.q==='string'?query.q:'';
    const q=rawTerm.trim();
    const validTerm=q.length<=80&&!Array.from(q).some(char=>char.charCodeAt(0)<32||char.charCodeAt(0)===127)&&(query.q===undefined||typeof query.q==='string');
    return {
        quota:MCC_UG_QUOTAS.includes(quota)?quota:'',
        programme:MCC_UG_PROGRAMMES.includes(programme)?programme:'',
        category:MCC_UG_CATEGORIES.includes(category)?category:'',
        institution:data.institutionLabels.includes(institution)?institution:'',
        q:validTerm?q:'',
        page:/^[1-9]\d{0,2}$/.test(page)?Number(page):1,
        invalid:(query.quota!==undefined&&query.quota!==''&&!MCC_UG_QUOTAS.includes(quota))||
            (query.programme!==undefined&&query.programme!==''&&!MCC_UG_PROGRAMMES.includes(programme))||
            (query.category!==undefined&&query.category!==''&&!MCC_UG_CATEGORIES.includes(category))||
            (query.institution!==undefined&&!data.institutionLabels.includes(institution))||
            !validTerm ||(query.page!==undefined&&!/^[1-9]\d{0,2}$/.test(page)),
    };
}
function decode(row:number[]):MccRankRow{
    return {quota:data.quotas[row[0]],institution:data.institutionLabels[row[1]],programme:data.programmeLabels[row[2]],
        allottedCategory:data.allottedCategories[row[3]],firstRank:row[4],lastRank:row[5],firstPage:row[6],lastPage:row[7],allotmentCount:row[8]};
}
export function queryMccUgRows(filters:Filters) {
    if(filters.invalid)throw new Error('Invalid or repeated MCC filter');
    const term=filters.q.toLowerCase();
    const quotaIndex=data.quotas.indexOf(filters.quota),programmeIndex=data.programmeLabels.indexOf(filters.programme),categoryIndex=data.allottedCategories.indexOf(filters.category);
    const exactInstitutionIndex=data.institutionLabels.indexOf(filters.institution);
    const institutions=term?new Set(data.institutionLabels.flatMap((label,index)=>label.toLowerCase().includes(term)?[index]:[])):null;
    const filtered=rows.filter(row=>(!filters.quota||row[0]===quotaIndex)&&
        (!filters.programme||row[2]===programmeIndex)&&(!filters.category||row[3]===categoryIndex)&&
        (!filters.institution||row[1]===exactInstitutionIndex)&&(!institutions||institutions.has(row[1])));
    const pageCount=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
    const page=Math.min(Math.max(filters.page,1),pageCount);
    return {rows:filtered.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(decode),total:filtered.length,page,pageCount};
}
export function mccUgHref(filters:Filters,page:number){
    const q=new URLSearchParams();
    if(filters.quota)q.set('quota',filters.quota);
    if(filters.programme)q.set('programme',filters.programme);
    if(filters.category)q.set('category',filters.category);
    if(filters.institution)q.set('institution',filters.institution);
    if(filters.q)q.set('q',filters.q);
    if(page>1)q.set('page',String(page));
    const value=q.toString();
    return '/neet-ug-mcc-historical-ranks'+(value?'?'+value:'');
}
