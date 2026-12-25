import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';
import type { CollegeAdmissionNotice } from '@/lib/college-admission-notices';

export function CollegeAdmissionNotices({ notices }: { notices: readonly CollegeAdmissionNotice[] }) {
    if (!notices.length) return null;
    return <SectionCard title="Reviewed official admission notices" icon="FileText">
        <p className="text-sm leading-relaxed text-ink-soft">Issuer-published references for these exact programmes and admission cycles. Earlier cycles explain procedures, not current availability. Tentative dates and changes must be checked with the issuer; these are not personal eligibility decisions.</p>
        <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {notices.map(notice => <li key={notice.id} className="min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5">
                <p className="text-xs font-bold text-navy-700">Admission cycle {notice.cycle}</p>
                <h3 className="mt-2 break-words font-bold text-ink">{notice.title}</h3>
                <p className="mt-1 text-xs text-ink-soft">{notice.scope}</p>
                <p className="mt-3 text-sm leading-relaxed text-ink">{notice.summary}</p>
                {notice.milestones.length ? <dl className="mt-3 divide-y divide-line rounded-xl border border-line bg-muted/30 px-3 text-sm">
                    {notice.milestones.map((milestone, index) => <div key={index} className="py-2.5">
                        <dt className="font-semibold text-ink">{milestone.label}</dt>
                        <dd className="mt-1 text-ink-soft">{milestone.timing}</dd>
                        <dd className="mt-1 text-xs font-semibold text-navy-700">{milestone.certainty}</dd>
                    </div>)}
                </dl> : <p className="mt-3 rounded-xl bg-muted/30 p-3 text-sm text-ink-soft">No exact applicant schedule supplied in this reference.</p>}
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">{notice.limitation}</p>
                <SafeLink href={notice.sourceUrl} className="mt-3 min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 underline-offset-2 hover:underline">Open official notice</SafeLink>
                <p className="mt-2 text-xs text-ink-soft">{notice.noticeDate && <>Notice dated <time dateTime={notice.noticeDate}>{notice.noticeDate}</time>. </>}Reviewed <time dateTime={notice.reviewedOn}>{notice.reviewedOn}</time>.</p>
            </li>)}
        </ul>
    </SectionCard>;
}
