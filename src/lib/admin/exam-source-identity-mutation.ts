import 'server-only';
import {ConflictError} from '@/lib/action-helpers';
import {EXAM_SOURCE_IDENTITY_TUPLE,examSourceIdentityMatchesRecord} from '@/lib/exam-source-identity-provenance';
type Row=Record<string,unknown>;
export const EXAM_SOURCE_IDENTITY_MARKER='sourceIdentityDraft';
const FIELDS=[...EXAM_SOURCE_IDENTITY_TUPLE,'slugHistory'] as const;
const publicStatus=(v:unknown)=>v==='published'||v==='scheduled';
const reviewStatus=(v:unknown)=>v==='draft'||v==='in_review'||v==='archived';

export function hasExamSourceIdentityMarker(row:Row|null):boolean{return !!row&&Object.hasOwn(row,EXAM_SOURCE_IDENTITY_MARKER);}
export function rejectExamSourceIdentityMarkerInput(model:string,values:Row):void{
    if(model==='Exam'&&Object.keys(values).some(k=>k===EXAM_SOURCE_IDENTITY_MARKER||k.startsWith(EXAM_SOURCE_IDENTITY_MARKER+'.')))throw new ConflictError('Reviewed exam identity provenance cannot originate in the generic exam editor.');
}
export function preserveOmittedExamSourceIdentityFields(model:string,provided:Row,parsed:Row):Row{
    if(model!=='Exam')return parsed;
    const next={...parsed};for(const k of FIELDS)if(!Object.hasOwn(provided,k))delete next[k];
    return next;
}
export function examSourceIdentityGuardFields(model:string):readonly string[]{return model==='Exam'?[EXAM_SOURCE_IDENTITY_MARKER,...FIELDS,'publishedAt']:[];}
function same(field:string,a:unknown,b:unknown):boolean{
    if(a===b)return true;
    if(field==='officialWebsite'&&typeof a==='string'&&typeof b==='string'){try{return new URL(a).href===new URL(b).href;}catch{return false;}}
    return Array.isArray(a)&&Array.isArray(b)&&JSON.stringify(a)===JSON.stringify(b);
}
export function prepareExamSourceIdentityMutation(model:string,previous:Row|null,patch:Row,operation:'create'|'update'|'restore'|'bulk'):void{
    rejectExamSourceIdentityMarkerInput(model,patch);
    if(model!=='Exam'||!hasExamSourceIdentityMarker(previous))return;
    if(!previous)throw new ConflictError('Reviewed exam source identity unavailable.');
    const valid=examSourceIdentityMatchesRecord(previous.sourceIdentityDraft,previous)&&reviewStatus(previous.status)&&previous.publishedAt===undefined;
    const nextStatus=Object.hasOwn(patch,'status')?patch.status:previous.status;
    // A malformed stored marker can be archived/soft-deleted, never edited,
    // reactivated, restored or made public by a generic operation.
    if(!valid){
        if(operation!=='restore'&&patch.status==='archived'&&Object.keys(patch).every(k=>k==='status'))return;
        throw new ConflictError('Reviewed exam identity is inconsistent. Archive or reconcile in the dedicated source review before editing/restoring.');
    }
    if(publicStatus(nextStatus)||!reviewStatus(nextStatus)||Object.hasOwn(patch,'publishedAt'))throw new ConflictError('Reviewed exam identity drafts require a separate verified publication workflow.');
    for(const field of FIELDS){
        if(!Object.hasOwn(patch,field))continue;
        if(!same(field,previous[field],patch[field]))throw new ConflictError('Reviewed exam identity fields and aliases are read-only until an independently reviewed source revision.');
        delete patch[field];
    }
}
