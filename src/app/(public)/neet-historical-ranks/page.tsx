import { ArrowUpRight, BookOpen, ShieldCheck } from 'lucide-react';
import { Breadcrumbs } from '@/components/shared/page-header';
import { MccHistoricalGuide } from '@/components/predictors/mcc-historical-guide';
import { buildMetadata } from '@/lib/seo/metadata';
import { MCC_ARCHIVE_URL, MCC_GUIDE_PATH, mccGuide } from '@/lib/mcc-historical-sources';

export const metadata=buildMetadata({
    title:'Historical NEET UG Counselling Records | Official MCC Source Guide',
    description:'Find official MCC NEET UG 2025 and 2026 round allotment results and seat matrices. Learn how to distinguish historical allotment records from opening and closing ranks.',
    path:MCC_GUIDE_PATH,
});
export default function NeetHistoricalRanksPage(){
    return (
        <>
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-8 md:py-11">
                    <Breadcrumbs tone="dark" items={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'MCC historical source guide'}]} />
                    <div className="mt-5 max-w-4xl">
                        <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Official MCC source directory</p>
                        <h1 className="mt-3 text-[clamp(1.9rem,4vw,3rem)] font-extrabold leading-tight tracking-tight text-white">Understand historical NEET UG counselling records.</h1>
                        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-navy-50 sm:text-base">Find official MCC MBBS and BDS counselling resources, by year and round, with clear context on what each document actually establishes.</p>
                        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold"><span>2025 and 2026</span><span>{mccGuide.records.length} reviewed source links</span><span>No derived rank data</span></div>
                        <a href={MCC_ARCHIVE_URL} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/35 bg-white/10 px-4 text-sm font-bold text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Open official MCC archive <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>
                    </div>
                </div>
            </section>
            <div className="shell space-y-5 py-6 md:py-8">
                <section className="rounded-panel border border-line bg-navy-50 p-4 md:p-5" aria-labelledby="mcc-evidence-title">
                    <h2 id="mcc-evidence-title" className="flex items-center gap-2 text-base font-extrabold text-navy-800"><BookOpen className="h-5 w-5" aria-hidden="true" /> What the reviewed source can and cannot tell you</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink">We found MCC final allotment results and seat/vacancy matrices, but did not verify an official institute-level opening and closing rank table. Some large PDFs were only verifiable through their official index listing. An individual allotment rank is not a published closing rank. We do not calculate minimum or maximum ranks from this subset, publish candidate records or estimate admission probabilities.</p>
                </section>
                <MccHistoricalGuide records={mccGuide.records} />
                <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-panel border border-line bg-card p-4 shadow-card md:p-5" aria-labelledby="read-mcc">
                        <h2 id="read-mcc" className="text-base font-extrabold text-ink">How to read an MCC result</h2>
                        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
                            <li>Confirm the counselling year and round in the document itself, not merely the posting date. Check subsequent revisions before relying on it.</li>
                            <li>Search the exact college and course, distinguishing campuses, MBBS and BDS. Keep the allotted quota separate from other quotas.</li>
                            <li>Read allotted category separately from candidate category. Only use the rank-list kind and gender field if the issuer explicitly supplies them.</li>
                            <li>Use the official seat or vacancy matrix for that round to understand the listed inventory. A seat matrix does not show allotted ranks.</li>
                            <li>Check the applicable current issuer rules for your category and route. Historical results do not establish your eligibility, future cutoff or chance of admission.</li>
                        </ol>
                    </section>
                    <section className="rounded-panel border border-line bg-card p-4 shadow-card md:p-5" aria-labelledby="official-mcc-portals">
                        <h2 id="official-mcc-portals" className="text-base font-extrabold text-ink">Official MCC portals</h2>
                        <p className="mt-2 text-sm leading-relaxed text-ink-soft">MCC covers specified All India, central and other institutional quotas. State counselling can have separate authorities, quotas and results. Never treat all MCC allotment rows as one All India quota pool.</p>
                        <ul className="mt-3 divide-y divide-line">{mccGuide.portalLinks.map(link=>(
                            <li key={link.url} className="py-2.5">
                                <a href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">{link.label}<ArrowUpRight className="h-4 w-4" aria-hidden="true" /></a>
                                <p className="text-xs leading-relaxed text-ink-soft">{link.description}</p>
                            </li>
                        ))}</ul>
                    </section>
                </div>
            </div>
        </>
    );
}
