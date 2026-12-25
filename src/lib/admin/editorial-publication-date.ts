import { ConflictError } from '@/lib/action-helpers';
type Values=Record<string,unknown>;
export function editorialPublicationDateField(model:string):'publishedAt'|'publishDate'|undefined {
    return model==='NewsPost'?'publishDate':model==='Article'||model==='StaticPage'?'publishedAt':undefined;
}
export function editorialPublicationDateFields(model:string):string[] {
    const field=editorialPublicationDateField(model);
    return field?model==='Article'?[field,'scheduledFor']:[field]:[];
}
export function preserveOmittedEditorialDates(model:string,provided:Values,parsed:Values):Values {
    const fields=editorialPublicationDateFields(model);
    if(!fields.length)return parsed;
    const result={...parsed};
    for(const field of fields) if(!Object.hasOwn(provided,field))delete result[field];
    return result;
}
function absent(value:unknown){return value===undefined||value===null||value==='';}
function instant(value:unknown):number|undefined {
    if(absent(value)) return undefined;
    const parsed=value instanceof Date?value:typeof value==='string'?new Date(value):undefined;
    return parsed&&Number.isFinite(parsed.getTime())?parsed.getTime():undefined;
}
function sameDate(before:unknown,after:unknown):boolean {
    if(absent(before)&&absent(after))return true;
    const a=instant(before), b=instant(after);
    return a!==undefined&&b!==undefined?a===b:before===after;
}
export function editorialPublicationFinding(model:string, value:unknown, now=new Date()):string|undefined {
    const field=editorialPublicationDateField(model);
    if(!field || absent(value))return field==='publishDate'?'Record the actual publication date before publishing this news item.':undefined;
    const time=instant(value);
    if(time===undefined)return 'Enter a valid publication timestamp.';
    if(time>now.getTime())return 'Future-dated content must remain scheduled or draft until its publication date. Publishing now would expose it early.';
}
/** Guard substantive public-date changes, not unrelated edits to undated or
 * future-dated legacy rows that will be filtered at public reads. Drafting/
 * disabling is always possible. New optional publication dates are stamped
 * only on an actual individual first publication with no recorded date. */
export function prepareEditorialPublicationDate(
    model:string, previous:Values|null, patch:Values,
    operation:'create'|'update'|'bulk'|'restore', now=new Date(),
):void {
    const field=editorialPublicationDateField(model);
    if(!field)return;
    const status=patch.status??previous?.status??'draft';
    if(status!=='published')return;
    const prior=previous?.[field];
    const value=Object.hasOwn(patch,field)?patch[field]:prior;
    const entering=!previous||previous.status!=='published';
    const changed=editorialPublicationDateFields(model).some(key=>Object.hasOwn(patch,key)&&!sameDate(previous?.[key],patch[key]));
    if(!entering&&!changed&&operation!=='restore')return;
    if(model==='Article') {
        const schedule=Object.hasOwn(patch,'scheduledFor')?patch.scheduledFor:previous?.scheduledFor;
        const scheduledTime=instant(schedule);
        if(!Object.hasOwn(patch,'scheduledFor')&&!absent(schedule)&&!(schedule instanceof Date)) throw new ConflictError('Correct the malformed stored scheduled-for timestamp before publishing.');
        if(!absent(schedule)&&(scheduledTime===undefined||scheduledTime>now.getTime())) {
            throw new ConflictError('The article has a future or invalid scheduled-for date. Keep it scheduled or explicitly adjust its schedule before publishing.');
        }
    }
    if(!Object.hasOwn(patch,field)&&!absent(value)&&!(value instanceof Date)) throw new ConflictError('Correct the malformed stored publication timestamp before publishing.');
    const finding=editorialPublicationFinding(model,value,now);
    if(finding)throw new ConflictError(finding);
    if(absent(value)){
        if(!absent(prior))throw new ConflictError('Keep the recorded publication date or move the record to draft before clearing it.');
        if(entering){
            if(operation==='bulk')throw new ConflictError('Publish undated records individually to record their actual publication time.');
            if(operation!=='restore')patch[field]=now;
        }
    }
}
