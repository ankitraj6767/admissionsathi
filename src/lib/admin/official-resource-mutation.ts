import 'server-only';
import { ConflictError } from '@/lib/action-helpers';
import { exactOfficialResourceStoredRecord,hasOfficialResourceMarker,isReservedOfficialResourceSlug,OFFICIAL_RESOURCE_LOCK_FIELDS } from '@/lib/official-resource-integrity';

type Row=Record<string,unknown>;
const empty=(value:unknown)=>value===undefined||value===null||value==='';
// Mongoose ObjectId on the snapshot and a selected string are the same relation.
function same(a:unknown,b:unknown):boolean{
    if(a===b||empty(a)&&empty(b))return true;
    if(a&&typeof a==='object'&&'toHexString'in a&&typeof a.toHexString==='function')return String(a.toHexString())===String(b);
    return false;
}
const markerInput=(field:string)=>field==='officialReference'||field.startsWith('officialReference.');
/** Any marker input from generic editor/actions is prohibited, even if
 * schema parsing would strip it. The reviewed preview is a separate lane. */
export function rejectOfficialResourceMarkerInput(model:string,values:Row):void{
    if(model!=='Resource')return;
    if(Object.keys(values).some(markerInput))throw new ConflictError('Official issuer references can only originate from the reviewed source catalogue, not the generic resource editor.');
    if(['isFree','requiresLogin'].some(field=>Object.hasOwn(values,field)&&values[field]===null))throw new ConflictError('Generic resource access choices must be explicit; null access flags are reserved for the reviewed issuer-reference lane.');
}
export function preserveOmittedOfficialResourceFields(model:string,input:Row,parsed:Row):Row{
    if(model!=='Resource')return parsed;
    const result={...parsed};
    for(const field of OFFICIAL_RESOURCE_LOCK_FIELDS)if(!Object.hasOwn(input,field))delete result[field];
    return result;
}
/** Existing source references are metadata-only. The editor can review and
 * change publication status, but not mint a local entitlement, asset or false
 * historical association. A malformed marker can be withdrawn, not published
 * or restored. Ordinary resources retain their existing access semantics. */
export function validateOfficialResourceMutation(previous:Row|null,patch:Row,operation:'create'|'update'|'restore'|'bulk'):void{
    rejectOfficialResourceMarkerInput('Resource',patch);
    if(!hasOfficialResourceMarker(previous)){
        for(const field of ['isFree','requiresLogin'])if(Object.hasOwn(patch,field)&&patch[field]===null)throw new ConflictError('Unknown source access flags are reserved for exact reviewed official references.');
        if(Object.hasOwn(patch,'slug')&&patch.slug!==previous?.slug&&isReservedOfficialResourceSlug(patch.slug))throw new ConflictError('This slug is reserved for the reviewed official source catalogue. Existing colliding records are retained for review.');
        return;
    }
    for(const field of OFFICIAL_RESOURCE_LOCK_FIELDS){
        if(!Object.hasOwn(patch,field))continue;
        if(!same(previous?.[field],patch[field]))throw new ConflictError('Reviewed official source metadata, links, related exam, access flags and local assets are read-only in this editor.');
        delete patch[field];
    }
    if(operation==='bulk'&&(patch.status==='published'||patch.status==='scheduled'))throw new ConflictError('Review and publish official source references individually.');
    const status=patch.status??previous?.status;
    if((operation==='restore'||status==='published'||status==='scheduled')&&!exactOfficialResourceStoredRecord(previous!))throw new ConflictError('This official source reference does not match the exact reviewed metadata-only record. Archive or reconcile it in catalogue review before publishing or restoring.');
}
