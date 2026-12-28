import {IntentLink as Link} from '@/components/ui/intent-link';
import {matchHistoricalPgProfileLink} from '@/lib/historical-pg-profile-links';

export function HistoricalPgProfileLink({college}:{college:Parameters<typeof matchHistoricalPgProfileLink>[0]}){
    const match=matchHistoricalPgProfileLink(college);
    if(!match)return null;
    return <section aria-labelledby="historical-pg-source-catalogue" className="rounded-2xl border border-navy-100 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-pill bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy-700">Official historical source</span>
            <span className="text-xs font-semibold text-ink-soft">2026–27 evidence</span>
        </div>
        <h2 id="historical-pg-source-catalogue" className="mt-2 text-base font-extrabold text-navy-900">Historical postgraduate programme catalogue</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">Explore reviewed issuer references for {match.institution}. This separate source catalogue is not an active programme listing, a verified current offering or a change to the published courses and fees below.</p>
        <Link href={match.href} className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline underline-offset-2">Explore historical PG programme sources →</Link>
    </section>;
}
