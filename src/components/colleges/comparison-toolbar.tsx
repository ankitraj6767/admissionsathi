'use client';

import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, ChevronUp, Loader2, Printer, Search, Share2, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComparison } from '@/hooks/use-comparison';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { normalizeComparisonSlugs } from '@/lib/college-comparison';
import { publicComparisonShareUrl } from '@/lib/public-artifact-origin';

interface SuggestHit {
    id: string;
    label: string;
    sublabel?: string;
    url: string;
    type?: string;
    promoted?: boolean;
}

function hitSlug(hit: SuggestHit): string | null {
    if (!hit || typeof hit.url !== 'string' || typeof hit.id !== 'string' || typeof hit.label !== 'string' || hit.promoted || hit.type && hit.type !== 'college') return null;
    const match = hit.url.match(/^\/colleges\/([a-z0-9][a-z0-9-]{0,139})\/?$/);
    return match?.[1] ?? null;
}

/** The rendered URL selection is authoritative. A saved tray can be resumed explicitly. */
export function ComparisonToolbar({
    initialSlugs,
    names = {},
    canRestore = true,
}: {
    initialSlugs: string[];
    names?: Record<string, string>;
    canRestore?: boolean;
}) {
    const router = useRouter();
    const { slugs: savedSlugs, ready, storageAvailable, replace, max } = useComparison(4);
    const slugs=initialSlugs;
    const selectionKey=slugs.join(',');
    // A new URL selection is a new interaction, even when navigating back to
    // an earlier slug set. Old search/share feedback must not reappear.
    const [selectionEpoch,setSelectionEpoch]=useState({key:selectionKey,version:0});
    if(selectionEpoch.key!==selectionKey)setSelectionEpoch({key:selectionKey,version:selectionEpoch.version+1});
    const scope=selectionEpoch.version+':'+selectionKey;
    const [draft,setDraft]=useState({key:scope,term:''});
    const term=draft.key===scope?draft.term:'';
    const setTerm=(value:string)=>setDraft({key:scope,term:value.slice(0,80)});
    const [response,setResponse]=useState<{key:string;query:string;hits:SuggestHit[];unavailable:boolean}|null>(null);
    const [share,setShare]=useState<{key:string;url:string}|null>(null);
    const [message,setMessage]=useState<{key:string;text:string}|null>(null);
    const shareUrl=share?.key===scope?share.url:null;
    const notice=message?.key===scope?message.text:null;
    const [pending,startTransition]=useTransition();
    const searchInputId=useId();
    const resultListId=useId();
    const shareInputId=useId();
    const requestSequence=useRef(0);
    const inputRef=useRef<HTMLInputElement>(null);
    const toolbarRef=useRef<HTMLElement>(null);
    const focusAfter=useRef<{key:string;slug?:string;action?:'earlier'|'later'|'remove'}|null>(null);
    const debounced=useDebouncedValue(term,260);
    const currentQuery=term.trim();
    const busy=pending;
    const trayDiffers=ready&&slugs.length>0&&selectionKey!==savedSlugs.join(',');
    const restore=canRestore&&ready&&!slugs.length&&savedSlugs.length>0;
    const currentSearch=currentQuery.length>=2&&response?.query===currentQuery&&response.key===scope;
    const searching=currentQuery.length>=2&&!currentSearch;
    const searchError=currentSearch&&response.unavailable;
    const availableHits=currentSearch?response.hits.filter(hit=>!slugs.includes(hitSlug(hit)??'')):[];
    useEffect(()=>{
        const query=debounced.trim();
        if(query.length<2||query!==currentQuery)return;
        const controller=new AbortController();
        fetch('/api/search/suggest?q='+encodeURIComponent(query)+'&types=college',{
            signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',
        }).then(result=>{
            if(!result.ok)throw new Error('Search unavailable');
            return result.json();
        }).then((data:{groups?:{type:string;hits:SuggestHit[]}[];unavailable?:boolean})=>{
            if(controller.signal.aborted)return;
            const raw=Array.isArray(data?.groups)?data.groups.filter(group=>group?.type==='college'&&Array.isArray(group.hits)).flatMap(group=>group.hits):[];
            const hits=raw.filter(hit=>hitSlug(hit)!==null);
            setResponse({key:scope,query,hits,unavailable:!data||data.unavailable===true||!Array.isArray(data.groups)||hits.length!==raw.length});
        }).catch(()=>{
            if(!controller.signal.aborted)setResponse({key:scope,query,hits:[],unavailable:true});
        });
        return ()=>controller.abort();
    },[debounced,currentQuery,scope]);

    useEffect(()=>{
        const intended=focusAfter.current;
        if(!intended)return;
        focusAfter.current=null;
        if(intended.key!==selectionKey){inputRef.current?.focus();return;}
        const controls=toolbarRef.current?.querySelectorAll<HTMLButtonElement>('[data-compare-slug]');
        const sameCollege=[...(controls??[])].filter(button=>button.dataset.compareSlug===intended.slug&&!button.disabled);
        const target=sameCollege.find(button=>button.dataset.compareAction===intended.action)??sameCollege[0]??inputRef.current;
        target?.focus();
    },[selectionKey]);

    function applySelection(next:string[],focusSlug?:string,focusAction?:'earlier'|'later'|'remove') {
        const valid=normalizeComparisonSlugs(next,max);
        if(valid.join(',')!==selectionKey)focusAfter.current={key:valid.join(','),slug:focusSlug,action:focusAction};
        replace(valid);
        requestSequence.current++;
        setShare(null);setMessage(null);setTerm('');
        const query=valid.length?'?colleges='+valid.map(encodeURIComponent).join(','):'';
        startTransition(()=>router.push('/compare-colleges'+query,{scroll:false}));
    }
    function move(index:number,by:number) {
        const target=index+by;
        if(target<0||target>=slugs.length)return;
        const next=[...slugs];
        [next[index],next[target]]=[next[target],next[index]];
        applySelection(next,slugs[index],by<0?'earlier':'later');
    }
    function onAdd(hit:SuggestHit) {
        const slug=hitSlug(hit);
        if(!currentSearch||inputRef.current?.value.trim()!==currentQuery||!slug||slugs.includes(slug)||slugs.length>=max)return;
        applySelection([...slugs,slug],slugs.length+1===max?slug:undefined,'remove');
    }
    async function onShare() {
        const selected=normalizeComparisonSlugs(slugs);
        if(busy||!selected.length)return;
        const url=publicComparisonShareUrl(window.location.origin,selected);
        const request=++requestSequence.current;
        if(!url){
            setShare(null);
            setMessage({key:scope,text:'An absolute share link is unavailable on this browser origin. Open the verified HTTPS Admission Sathi site to share.'});
            return;
        }
        setShare({key:scope,url});
        setMessage(null);
        try{
            await navigator.clipboard.writeText(url);
            if(request===requestSequence.current)setMessage({key:scope,text:'Share link copied. It contains only these selected college URLs.'});
        } catch{if(request===requestSequence.current)setMessage({key:scope,text:'Share link ready below. Copy it to share this shortlist.'});}
    }

    return (
        <section ref={toolbarRef} id="comparison-selection" tabIndex={-1} aria-label="Choose colleges to compare" aria-busy={busy} className="min-w-0 scroll-mt-28 rounded-panel border border-line bg-white p-4 shadow-card focus-visible:outline-2 focus-visible:outline-navy-600 sm:p-5 print:hidden">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-lg font-extrabold text-navy-800">Your comparison shortlist</h2>
                    <p className="mt-1 text-sm text-ink-soft">Select up to four colleges to review them side by side. The comparison tray belongs to this browser profile, not your account.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-navy-50 px-3 py-1 text-sm font-bold text-navy-700">{slugs.length}/{max} selected</span>{slugs.length>0?<a href="#comparison-metrics" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Jump to metrics</a>:null}</div>
            </div>
            {ready && storageAvailable === false && <p role="status" className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-700">Browser storage is unavailable or unreadable. New comparison changes stay in this session only; reload may discard them.</p>}
            {restore && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50 p-3">
                    <p className="text-sm text-navy-800">You have {savedSlugs.length} college{savedSlugs.length === 1 ? '' : 's'} in your {storageAvailable === false ? 'session comparison tray' : 'saved comparison tray'}.</p>
                    <Button type="button" variant="outlineNavy" size="md" disabled={busy} onClick={() => applySelection(savedSlugs,savedSlugs[0],'remove')}>Resume comparison</Button>
                </div>
            )}
            {trayDiffers && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-muted p-3">
                    <p className="min-w-0 flex-1 text-xs text-ink-soft">This page’s shortlist differs from the {storageAvailable === false ? 'session tray' : 'tray stored in your browser'}.</p>
                    <Button type="button" variant="outline" size="md" disabled={busy} onClick={() => {
                        requestSequence.current++;
                        const result=replace(slugs);
                        setMessage({key:scope,text:result.persisted?'Comparison saved to your browser tray.':'Comparison kept for this session only; reload may discard it.'});
                    }}>
                        {storageAvailable === false ? 'Keep selection for this session' : 'Save selection to tray'}
                    </Button>
                </div>
            )}
            {slugs.length > 0 && (
                <ol aria-label="Selected colleges" className="mt-4 grid min-w-0 gap-2 sm:grid-cols-2">
                    {slugs.map((slug,index)=>{
                        const name=names[slug]??slug.replace(/-/g,' ');
                        return <li key={slug} className="flex min-w-0 flex-wrap items-center justify-between gap-1 rounded-xl border border-line bg-muted/60 p-2 text-sm font-semibold text-ink">
                            <span className="min-w-0 flex-1 break-words"><span className="mr-1.5 text-xs text-ink-soft">{index+1}.</span>{name}</span>
                            <div className="flex shrink-0 items-center gap-0.5">
                                <button type="button" disabled={busy||index===0} onClick={()=>move(index,-1)} data-compare-slug={slug} data-compare-action="earlier" aria-label={`Move ${name} earlier`} className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy-700 disabled:opacity-40"><ChevronUp className="h-4 w-4" aria-hidden/></button>
                                <button type="button" disabled={busy||index===slugs.length-1} onClick={()=>move(index,1)} data-compare-slug={slug} data-compare-action="later" aria-label={`Move ${name} later`} className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white text-navy-700 disabled:opacity-40"><ChevronDown className="h-4 w-4" aria-hidden/></button>
                                <button type="button" disabled={busy} onClick={()=>applySelection(slugs.filter(entry=>entry!==slug),slugs[index+1]??slugs[index-1],'remove')} data-compare-slug={slug} data-compare-action="remove" aria-label={`Remove ${name} from comparison`} className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-soft hover:bg-white hover:text-red-alert"><X className="h-4 w-4" aria-hidden/></button>
                            </div>
                        </li>;
                    })}
                </ol>
            )}

            <div className="mt-4 flex min-w-0 flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                {slugs.length < max ? (
                    <div className="w-full min-w-0 lg:max-w-md">
                        <label htmlFor={searchInputId} className="mb-1.5 block text-sm font-bold text-ink">Find a college</label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-ink-soft" aria-hidden />
                            <input id={searchInputId} ref={inputRef} type="search" value={term} disabled={busy} maxLength={80}
                                onChange={(event) => setTerm(event.target.value)}
                                onKeyDown={(event) => { if (event.key === 'Escape') setTerm(''); }}
                                aria-controls={resultListId} placeholder="Type at least 2 characters"
                                className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-white pl-10 pr-3 text-sm text-ink placeholder:text-ink-soft disabled:opacity-50" />
                        </div>
                        <div id={resultListId} role="region" aria-label="College search results" aria-busy={searching}>
                            {term.trim().length >= 2 && (
                                !currentSearch || searching ? (
                                    <p role="status" className="mt-2 flex items-center gap-2 text-xs text-ink-soft"><Loader2 className="h-3 w-3 animate-spin" aria-hidden /> Searching…</p>
                                ) : availableHits.length === 0 ? (
                                    <p role="status" className="mt-2 text-xs text-ink-soft">{searchError?'College search is temporarily unavailable. Try again later.':'No additional colleges matched. Try another name or location.'}</p>
                                ) : (<>
                                    {!searchError?<p role="status" className="sr-only">{availableHits.length} additional college suggestions</p>:null}
                                    {searchError?<p role="status" className="mt-2 text-xs font-semibold text-orange-700">Some suggestions are unavailable. Showing only returned catalogue matches.</p>:null}
                                    <ul className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-card">
                                        {availableHits.map((hit) => (
                                            <li key={hit.id}>
                                                <button type="button" disabled={busy} onClick={() => onAdd(hit)}
                                                    className="min-h-11 w-full rounded-lg px-3 py-2 text-left hover:bg-muted disabled:opacity-50">
                                                    <span className="block break-words text-sm font-semibold text-ink">{hit.label}</span>
                                                    {hit.sublabel && <span className="block break-words text-xs text-ink-soft">{hit.sublabel}</span>}
                                                </button>
                                            </li>
                                        ))}
                                    </ul></>
                                )
                            )}
                        </div>
                    </div>
                ) : <p className="text-sm font-semibold text-ink-soft">Shortlist full. Remove a college to add another.</p>}
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                    {pending && <span role="status" className="flex items-center gap-1 text-xs text-ink-soft"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Updating…</span>}
                    <Button type="button" variant="outline" size="md" disabled={busy || !slugs.length} onClick={() => window.print()}>
                        <Printer className="h-4 w-4" aria-hidden /> Print
                    </Button>
                    <Button type="button" variant="soft" size="md" onClick={onShare} disabled={busy || !slugs.length}>
                        <Share2 className="h-4 w-4" aria-hidden /> Share
                    </Button>
                    {slugs.length > 0 && (
                        <Button type="button" variant="ghost" size="md" disabled={busy} onClick={() => applySelection([])}>
                            <Trash2 className="h-4 w-4" aria-hidden /> Clear
                        </Button>
                    )}
                </div>
            </div>
            {notice && <p role="status" className="mt-3 rounded-lg bg-muted px-3 py-2 text-sm text-ink">{notice}</p>}
            {shareUrl && (
                <div className="mt-2 min-w-0">
                    <label htmlFor={shareInputId} className="mb-1 block text-xs font-semibold text-ink-soft">Comparison share URL</label>
                    <p id={`${shareInputId}-help`} className="mb-1 text-xs text-ink-soft">Anyone with this direct public link can view the selected college pages on the site you are currently using. It does not include personal notes or account details, and is not an expiring saved link.</p>
                    <input id={shareInputId} aria-describedby={`${shareInputId}-help`} readOnly value={shareUrl} onFocus={(event) => event.target.select()}
                        className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-navy-700" />
                </div>
            )}
        </section>
    );
}
