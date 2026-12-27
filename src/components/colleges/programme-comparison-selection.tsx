'use client';
import {useState,type MouseEvent} from 'react';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {addProgrammeComparisonId,parseProgrammeComparisonIds,programmeComparisonHref,PROGRAMME_COMPARE_STORAGE} from '@/lib/programme-comparison';

const buttonClass='inline-flex min-h-11 max-w-full items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
const linkClass='inline-flex min-h-11 max-w-full items-center text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
type TrayRead={ok:true;ids:string[]}|{ok:false};
function readIds():TrayRead{
    try {
        const ids=parseProgrammeComparisonIds(window.sessionStorage.getItem(PROGRAMME_COMPARE_STORAGE));
        return ids===null?{ok:false}:{ok:true,ids};
    }catch{return {ok:false};}
}
function store(ids:readonly string[]):boolean{
    const parsed=parseProgrammeComparisonIds(ids.join(','));
    if(parsed===null)return false;
    try{
        const value=parsed.join(',');
        window.sessionStorage.setItem(PROGRAMME_COMPARE_STORAGE,value);
        // Detect blocked, no-op or otherwise untrustworthy writes before
        // leaving an authoritative selection URL.
        return window.sessionStorage.getItem(PROGRAMME_COMPARE_STORAGE)===value;
    }catch{return false;}
}
function sameTabPrimaryClick(event:MouseEvent<HTMLAnchorElement>){
    return !event.defaultPrevented&&event.button===0&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey;
}
type SelectionFeedback={kind:'full'|'read-failed'|'write-failed';ids:string[]}|{kind:'invalid'};
type ProgrammeLabel={programmeName:string;institutionName:string};
function label({programmeName,institutionName}:ProgrammeLabel){
    return programmeName+' at '+institutionName;
}
export function CompareProgrammeButton({id,programmeName,institutionName}:{id:string}&ProgrammeLabel){
    const [feedback,setFeedback]=useState<SelectionFeedback|null>(null);
    return <div className="min-w-0 space-y-1">
        <button type="button" aria-label={'Compare programme: '+label({programmeName,institutionName})} className={buttonClass} onClick={()=>{
            const single=addProgrammeComparisonId([],id);
            if(!single){setFeedback({kind:'invalid'});return;}
            const current=readIds();
            if(!current.ok){setFeedback({kind:'read-failed',ids:single});return;}
            const next=addProgrammeComparisonId(current.ids,id);
            if(!next){setFeedback({kind:'full',ids:current.ids});return;}
            if(!store(next)){setFeedback({kind:'write-failed',ids:next});return;}
            setFeedback(null);
            // Preserve the existing full-document comparison navigation.
            window.location.assign(programmeComparisonHref(next));
        }}>Compare programme</button>
        {feedback?.kind==='full'?<p role="status" className="text-xs text-ink-soft">Four programmes selected. <a href={programmeComparisonHref(feedback.ids)} referrerPolicy="no-referrer" className={linkClass}>Open comparison</a> to remove one.</p>:null}
        {feedback?.kind==='read-failed'?<div role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-2 text-xs text-ink">
            Your browser comparison tray could not be read. Previous selections may not carry. <a href={programmeComparisonHref(feedback.ids)} referrerPolicy="no-referrer" className={linkClass}>Compare this programme alone</a>.
        </div>:null}
        {feedback?.kind==='write-failed'?<div role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-2 text-xs text-ink">
            The selection could not be saved to this tab. An older browser tray may remain. <a href={programmeComparisonHref(feedback.ids)} referrerPolicy="no-referrer" className={linkClass}>Open this exact comparison without saving</a>.
        </div>:null}
        {feedback?.kind==='invalid'?<p role="alert" className="text-xs text-red-alert">This programme selection is unavailable.</p>:null}
    </div>;
}
export function AddProgrammeFromComparison({ids}:{ids:string[]}){
    const [failedKey,setFailedKey]=useState<string|null>(null);
    const selectionKey=programmeComparisonHref(ids);
    const failed=failedKey===selectionKey;
    return <div className="min-w-0 space-y-1">
        <Link href="/colleges" onClick={event=>{
            if(!sameTabPrimaryClick(event))return;
            if(!store(ids)){event.preventDefault();setFailedKey(selectionKey);}else setFailedKey(null);
        }} className="inline-flex min-h-11 max-w-full items-center rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Browse colleges for another programme</Link>
        <p className="text-xs text-ink-soft">Use this tab to carry the selection. The comparison page URL remains authoritative.</p>
        {failed?<div role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-ink">
            Your browser did not retain the comparison selection. This comparison is still open here; any older browser tray may remain. <Link href="/colleges" className={linkClass}>Browse without carrying the selection</Link>.
        </div>:null}
    </div>;
}
export function RemoveComparedProgramme({ids,id,programmeName,institutionName}:{ids:string[];id:string}&ProgrammeLabel){
    const [failedKey,setFailedKey]=useState<string|null>(null);
    const next=ids.filter(value=>value!==id);
    const href=programmeComparisonHref(next);
    const failed=failedKey===href;
    return <div className="min-w-0 space-y-1">
        <Link href={href} aria-label={'Remove this programme: '+label({programmeName,institutionName})} onClick={event=>{
            if(!sameTabPrimaryClick(event))return;
            if(!store(next)){event.preventDefault();setFailedKey(href);}else setFailedKey(null);
        }} className={linkClass}>Remove this programme</Link>
        {failed?<div role="alert" className="rounded-xl border border-orange-200 bg-orange-50 p-2 text-xs text-ink">
            This tab’s comparison tray could not be updated. <Link href={href} className={linkClass} aria-label={'Remove from comparison without saving: '+label({programmeName,institutionName})}>Remove from comparison without saving</Link>. The exact comparison URL will reflect the removal; an older browser tray may remain.
        </div>:null}
    </div>;
}
