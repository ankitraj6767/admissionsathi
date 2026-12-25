import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { InstitutionAdmissionNoticeDirectory } from '@/components/admissions/institution-admission-notice-directory';
import { institutionAdmissionNotices, institutionAdmissionNoticesReviewedOn } from '@/lib/institution-admission-notices';
import { RankNeutralAdmissionNoticeDirectory } from '@/components/admissions/rank-neutral-admission-notice-directory';
import { rankNeutralAdmissionNotices, rankNeutralAdmissionNoticesReviewedOn } from '@/lib/rank-neutral-admission-notices';
import { nongovernmentAdmissionNotices, nongovernmentAdmissionNoticesReviewedOn } from '@/lib/nongovernment-admission-notices';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata=buildMetadata({
    title:'Official institution admission notices | 2026–27 & 2027 cycles',
    description:'Review issuer-published institution admissions policies, counselling notices, document requirements and tentative schedules for selected 2026–27 and 2027-cycle programmes.',
    path:'/institution-admission-notices',
});
const breadcrumbs=[{label:'Home',href:'/'},{label:'Official institution notices',href:'/institution-admission-notices'}];
export default function InstitutionAdmissionNoticesPage() {
    return <>
        <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)}/>
        <PageHeader eyebrow="Admission evidence" title="Official institution admission notices"
            description="Search reviewed 2026–27 and 2027-cycle programme notices, selection procedures and counselling instructions. Keep provisional, tentative and unannounced timelines distinct."
            breadcrumbs={breadcrumbs}
            actions={<Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy-700">Exam & scholarship calendar</Link>}/>
        <div className="shell space-y-5 py-7">
            <aside aria-labelledby="notice-limit" className="rounded-2xl border border-line bg-white p-5 shadow-card">
                <h2 id="notice-limit" className="font-extrabold text-ink">Notice review, not a live status feed</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">This independent directory describes only the selected exact programmes and issuer notices. A date is not an assertion that applications are currently open, that you are eligible or that a seat is secured. Check the latest official notice and your individual login before acting or paying. The admission cycle may include dates in the preceding calendar year.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Dates are displayed at the precision the issuer supplied. Where it did not state a time zone, the stated clock time is shown without assuming a conversion. Later corrections and changed schedules take precedence.</p>
                <Link href="/admission-planner" className="mt-3 inline-block text-sm font-semibold text-navy-700 underline">Organise your own deadlines in the admission planner</Link>
            </aside>
            <InstitutionAdmissionNoticeDirectory rows={institutionAdmissionNotices} reviewedOn={institutionAdmissionNoticesReviewedOn}/>
            <RankNeutralAdmissionNoticeDirectory rows={rankNeutralAdmissionNotices} reviewedOn={rankNeutralAdmissionNoticesReviewedOn}/>
            {nongovernmentAdmissionNotices.length>0&&<RankNeutralAdmissionNoticeDirectory rows={nongovernmentAdmissionNotices} reviewedOn={nongovernmentAdmissionNoticesReviewedOn} variant="nongovernment"/>}
        </div>
    </>;
}
