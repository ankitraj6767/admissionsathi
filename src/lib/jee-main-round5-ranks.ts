import 'server-only';
import {z} from 'zod';
import nitCse from '../../data/verified/josaa-2026-round5-nit-cse.json';
import nitSupplement from '../../data/verified/josaa-2026-round5-nit-other-programmes.json';
import iiitGftiCse from '../../data/verified/josaa-2026-round5-iiit-gfti-cse.json';
import iiitSupplement from '../../data/verified/josaa-2026-round5-iiit-other-programmes.json';
import gftiSupplement from '../../data/verified/josaa-2026-round5-gfti-other-programmes.json';
import {JOSAA_SOURCE_QUOTAS,JOSAA_GENDER_POOLS,JOSAA_RANK_LISTS,josaaRankListForSeatType,positiveRank} from './source-native-rank-scope';

export const JEE_MAIN_ORCR_SOURCE='https://josaa.admissions.nic.in/Applicant/seatallotmentresult/currentorcr.aspx';
export const JEE_MAIN_ORCR_PORTAL='https://josaa.nic.in/or-cr/';
const scopes=['NIT','IIIT','GFTI'] as const;
type Scope=typeof scopes[number];
const sourceMetadata=z.object({year:z.literal(2026),round:z.literal(5),academicCycle:z.literal('2026-27'),source:z.literal(JEE_MAIN_ORCR_SOURCE),reviewedOn:z.string().date(),records:z.array(z.unknown())}).passthrough();
const descriptor=z.object({sourceTableRowCount:z.number().int().positive(),tableSha256:z.string().regex(/^[a-f0-9]{64}$/)}).passthrough();
const record=z.object({
    scope:z.enum(scopes).optional(),sourceTableRow:z.number().int().positive(),institute:z.string().min(1),programme:z.string().min(1),
    quota:z.enum(JOSAA_SOURCE_QUOTAS),seatType:z.string().min(1),genderPool:z.enum(JOSAA_GENDER_POOLS),
    openingRankRaw:z.string(),closingRankRaw:z.string(),openingRankList:z.enum(JOSAA_RANK_LISTS),closingRankList:z.enum(JOSAA_RANK_LISTS),
}).strict();
export type JeeMainRankRow=z.infer<typeof record>&{scope:Scope;sourceManifest:string;sourceTableSha256:string;sourceReviewedOn:string;sourceTableRowCount:number};
const imports=[
    {name:'josaa-2026-round5-nit-cse.json',data:nitCse,scope:'NIT'},
    {name:'josaa-2026-round5-nit-other-programmes.json',data:nitSupplement,scope:'NIT'},
    {name:'josaa-2026-round5-iiit-gfti-cse.json',data:iiitGftiCse,scope:undefined},
    {name:'josaa-2026-round5-iiit-other-programmes.json',data:iiitSupplement,scope:'IIIT'},
    {name:'josaa-2026-round5-gfti-other-programmes.json',data:gftiSupplement,scope:'GFTI'},
] as const;
function loadSourceRows():JeeMainRankRow[]{
    const seenTableRows=new Set<string>(),seenScopes=new Set<string>();
    return imports.flatMap(input=>{
        const metadata=sourceMetadata.parse(input.data);
        const multi=z.array(descriptor.extend({scope:z.enum(scopes)})).optional().parse(metadata.sources);
        return metadata.records.map(value=>{
            const row=record.parse(value);
            const scope=row.scope??input.scope;
            if(!scope||input.scope&&row.scope&&input.scope!==row.scope)throw new Error('JoSAA source scope mismatch');
            const table=descriptor.parse(multi?.find(s=>s.scope===scope)??metadata.sourceDescriptor??metadata);
            const rankList=josaaRankListForSeatType(row.seatType);
            const opening=positiveRank(row.openingRankRaw),closing=positiveRank(row.closingRankRaw);
            if(!rankList||row.openingRankList!==rankList||row.closingRankList!==rankList||opening===null||closing===null||opening>closing||row.sourceTableRow>table.sourceTableRowCount)throw new Error('Unsafe JoSAA rank source row');
            const tableKey=scope+'|'+row.sourceTableRow;
            const scopeKey=JSON.stringify([scope,row.institute,row.programme,row.quota,row.seatType,row.genderPool]);
            if(seenTableRows.has(tableKey)||seenScopes.has(scopeKey))throw new Error('Duplicate JoSAA rank source row');
            seenTableRows.add(tableKey);seenScopes.add(scopeKey);
            return {...row,scope,sourceManifest:input.name,sourceTableSha256:table.tableSha256,sourceReviewedOn:metadata.reviewedOn,sourceTableRowCount:table.sourceTableRowCount};
        });
    });
}
const rows=loadSourceRows();
const unique=(values:string[])=>[...new Set(values)].sort((a,b)=>a.localeCompare(b,'en-IN'));
export const JEE_MAIN_OPTIONS={
    scopes,programmes:unique(rows.map(r=>r.programme)),institutes:unique(rows.map(r=>r.institute)),
    quotas:unique(rows.map(r=>r.quota)),seatTypes:unique(rows.map(r=>r.seatType)),genderPools:unique(rows.map(r=>r.genderPool)),
};
export const JEE_MAIN_COUNTS={
    rows:rows.length,institutes:JEE_MAIN_OPTIONS.institutes.length,programmes:JEE_MAIN_OPTIONS.programmes.length,
    nit:rows.filter(r=>r.scope==='NIT').length,iiit:rows.filter(r=>r.scope==='IIIT').length,gfti:rows.filter(r=>r.scope==='GFTI').length,
};
type Query=Record<string,string|string[]|undefined>;
export type JeeFilters={scope:Scope|'';programme:string;institute:string;quota:string;seatType:string;genderPool:string;page:number;invalid:boolean};
const one=(value:Query[string])=>typeof value==='string'&&value.length<=220?value:'';
export function parseJeeFilters(query:Query):JeeFilters{
    const scope=one(query.scope),programme=one(query.programme),institute=one(query.institute),quota=one(query.quota),seatType=one(query.seatType),genderPool=one(query.genderPool),page=one(query.page);
    const invalidOption=(original:Query[string],value:string,options:readonly string[])=>original!==undefined&&original!==''&&!options.includes(value);
    return {
        scope:scopes.find(x=>x===scope)??'',
        programme:JEE_MAIN_OPTIONS.programmes.includes(programme)?programme:'',
        institute:JEE_MAIN_OPTIONS.institutes.includes(institute)?institute:'',
        quota:JEE_MAIN_OPTIONS.quotas.includes(quota)?quota:'',
        seatType:JEE_MAIN_OPTIONS.seatTypes.includes(seatType)?seatType:'',
        genderPool:JEE_MAIN_OPTIONS.genderPools.includes(genderPool)?genderPool:'',
        page:/^[1-9]\d{0,2}$/.test(page)?Number(page):1,
        invalid:invalidOption(query.scope,scope,scopes)||invalidOption(query.programme,programme,JEE_MAIN_OPTIONS.programmes)||
            invalidOption(query.institute,institute,JEE_MAIN_OPTIONS.institutes)||invalidOption(query.quota,quota,JEE_MAIN_OPTIONS.quotas)||
            invalidOption(query.seatType,seatType,JEE_MAIN_OPTIONS.seatTypes)||invalidOption(query.genderPool,genderPool,JEE_MAIN_OPTIONS.genderPools)||
            (query.page!==undefined&&!/^[1-9]\d{0,2}$/.test(page))||query.round!==undefined&&one(query.round)!=='5',
    };
}
export function queryJeeMainRows(filters:JeeFilters){
    if(filters.invalid)throw new Error('Invalid or repeated JoSAA filter');
    const matches=rows.filter(r=>(!filters.scope||r.scope===filters.scope)&&(!filters.programme||r.programme===filters.programme)&&
        (!filters.institute||r.institute===filters.institute)&&(!filters.quota||r.quota===filters.quota)&&
        (!filters.seatType||r.seatType===filters.seatType)&&(!filters.genderPool||r.genderPool===filters.genderPool));
    const pageCount=Math.max(1,Math.ceil(matches.length/24));
    const page=Math.min(Math.max(1,filters.page),pageCount);
    return {rows:matches.slice((page-1)*24,page*24),total:matches.length,page,pageCount};
}
export function jeeMainHref(filters:JeeFilters,page:number){
    const q=new URLSearchParams();
    for(const [key,value] of Object.entries(filters))if(key!=='invalid'&&key!=='page'&&typeof value==='string'&&value)q.set(key,value);
    if(page>1)q.set('page',String(page));
    const text=q.toString();
    return '/jee-main-historical-rank-match'+(text?'?'+text:'');
}
