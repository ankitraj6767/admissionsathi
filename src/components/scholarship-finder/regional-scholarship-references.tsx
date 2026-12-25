import { formatAdmissionDate } from '@/lib/admission-calendar';
import { loadRegionalScholarshipReferences, REGIONAL_REFERENCE_LABELS } from '@/lib/regional-scholarship-references';

export function RegionalScholarshipReferences() {
    const {rows,reviewedOn}=loadRegionalScholarshipReferences();
    if(!rows.length)return null;
    return (
        <section aria-labelledby="regional-scholarship-heading" className="space-y-4 rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <div>
                <p className="text-xs font-bold uppercase tracking-wide text-navy-600">Additional official references</p>
                <h2 id="regional-scholarship-heading" className="mt-1 text-xl font-extrabold text-navy-900">Regional and central scholarship programmes</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Reviewed {formatAdmissionDate(reviewedOn)}. These programme references are separate from the date-filtered schemes above. Current eligibility, benefits and application availability have not been established for every programme. Use the official issuer notices to check your own application.</p>
            </div>
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                {rows.map(row=>(
                    <article key={row.slug} className="min-w-0 rounded-xl border border-line bg-slate-50/50 p-3.5">
                        <p className="text-xs font-bold text-navy-700">{row.region} · {row.provider}</p>
                        <h3 className="mt-1 break-words text-base font-bold text-navy-900">{row.name}</h3>
                        <p className="mt-2 inline-flex rounded-md bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">{REGIONAL_REFERENCE_LABELS[row.cycleStatus]}</p>
                        <p className="mt-2 text-xs font-semibold text-ink-soft">Source scope: {row.cycle}</p>
                        <p className="mt-2 break-words text-sm leading-relaxed text-ink-soft">{row.overview}</p>
                        <p className="mt-2 break-words text-xs leading-relaxed text-ink-soft">{row.notice}</p>
                        <div className="mt-2 flex flex-wrap gap-x-3">
                            {row.links.map((url,index)=><a key={url} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official source {index+1} ↗</a>)}
                            {row.portal && !row.links.includes(row.portal) && <a href={row.portal} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Issuer portal ↗</a>}
                        </div>
                    </article>
                ))}
            </div>
        </section>
    );
}
