import 'server-only';
import { ConflictError } from '@/lib/action-helpers';
import { validPublicEvidenceUrl } from '@/lib/public-evidence-url';
import { EXAM_BASE_DATE_FIELDS, emptyExamDate, examScheduleDay, examScheduleToday, hasBaseExamDates, examBaseDateError, baseExamSourceFingerprint, baseExamSourceIdentity } from '@/lib/exam-base-schedule';
type Values=Record<string,unknown>;
const IDENTITY=['examYear','slug','shortName','conductingBody','officialWebsite'] as const;
const EVIDENCE=['scheduleSourceUrl','scheduleSourceRetrievedAt','scheduleSourceNote'] as const;
export const EXAM_SCHEDULE_FIELDS=[...IDENTITY,...EXAM_BASE_DATE_FIELDS,...EVIDENCE] as const;
export function examScheduleGuardFields(model:string):readonly string[]{return model==='Exam'?[...EXAM_SCHEDULE_FIELDS,'scheduleSourceFingerprint']:[];}
export function preserveOmittedExamScheduleFields(model:string,provided:Values,parsed:Values):Values {
    if(model!=='Exam')return parsed;
    const result={...parsed};
    for(const key of EXAM_SCHEDULE_FIELDS)if(!Object.hasOwn(provided,key))delete result[key];
    return result;
}
function normalized(field:string,value:unknown):unknown {
    if(emptyExamDate(value))return null;
    if((EXAM_BASE_DATE_FIELDS as readonly string[]).includes(field)||field==='scheduleSourceRetrievedAt')return examScheduleDay(value)??String(value);
    if(field==='officialWebsite'&&typeof value==='string'){try{return new URL(value.trim()).href;}catch{return value.trim();}}
    return typeof value==='string'?value.trim():value;
}
export function sameExamScheduleField(field:string,before:unknown,after:unknown):boolean{return normalized(field,before)===normalized(field,after);}
function changed(previous:Values|null,patch:Values,field:string):boolean {
    return Object.hasOwn(patch,field)&&!sameExamScheduleField(field,previous?.[field],patch[field]);
}
export function prepareExamBaseScheduleMutation(
    model:string,previous:Values|null,patch:Values,operation:'create'|'update'|'bulk'|'restore',now=new Date(),
):void {
    if(model!=='Exam')return;
    // Old date-only forms may round an existing timestamp; semantically
    // unchanged date/day fields must not be rewritten.
    for(const key of [...IDENTITY,...EXAM_BASE_DATE_FIELDS,...EVIDENCE])if(previous&&Object.hasOwn(patch,key)&&!changed(previous,patch,key))delete patch[key];
    const next={...previous,...patch};
    const dateChanged=EXAM_BASE_DATE_FIELDS.some(field=>changed(previous,patch,field));
    const identityChanged=IDENTITY.some(field=>changed(previous,patch,field));
    const evidenceChanged=EVIDENCE.some(field=>changed(previous,patch,field));
    if(changed(previous,patch,'scheduleSourceUrl')&&!emptyExamDate(next.scheduleSourceUrl)&&!validPublicEvidenceUrl(next.scheduleSourceUrl))throw new ConflictError('Use a public HTTPS schedule notice URL without access credentials.');
    if(changed(previous,patch,'scheduleSourceRetrievedAt')&&!emptyExamDate(next.scheduleSourceRetrievedAt)){
        const date=examScheduleDay(next.scheduleSourceRetrievedAt);
        if(!date||date<'2000-01-01'||date>examScheduleToday(now))throw new ConflictError('Enter the actual source checked date, no later than today.');
    }
    if(typeof patch.scheduleSourceNote==='string'&&patch.scheduleSourceNote.length>600)throw new ConflictError('Schedule source note must be at most 600 characters.');
    if(!hasBaseExamDates(next)){
        if(previous?.scheduleSourceFingerprint)patch.scheduleSourceFingerprint=undefined;
        return;
    }
    if(next.status!=='published'){
        if(previous?.scheduleSourceFingerprint&&(dateChanged||identityChanged||evidenceChanged))patch.scheduleSourceFingerprint=undefined;
        return;
    }
    const entering=!previous||previous.status!=='published';
    if(!entering&&!dateChanged&&!identityChanged&&!evidenceChanged&&operation!=='restore')return;
    const addsOrChangesClaim=identityChanged||EXAM_BASE_DATE_FIELDS.some(field=>changed(previous,patch,field)&&!emptyExamDate(next[field]));
    // Explicit withdrawal of recorded dates never needs a fabricated source.
    if(previous?.status==='published'&&dateChanged&&!addsOrChangesClaim&&!evidenceChanged&&operation!=='restore'){
        const fingerprint=baseExamSourceFingerprint(next,now);
        patch.scheduleSourceFingerprint=typeof previous.scheduleSourceFingerprint==='string'&&previous.scheduleSourceFingerprint===baseExamSourceFingerprint(previous,now)?fingerprint:undefined;
        return;
    }
    const error=examBaseDateError(next);if(error)throw new ConflictError(error);
    const source=baseExamSourceIdentity(next,now);
    if(!source)throw new ConflictError('Add the exact official issuer schedule URL and actual source checked date before publishing recorded examination dates.');
    if(typeof next.scheduleSourceNote!=='string'||next.scheduleSourceNote.trim().length<12||next.scheduleSourceNote.trim().length>600)throw new ConflictError('Describe the exact issuer notice, cycle and recorded dates in a 12–600 character source note.');
    if(previous?.status==='published'&&addsOrChangesClaim&&!evidenceChanged)throw new ConflictError('Recheck the issuer notice and update the source evidence when changing a published schedule.');
    const fingerprint=baseExamSourceFingerprint(next,now);
    if(!fingerprint)throw new ConflictError('Schedule evidence is incomplete.');
    if(operation==='bulk'&&next.scheduleSourceFingerprint!==fingerprint)throw new ConflictError('Publish this dated examination record individually to save its reviewed source binding.');
    patch.scheduleSourceFingerprint=fingerprint;
}
