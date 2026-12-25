import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { institutionScholarshipSourcesReviewedOn, type InstitutionScholarshipSource } from '@/lib/institution-scholarship-sources';

export function InstitutionScholarshipSources({rows}:{rows:readonly InstitutionScholarshipSource[]}) {
    if(!rows.length||!institutionScholarshipSourcesReviewedOn) return null;
    return (
        <SectionCard title="Official institution financial aid references" icon="Award">
            <div className="space-y-3">
                <p className="text-sm leading-relaxed text-ink-soft">
                    These are direct institution-issued information and support links, separate from our scholarship catalogue.
                    They do not establish your eligibility, an open application period, an award amount or a guarantee of financial assistance.
                    Confirm applicable programme, batch, conditions and deadlines directly with the institution or scheme issuer.
                    Reviewed <time dateTime={institutionScholarshipSourcesReviewedOn}>{institutionScholarshipSourcesReviewedOn}</time>.
                </p>
                <ul className="grid gap-3">
                    {rows.map(row=>(
                        <li key={row.sourceId} className="rounded-xl border border-line bg-white p-4">
                            <p className="text-xs font-bold text-navy-700">Institution-issued reference</p>
                            <h3 className="mt-1 text-sm font-extrabold text-ink">{row.sourceKind}</h3>
                            <p className="mt-2 text-xs font-semibold text-ink-soft">Source scope: {row.cycleLabel||'Application academic year not stated'}</p>
                            <p className="mt-1 text-xs leading-relaxed text-ink-soft">{row.reviewNote}</p>
                            <SafeLink href={row.sourceUrl} className="mt-3 min-h-11 text-sm font-semibold text-navy-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                                Open official information for {row.institutionName}
                            </SafeLink>
                        </li>
                    ))}
                </ul>
            </div>
        </SectionCard>
    );
}
