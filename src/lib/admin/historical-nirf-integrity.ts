import 'server-only';
import { ConflictError } from '@/lib/action-helpers';
import { REVIEWED_COHORTS, expectedImportId, type ReviewedInstitution } from './import-review';

type Values=Record<string,unknown>;
const reviewed=REVIEWED_COHORTS.flatMap(cohort=>cohort.institutions);
const collegeRows=new Map(reviewed.map(row=>[expectedImportId('college:'+row.sourceId),row]));
const rankingRows=new Map(reviewed.map(row=>[expectedImportId('ranking:'+row.sourceId+':'+row.rankingYear),row]));
export const COLLEGE_HISTORICAL_RANK_FIELDS=['ranking.nirfOverall','ranking.nirfCategory','ranking.nirfCategoryName','ranking.year'] as const;
export const COLLEGE_HISTORICAL_LOCK_FIELDS=['name','state','city','ownership','contact.website','dataSourceNote',...COLLEGE_HISTORICAL_RANK_FIELDS] as const;
export const CANONICAL_RANKING_FIELDS=['publisher','year','categoryName','college','rank','score','sourceUrl'] as const;
const identity=(v:unknown)=>String(v??'').toLowerCase();
const normalizedText=(v:unknown)=>typeof v==='string'?v.trim():'';
const absent=(v:unknown)=>v===undefined||v===null||v==='';
function equivalent(a:unknown,b:unknown):boolean {
    if(absent(a)&&absent(b))return true;
    if(a===b)return true;
    if(a instanceof Date||b instanceof Date){const x=a instanceof Date?a:new Date(String(a)),y=b instanceof Date?b:new Date(String(b));return Number.isFinite(x.getTime())&&x.getTime()===y.getTime();}
    if(a&&typeof a==='object'&&'_bsontype' in a&&a._bsontype==='ObjectId')return identity(a)===identity(b);
    if(b&&typeof b==='object'&&'_bsontype' in b&&b._bsontype==='ObjectId')return identity(a)===identity(b);
    return typeof a==='string'&&typeof b==='string'&&a.trim()===b.trim();
}
export function historicalValue(record:Values|null,field:string):unknown {
    if(!record)return undefined;
    if(Object.hasOwn(record,field))return record[field];
    return field.split('.').reduce<unknown>((v,key)=>v&&typeof v==='object'&&!Array.isArray(v)?(v as Values)[key]:undefined,record);
}
/** Same exact source token + URL and suffix boundary as the public evidence
 * join. A name, slug, approximate domain or ordinary source citation alone
 * never turns a manual record into an importer-owned historical identity. */
function recordedSource(note:unknown,row:ReviewedInstitution):boolean {
    if(typeof note!=='string')return false;
    return [': ',', '].some(delimiter=>{
        const marker='('+row.sourceId+')'+delimiter+row.rankingSource;
        const at=note.indexOf(marker);
        return at>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(note.slice(at+marker.length));
    });
}
export function importedCollegeAttribution(record:Values|null):boolean {
    return Boolean(record&&(collegeRows.has(identity(record._id))||reviewed.some(row=>recordedSource(record.dataSourceNote,row))));
}
export function historicalEditableFields(model:string):readonly string[] {
    return model==='College'?COLLEGE_HISTORICAL_LOCK_FIELDS:model==='Ranking'?[...CANONICAL_RANKING_FIELDS,'status']:[];
}
export function preserveOmittedHistoricalRankFields(model:string,provided:Values,parsed:Values):Values {
    if(model!=='College')return parsed;
    const result={...parsed};
    for(const field of COLLEGE_HISTORICAL_LOCK_FIELDS)if(!Object.hasOwn(provided,field))delete result[field];
    return result;
}
/** The official historical identity, note and denormalized rank must remain
 * attributed to the same source. Manual/non-imported rows remain editable. */
