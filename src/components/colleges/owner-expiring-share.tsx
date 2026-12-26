'use client';

import { useId, useRef, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { saveComparisonAction } from '@/actions/comparison.actions';
import { freshOwnerComparisonUrl, ownerShareLoginHref, reviewedComparisonSlugs } from '@/lib/owner-expiring-share';
import { publicArtifactOrigin } from '@/lib/public-artifact-origin';

export type OwnerShareAccountStatus = 'signed-in' | 'guest' | 'unavailable';
type Message = { scope: string; text: string; error?: boolean };

const expiresFormat = new Intl.DateTimeFormat('en-IN', {dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});
const manageHref = '/dashboard/comparison-shares';

export function OwnerExpiringShare({ slugs, names, accountStatus }: {
    slugs: string[];
    names: Record<string,string>;
    accountStatus: OwnerShareAccountStatus;
}) {
    const selected = reviewedComparisonSlugs(slugs);
    const selectionKey = accountStatus + ':' + (selected?.join(',') ?? '');
    const [selectionEpoch, setSelectionEpoch] = useState({ key: selectionKey, version: 0 });
    const scope = selectionEpoch.version + ':' + selectionKey;
    const heading = useId(), urlId = useId();
    const urlRef = useRef<HTMLInputElement>(null);
    const inFlight = useRef(false);
    const [review, setReview] = useState<string | null>(null);
    const [result, setResult] = useState<{ scope:string; url:string; expiresAt:string } | null>(null);
    const [closed, setClosed] = useState<string | null>(null);
    const [message, setMessage] = useState<Message | null>(null);
    const [pending, startTransition] = useTransition();
    // Also fail closed if a caller preserves the component across a changed
    // selection/account state. An old response can never reappear on back-nav.
    if (selectionEpoch.key !== selectionKey) {
        setSelectionEpoch({ key: selectionKey, version: selectionEpoch.version + 1 });
        setResult(null); setReview(null); setClosed(null); setMessage(null);
    }
    const visibleResult = result?.scope === scope && accountStatus === 'signed-in' ? result : null;
    const visibleMessage = message?.scope === scope ? message : null;
    if (!selected) return null;
    const confirming = review === scope;

    function createShare() {
        if (accountStatus !== 'signed-in' || !selected || !confirming || inFlight.current || pending || closed === scope || visibleResult) return;
        const origin = publicArtifactOrigin(window.location.origin);
        if (!origin) { setMessage({scope,text:'Open the verified HTTPS Admission Sathi site before creating an expiring link.',error:true}); return; }
        inFlight.current = true;
        // Exact public selection, no title, private notes, browser identifiers
        // or owner ID. The server rechecks the live account and publication.
        startTransition(async () => {
            setMessage(null);
            try {
                const saved = await saveComparisonAction({ slugs: selected, ownerOnly: true });
                if (!saved.ok) {
                    setMessage({scope,text:saved.code === 'UNAUTHENTICATED'
                        ? 'Your account session is unavailable. Sign in again before creating an account-owned link.'
                        : saved.error,error:true});
                    setReview(null);
                    // A failed response may follow a committed write. Never
                    // automatically create another share to recover a token.
                    setClosed(scope);
                    return;
                }
                const link = freshOwnerComparisonUrl(origin,saved.data);
                if (!link) {
                    setMessage({scope,text:'The link could not be safely displayed. Check your account share history before trying again.',error:true});
                    setReview(null); setClosed(scope);
                    return;
                }
                setResult({ scope, ...link });
                setReview(null);
            } catch {
                setMessage({scope,text:'Could not confirm whether the link was created. Check your account share history before trying again.',error:true});
                setReview(null); setClosed(scope);
            } finally { inFlight.current = false; }
        });
    }

    async function copy() {
        if (!visibleResult) return;
        try {
            await navigator.clipboard.writeText(visibleResult.url);
            setMessage({scope,text:'Expiring comparison link copied. Share it only with people you choose.'});
        } catch {
            urlRef.current?.focus();
            urlRef.current?.select();
            setMessage({scope,text:'Copy the selected URL yourself. The link has not been sent.',error:false});
        }
    }

    return <section aria-labelledby={heading} className="print:hidden space-y-3 rounded-panel border border-navy-100 bg-navy-50/40 p-4 sm:p-5">
        <div>
            <h2 id={heading} className="text-lg font-extrabold text-navy-900">Account-managed expiring comparison link</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">Unlike the direct public shortlist link, an expiring link is created only when you choose. Your account stores the selected public college identities and can revoke the link. Anyone with its URL can open those public profiles for up to 30 days; it is not a private group. Personal notes, planner details, contact data and account identity are not included in the public link.</p>
        </div>
        {accountStatus === 'guest' ? <Button asChild variant="outlineNavy" size="md"><Link href={ownerShareLoginHref(selected)}>Sign in to create an expiring link</Link></Button>
            : accountStatus === 'unavailable' ? <p className="text-sm font-semibold text-orange-700">Account status could not be confirmed. Refresh this page before creating an expiring link.</p>
            : visibleResult ? <div className="space-y-3 rounded-xl border border-line bg-white p-3">
                <p role="status" className="text-sm font-semibold text-navy-900">Expiring link created. Recorded expiry: {expiresFormat.format(new Date(visibleResult.expiresAt))} IST.</p>
                <p id={`${urlId}-hint`} className="text-xs leading-relaxed text-ink-soft">Copy this URL now if you want to keep it. Its raw value is not recoverable from account history after you hide it or leave. Revocation cannot erase copies already downloaded or other direct links.</p>
                <label htmlFor={urlId} className="block text-sm font-bold text-ink">New expiring comparison URL</label>
                <input ref={urlRef} id={urlId} readOnly value={visibleResult.url} aria-describedby={`${urlId}-hint`} onFocus={event=>event.target.select()}
                    className="min-h-11 w-full min-w-0 rounded-xl border border-line px-3 text-sm text-navy-700" />
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="navy" size="md" onClick={copy}>Copy expiring link</Button>
                    <Button type="button" variant="outline" size="md" onClick={() => { setResult(null); setClosed(scope); setMessage({scope,text:'Link hidden. Its URL cannot be recovered here; manage or revoke the recorded link from your account.'}); }}>Hide link</Button>
                </div>
            </div>
            : closed === scope ? <p className="text-sm leading-relaxed text-ink-soft">Check the account share history before creating another link. This page will not automatically create a replacement.</p>
            : confirming ? <div className="space-y-3 rounded-xl border border-line bg-white p-3">
                <h3 className="text-sm font-bold text-navy-900">Review these {selected.length} public colleges</h3>
                <ul className="list-disc space-y-1 pl-5 text-sm text-ink">{selected.map(slug=><li key={slug} className="break-words">{typeof names[slug] === 'string' && names[slug].trim() ? names[slug] : slug}</li>)}</ul>
                <p className="text-xs leading-relaxed text-ink-soft">Creating stores this specific selection on your account. The link is shown once; leaving or changing selection before it returns may lose the URL. You can still revoke the record later. Nothing is sent to anyone automatically.</p>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="md" disabled={pending} onClick={()=>{setReview(null);setMessage(null);}}>Cancel</Button>
                    <Button type="button" variant="navy" size="md" disabled={pending} loading={pending} onClick={createShare}>Create 30-day comparison link</Button>
                </div>
            </div>
            : <Button type="button" variant="outlineNavy" size="md" disabled={pending} onClick={()=>{setReview(scope);setMessage(null);}}>Review expiring link</Button>}
        {visibleMessage && <p role={visibleMessage.error?'alert':'status'} className={`text-sm font-semibold ${visibleMessage.error?'text-red-alert':'text-navy-800'}`}>{visibleMessage.text}</p>}
        {accountStatus === 'signed-in' && <Link href={manageHref} className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Manage and revoke account links →</Link>}
    </section>;
}
