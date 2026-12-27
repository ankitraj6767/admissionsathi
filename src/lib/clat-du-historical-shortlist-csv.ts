import type {ClatRankRow} from './clat-historical-ranks';
import type {DuCategory,DuPublicRow} from './du-cuet-historical-scores';
import {CLAT_CSV_PINS,CLAT_PDF_PREFIX} from './clat-historical-csv-pins';
import {validClatRank,clatCategoryScopeSelected,type ClatComparisonMetric,type ClatComparisonScope} from './clat-rank-comparison';
import {decimalScore} from './historical-score-comparison';
import {MAX_EXACT_COMPARISON_ROWS} from './historical-comparison-page-size';
import {boundedHistoricalCsv,historicalSourceText} from './historical-shortlist-csv';

const DU_SOURCE='https://admission.uod.ac.in/userfiles/17072026-CutOff_UG_Round_One_compressed.pdf';
const DU_CATEGORIES=['UR','OBC-NCL','SC','ST','EWS','SIKH','PwBD','KM','SGC','ORPHAN FEMALE','ORPHAN MALE'] as const;
export const CLAT_UG_CSV_FILENAME='admission-sathi-clat-ug-2026-round1-historical-shortlist.csv';
export const CLAT_PG_CSV_FILENAME='admission-sathi-clat-pg-2026-round1-historical-shortlist.csv';
export const DU_CSV_FILENAME='admission-sathi-du-cuet-ug-2026-round1-historical-shortlist.csv';
type ClatStatus='at-or-better'|'beyond'|'not-listed'|'deemed-fulfilled'|'invalid'|null;
type DuStatus='at-or-above'|'below'|'not-listed'|'invalid'|null;
type ClatInput={items:{row:ClatRankRow;status:ClatStatus}[];scope:ClatComparisonScope;edition:'UG'|'PG';metric:ClatComparisonMetric;sourceTotal:number;confirmed:boolean};
type DuInput={items:{row:DuPublicRow;status:DuStatus}[];programme:string;category:DuCategory;collegeFilter?:string;sourceUrl:string;sourceTotal:number;confirmed:boolean};

const complete=(items:readonly unknown[],total:number,confirmed:boolean)=>confirmed===true&&Number.isSafeInteger(total)&&total>0&&total<=MAX_EXACT_COMPARISON_ROWS&&items.length===total;
const positiveInt=(v:number)=>Number.isSafeInteger(v)&&v>0;
const isClatCell=(v:string|null)=>v===null||v==='**'||v==='-'||(typeof v==='string'&&validClatRank(v)!==null);
function clatClassification(value:string|null,status:ClatStatus):string|null{
    if(value==='**')return status==='deemed-fulfilled'?'No comparison: issuer marker ** (deemed fulfilled)':null;
    if(value===null||value==='-')return status==='not-listed'?'No comparison: '+(value===null?'source value not listed':'issuer dash'):null;
    if(validClatRank(value)===null)return null;
    return status==='at-or-better'?'At or better than historical cutoff':status==='beyond'?'Beyond historical cutoff':null;
}
function duClassification(value:string|null,status:DuStatus):string|null{
    if(value===null)return status==='not-listed'?'No comparison: source cell blank':null;
    if(decimalScore(value)===null)return null;
    return status==='at-or-above'?'At or above historical score':status==='below'?'Below historical score':null;
}
/** Public coordinates and categorical result only. No rank/score input,
 * form data, private state, persistence or external URL construction. */