export function protectHistoricalCollege(previous:Values|null,patch:Values):void {
    if(importedCollegeAttribution(previous)){
        for(const field of COLLEGE_HISTORICAL_LOCK_FIELDS){
            if(Object.hasOwn(patch,field)&&!equivalent(historicalValue(previous,field),patch[field])) {
                throw new ConflictError('This is a reviewed historical NIRF identity. Reconcile its source in catalogue review rather than rewriting its imported identity or ranking.');
            }
            delete patch[field];
        }
        return;
    }
    if(Object.hasOwn(patch,'dataSourceNote')&&reviewed.some(row=>recordedSource(patch.dataSourceNote,row))) {
        throw new ConflictError('Reviewed importer source identifiers cannot be assigned through the generic college editor. Use the source import review.');
    }
}
function reviewedScope(record:Values|null):ReviewedInstitution|undefined {
    if(!record)return undefined;
    const row=collegeRows.get(identity(record.college));
    return row&&normalizedText(record.publisher).toUpperCase()==='NIRF'&&Number(record.year)===row.rankingYear&&normalizedText(record.categoryName).toLowerCase()===row.category.toLowerCase()?row:undefined;
}
/** Expected importer ID remains authoritative even if a previous generic edit
 * already corrupted fields or cleared the source URL. Other rows are pinned
 * only when they actually claim the same deterministic college/scope/URL. */
export function canonicalHistoricalRanking(record:Values|null):ReviewedInstitution|undefined {
    if(!record)return undefined;
    const expected=rankingRows.get(identity(record._id));
    if(expected)return expected;
    const scope=reviewedScope(record);
    return scope&&normalizedText(record.sourceUrl)===scope.rankingSource?scope:undefined;
}
export function exactCanonicalHistoricalRanking(record:Values,row:ReviewedInstitution):boolean {
    return normalizedText(record.publisher)==='NIRF'&&record.year===row.rankingYear&&normalizedText(record.categoryName)===row.category
        &&identity(record.college)===expectedImportId('college:'+row.sourceId)&&record.rank===row.rank
        &&record.score===row.score&&normalizedText(record.sourceUrl)===row.rankingSource;
}
/** Never erase canonical evidence while the college's imported historical
 * summary still claims it. A previously inaccurate row can be corrected only
 * to its exact reviewed values. Separate years/categories and manual source
 * rows retain the ordinary source-claim policy. */
export function protectHistoricalRanking(previous:Values|null,patch:Values,operation:'create'|'update'|'delete'|'restore'|'bulk'):void {
    const pinned=canonicalHistoricalRanking(previous);
    const next={...previous,...patch};
    const changed=CANONICAL_RANKING_FIELDS.some(field=>Object.hasOwn(patch,field)&&!equivalent(previous?.[field],patch[field]));
    const statusChanged=Object.hasOwn(patch,'status')&&patch.status!==previous?.status;
    const evidenceChanged=['sourceRetrievedAt','sourceNote'].some(field=>Object.hasOwn(patch,field)&&!equivalent(previous?.[field],patch[field]));
    if(pinned){
        if(operation==='delete'||(statusChanged&&next.status!=='active')){
            throw new ConflictError('This is canonical historical NIRF evidence. Reconcile its attributed college summary and source together; generic deletion or disabling would leave the summary unsupported.');
        }
        if((changed||statusChanged||evidenceChanged||operation==='restore')&&!exactCanonicalHistoricalRanking(next,pinned)){
            throw new ConflictError('Canonical historical NIRF values must match the exact reviewed source row. Review the manifest before correcting this record.');
        }
        for(const field of CANONICAL_RANKING_FIELDS)if(Object.hasOwn(patch,field)&&equivalent(previous?.[field],patch[field]))delete patch[field];
        return;
    }
    // Do not let a second generic row impersonate the importer-owned year/
    // category for the same known college. Existing conflicting rows may be
    // explicitly disabled or removed; reviewed importer reconciliation owns
    // missing canonical evidence and avoids duplicate official claims.
    if(operation!=='delete'&&next.status!=='inactive'&&next.status!=='archived'&&reviewedScope(next)
        &&(!previous||changed||statusChanged||evidenceChanged||operation==='restore')){
        throw new ConflictError('This historical NIRF scope is owned by the reviewed import. Use catalogue coverage and reconcile its canonical ranking rather than creating or changing a competing row.');
    }
}
