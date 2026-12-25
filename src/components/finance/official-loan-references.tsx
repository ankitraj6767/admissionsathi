import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';
import lenderReferences from '../../../data/verified/loan-providers-1.json';

/** Independent, reviewed source references, never catalogue records or products. */
export function OfficialLoanReferences() {
    return (
        <SectionCard title="Official lender information references" icon="Landmark">
            <div className="space-y-3">
                <p className="text-sm leading-relaxed text-ink-soft">
                    These public-sector bank information links are independent source references, not stored lender profiles or comparison offers.
                    The review checked lender identity and education-loan information only. Current rates, amounts, fees, collateral, eligibility and approval are not verified.
                    Confirm the applicable written terms directly with each lender.
                </p>
                <p className="text-xs text-ink-soft">
                    Identity source: <SafeLink href={lenderReferences.classificationSource} className="font-semibold text-navy-700 underline underline-offset-2">Department of Financial Services public-sector bank list</SafeLink>.
                    Reviewed <time dateTime={lenderReferences.retrievedOn}>{lenderReferences.retrievedOn}</time>.
                </p>
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {lenderReferences.providers.map(reference => (
                        <li key={reference.slug}>
                            <article className="flex h-full flex-col rounded-panel border border-line bg-white p-4">
                                <p className="text-xs font-semibold text-ink-soft">Public-sector bank · Identity reference only</p>
                                <h3 className="mt-1 text-base font-extrabold text-ink">{reference.name}</h3>
                                <p className="mt-2 text-xs leading-relaxed text-ink-soft">{reference.sourceNote}</p>
                                {reference.sourceAccess === 'issuer-indexed' ? (
                                    <p className="mt-2 text-xs font-semibold text-ink-soft">Issuer-indexed link; direct automated page retrieval was unavailable at review.</p>
                                ) : null}
                                <div className="mt-auto pt-3">
                                    <SafeLink href={reference.sourceUrl} className="text-sm font-semibold text-navy-700 underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                                        Open {reference.name} official information
                                    </SafeLink>
                                </div>
                            </article>
                        </li>
                    ))}
                </ul>
            </div>
        </SectionCard>
    );
}
