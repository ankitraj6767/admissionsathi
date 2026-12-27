import 'server-only';
import data from '../../data/verified/du-cuet-pg-2026-round1-selected-scores.json';
import {DU_PG_PROGRAMMES,type DuPgScoreRow,type DuPgFilters} from './du-pg-score-comparison';
export const DU_PG_SOURCE='https://admission.uod.ac.in/userfiles/downloads/2026/16062026_PG_Minimum_Allocation_Scores_Round1.pdf';
export const DU_PG_CSAS='https://admission.uod.ac.in/userfiles/downloads/2026/15052026_PG-CSAS.pdf';
export const DU_PG_BOI='https://admission.uod.ac.in/2025/userfiles/downloads/2025/23122025_Bulletin-of-Information-Two-Year_PG_compressed.pdf';
export const DU_PG_NTA_BULLETIN='https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2025/12/202512161583029269.pdf';
const serials=new Set<number>(),scopes=new Set<string>();
if(data.sourceUrl!==DU_PG_SOURCE||data.sourceSha256!=='e678fbb08665bfc94e1c59e863b1940cbfa7aabd4f09b1ddbfaef566167ec7d4'||
    data.academicCycle!=='2026-27'||data.round!=='Round I'||data.boiUrl!==DU_PG_BOI||data.sourcePages!==84||data.rows.length!==511)
    throw new Error('Unexpected verified DU PG source metadata');
const rows:DuPgScoreRow[]=data.rows.map((row):DuPgScoreRow=>{
    const programme=DU_PG_PROGRAMMES.find(item=>item.label===row.programme);
    const key=JSON.stringify([row.programme,row.department,row.category]);
    if(!programme||row.paper!==programme.paper||row.boiPage!==programme.boiPage||!row.department||
        !/^C[12] (?:UR|OBC|SC|ST|EWS|PWD|KM)$/.test(row.category)||!Number.isSafeInteger(row.serial)||row.serial<1||serials.has(row.serial)||scopes.has(key)||
        !Number.isSafeInteger(row.sourcePage)||row.sourcePage<1||row.sourcePage>84||!Number.isSafeInteger(row.score)||row.score< -75||row.score>300)
        throw new Error('Unsafe or duplicate exact DU PG source row');
    serials.add(row.serial);scopes.add(key);
    return {...row,programme:programme.label};
});
const unique=(values:string[])=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'en-IN'));
export const DU_PG_CATEGORIES=unique(rows.map(row=>row.category));
export const DU_PG_DEPARTMENTS=unique(rows.map(row=>row.department));
export const DU_PG_COUNTS={rows:rows.length,programmes:DU_PG_PROGRAMMES.length,categories:DU_PG_CATEGORIES.length,departments:DU_PG_DEPARTMENTS.length};
type Query=Record<string,string|string[]|undefined>;
const single=(value:Query[string])=>typeof value==='string'&&value.length<=220?value:'';
export function parseDuPgFilters(query:Query):DuPgFilters{
    const rawProgramme=single(query.programme),rawCategory=single(query.category),rawDepartment=single(query.department),rawPage=single(query.page);
    const programme=DU_PG_PROGRAMMES.find(item=>item.label===rawProgramme)?.label??'';
    const category=DU_PG_CATEGORIES.includes(rawCategory)?rawCategory:'';
    const department=DU_PG_DEPARTMENTS.includes(rawDepartment)?rawDepartment:'';
    const invalid=(query.programme!==undefined&&query.programme!==''&&!programme)||(query.category!==undefined&&query.category!==''&&!category)||
        (query.department!==undefined&&query.department!==''&&!department)||(query.page!==undefined&&!/^[1-9]\d{0,2}$/.test(rawPage));
    return {programme,category,department,page:/^[1-9]\d{0,2}$/.test(rawPage)?Number(rawPage):1,invalid};
}
export function queryDuPgScores(filters:DuPgFilters){
    if(filters.invalid)throw new Error('Invalid DU PG scope');
    const filtered=rows.filter(row=>(!filters.programme||row.programme===filters.programme)&&(!filters.category||row.category===filters.category)&&(!filters.department||row.department===filters.department));
    const pageSize=filters.programme&&filters.category&&filtered.length<=64?Math.max(24,filtered.length):24;
    const pageCount=Math.max(1,Math.ceil(filtered.length/pageSize)),page=Math.min(Math.max(1,filters.page),pageCount);
    return {rows:filtered.slice((page-1)*pageSize,page*pageSize),total:filtered.length,page,pageCount};
}
export function duPgScoresHref(filters:DuPgFilters,page:number){
    const query=new URLSearchParams();
    if(filters.programme)query.set('programme',filters.programme);
    if(filters.category)query.set('category',filters.category);
    if(filters.department)query.set('department',filters.department);
    if(page>1)query.set('page',String(page));
    return '/du-cuet-pg-historical-scores'+(query.size?'?'+query.toString():'');
}
