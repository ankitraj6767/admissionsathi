import { IntentLink as Link } from '@/components/ui/intent-link';

export function NamedCounsellorUnavailable({name,reason,generalHref='/book-counselling',retryHref}:{
    name?:string;reason:'not-accepting'|'request-options-unknown'|'no-times'|'missing'|'unavailable';generalHref?:string;retryHref?:string;
}) {
    const message=reason==='not-accepting'?'This profile is not currently accepting named requests.':reason==='request-options-unknown'?'A supported request mode or session duration could not be confirmed.':reason==='no-times'?'No future preference times could be confirmed from the listed schedule. Times may change; a missing choice is not proof of full capacity.':reason==='unavailable'?'The selected profile could not be loaded right now.':'The preferred profile is missing, invalid or no longer published.';
    return <section className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
        <h2 className="text-lg font-extrabold text-navy-900">{name?`Request with ${name}`:'Preferred counsellor request'} is unavailable</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{message} We will not silently change your preferred counsellor or collect contact details for an unavailable named request.</p>
        <div className="mt-4 flex flex-wrap gap-2">
            <Link href={generalHref} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-3 py-2 text-sm font-bold text-white">Start a general request</Link>
            <Link href="/counsellors" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700">Browse other profiles</Link>
            {retryHref&&<a href={retryHref} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-sm font-bold text-navy-700">Refresh preferences</a>}
        </div>
    </section>;
}
