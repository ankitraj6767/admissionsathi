import type {Metadata} from 'next';
import {ArrowRight,ExternalLink} from 'lucide-react';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {BHU_CUET_ARCHIVE_PATH,BHU_CUET_PORTAL,BHU_CUET_ARCHIVE_GROUPS,BHU_CUET_ARCHIVE_TOTAL,BHU_CUET_ARCHIVE_SCOPE_COUNT} from '@/config/bhu-cuet-source-archive';

export const metadata:Metadata=buildMetadata({
    title:'BHU CUET UG 2026 official historical score source archive',
    description:'Choose one of eleven exact 2026 Banaras Hindu University allocation source scopes: regular, MOP-UP, spot and arts-specific rounds. Historical aggregate minimum scores only.',
    path:BHU_CUET_ARCHIVE_PATH,
});
const count=(value:number)=>value.toLocaleString('en-IN');
export default function BhuCuetSourceArchivePage(){
    return <>
        <PageHeader variant="directory" eyebrow="Official university allocation evidence · 2026"
            title="BHU CUET UG historical score archive"
            description="Choose one of 11 official 2026 Banaras Hindu University allocation rounds."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Rank and score evidence',href:'/rank-evidence'},{label:'BHU source archive'}]}/>
        <div className="shell min-w-0 space-y-5 py-6">
            <section aria-labelledby="bhu-archive-scope" className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3 sm:p-6">
                <h2 id="bhu-archive-scope" className="text-lg font-extrabold text-ink">Complete reviewed portal scope</h2>
                <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="min-w-0 rounded-xl border border-navy-100 bg-white p-3"><p className="text-2xl font-extrabold tabular-nums text-navy-900">{count(BHU_CUET_ARCHIVE_TOTAL)}</p><p className="text-xs font-semibold text-ink-soft">Portal-confirmed aggregate rows</p></div>
                    <div className="min-w-0 rounded-xl border border-navy-100 bg-white p-3"><p className="text-2xl font-extrabold tabular-nums text-navy-900">{BHU_CUET_ARCHIVE_SCOPE_COUNT}</p><p className="text-xs font-semibold text-ink-soft">Separate exact issuer round labels</p></div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">All eleven scopes are represented. Counts are aggregate rows, not unique applicants, seats, canonical database imports or current admission availability.</p>
            </section>

            <section aria-labelledby="bhu-archive-choose">
                <h2 id="bhu-archive-choose" className="text-xl font-extrabold text-ink">Choose one exact source</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Use the literal round label. Each source retains its category labels and scoring basis; no cross-round equivalence is inferred.</p>
                <div className="mt-4 grid min-w-0 items-start gap-4 md:grid-cols-2">
                    {BHU_CUET_ARCHIVE_GROUPS.map(group=><section key={group.id} aria-labelledby={'bhu-archive-'+group.id} className="min-w-0 rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-5">
                        <h3 id={'bhu-archive-'+group.id} className="text-base font-extrabold text-ink">{group.title}</h3>
                        <ul className="mt-3 space-y-2">
                            {group.sources.map(source=><li key={source.label}>
                                <Link href={source.href} className="flex min-h-16 min-w-0 items-center justify-between gap-3 rounded-xl border border-line bg-white p-3 text-navy-700 transition-colors hover:border-navy-300 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600">
                                    <span className="min-w-0">
                                        <span className="block break-words whitespace-pre-wrap text-sm font-extrabold">{source.label}</span>
                                        {source.label.endsWith(' ')&&<span className="block text-xs text-ink-soft">Issuer label includes a trailing space</span>}
                                        <span className="mt-1 block text-xs font-medium tabular-nums text-ink-soft">{count(source.rows)} portal rows</span>
                                    </span>
                                    <ArrowRight className="h-5 w-5 shrink-0" aria-hidden/>
                                </Link>
                            </li>)}
                        </ul>
                    </section>)}
                </div>
            </section>
            <aside className="rounded-xl border border-line bg-muted/40 p-4 text-sm leading-relaxed text-ink-soft">
                <p className="font-bold text-ink">Historical evidence only</p>
                <p className="mt-1">The source values are the university’s literal published minimum scores, not national CUET rank or percentile. They do not establish personal eligibility, a future cutoff, a probability of admission or an offer. No personal score input is requested. Each source includes its original CSV reference and any withheld CSV-only records.</p>
                <div className="flex flex-wrap gap-x-5">
                <a href={BHU_CUET_PORTAL} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-navy-700 underline focus-visible:outline-2 focus-visible:outline-navy-600">Official BHU cutoff portal <ExternalLink className="h-4 w-4 shrink-0" aria-hidden/><span className="sr-only">(opens in a new tab)</span></a>
                <Link href="/rank-evidence" className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline focus-visible:outline-2 focus-visible:outline-navy-600">Back to all rank and score evidence →</Link>
                </div>
            </aside>
        </div>
    </>;
}