export function buildClatHistoricalShortlistCsv({items,scope,edition,metric,sourceTotal,confirmed}:ClatInput):string|null{
    if(!complete(items,sourceTotal,confirmed)||!['UG','PG'].includes(edition)||!['air','categoryRank'].includes(metric)||
        !historicalSourceText(scope.reservation,512)||
        (scope.entryId!==null&&!positiveInt(scope.entryId))||
        (metric==='categoryRank'&&!clatCategoryScopeSelected(scope)))return null;
    const pins:Readonly<Record<number,readonly [string,string,number]>>=CLAT_CSV_PINS[edition];
    const entries=new Set<number>(),programmes=new Set<string>(),matrix:(string|number)[][]=[[
        'Historical source year','Historical round','Issuer','Edition','Programme/list','Reservation type','Reservation',
        'Issuer-listed reservation seats (not current vacancies)','Official AIR cutoff','Official category rank cutoff','Compared rank basis',
        'Historical comparison (not admission outcome)','Official source PDF URL','Issuer list ID','Issuer PDF page','Interpretation',
    ]];
    for(const {row,status} of items){
        if(!positiveInt(row.entryId)||!Object.hasOwn(pins,row.entryId)||
            !['vertical','horizontal'].includes(row.type)||row.type+'|'+row.reservation!==scope.reservation||
            (scope.entryId!==null&&row.entryId!==scope.entryId)||
            !historicalSourceText(row.reservation,512)||!historicalSourceText(row.programme)||
            !positiveInt(row.seats)||!isClatCell(row.air)||!isClatCell(row.categoryRank))return null;
        const [label,file,page]=pins[row.entryId];
        if(row.programme!==label||row.sourceUrl!==CLAT_PDF_PREFIX+file||row.sourcePage!==page||
            entries.has(row.entryId)||programmes.has(row.programme))return null;
        const classification=clatClassification(row[metric],status);
        if(!classification)return null;
        entries.add(row.entryId);programmes.add(row.programme);
        matrix.push([2026,'First Provisional Allotment List','Consortium of National Law Universities',edition,row.programme,
            row.type,row.reservation,row.seats,row.air??'',row.categoryRank??'',metric==='air'?'All India Rank (AIR)':'Exact programme/list category rank',
            classification,row.sourceUrl+'#page='+row.sourcePage,row.entryId,row.sourcePage,
            'Observed 2026 historical threshold; not current eligibility, seat offer, probability or forecast.']);
    }
    return boundedHistoricalCsv(matrix);
}
export function buildDuHistoricalShortlistCsv({items,programme,category,collegeFilter,sourceUrl,sourceTotal,confirmed}:DuInput):string|null{
    if(!complete(items,sourceTotal,confirmed)||!historicalSourceText(programme)||!DU_CATEGORIES.includes(category)||
        (collegeFilter!==undefined&&collegeFilter!==''&&!historicalSourceText(collegeFilter))||sourceUrl!==DU_SOURCE)return null;
    const serials=new Set<number>(),colleges=new Set<string>(),matrix:(string|number)[][]=[[
        'Historical source year','Historical round','Issuer','College','Programme','Category','Official programme minimum allocation score',
        'Score basis','Historical comparison (not admission outcome)','Official source PDF URL','Issuer table row','Issuer PDF start page',
        'Issuer PDF end page','Interpretation',
    ]];
    for(const {row,status} of items){
        if(!positiveInt(row.serial)||row.serial>1393||!positiveInt(row.sourcePage)||row.sourcePage>58||
            !positiveInt(row.sourceEndPage)||row.sourceEndPage<row.sourcePage||row.sourceEndPage>58||
            row.programme!==programme||row.category!==category||!historicalSourceText(row.college)||
            (collegeFilter&&row.college!==collegeFilter)||serials.has(row.serial)||colleges.has(row.college)||
            (row.score!==null&&(typeof row.score!=='string'||decimalScore(row.score)===null)))return null;
        const classification=duClassification(row.score,status);
        if(!classification)return null;
        serials.add(row.serial);colleges.add(row.college);
        matrix.push(['2026–27','Round I','University of Delhi',row.college,row.programme,row.category,row.score??'',
            'Confirmed compatible programme, subject combination, category and historical scoring basis',
            classification,DU_SOURCE+'#page='+row.sourcePage,row.serial,row.sourcePage,row.sourceEndPage,
            'Observed 2026–27 minimum allocation score; not current eligibility, seat offer, probability or forecast.']);
    }
    return boundedHistoricalCsv(matrix);
}
