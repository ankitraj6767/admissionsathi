import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { isReviewedProgrammeFeeEvidence, resolveProgrammeFeeSchedules, validStoredProgrammeFeeIntegrity, type FeeInstitution, type FeeRelation } from '@/lib/programme-fee-fallback';
import {
    FEE_BASIS_LABELS,
    feeEvidenceNotice,
    formatFeeEvidenceAmount,
    type ProgrammeFeeFact,
    type StoredProgrammeFeeSchedule,
} from '@/lib/programme-fee-evidence';
import { formatDate } from '@/lib/utils';

/** Public stored-evidence helper shares the exact institution, source and
 * integrity gate. An absent field never falls back inside this helper. */
export function publicProgrammeFeeSchedules(college:FeeInstitution,relation:FeeRelation):StoredProgrammeFeeSchedule[]{
    return relation.feeEvidence===undefined?[]:resolveProgrammeFeeSchedules(college,relation).schedules;
}

export function programmeFeeAnchor(id: string): string {
    return `programme-fees-${encodeURIComponent(id)}`;
}

export function ProgrammeFeeScheduleLink({ collegeSlug, id, count }: { collegeSlug: string; id: string; count: number }) {
    return count > 0 ? (
        <Link href={`/colleges/${collegeSlug}/fees#${programmeFeeAnchor(id)}`} className="inline-flex min-h-9 items-center text-xs font-bold text-navy-700 underline underline-offset-2">
            {count} source-linked fee {count === 1 ? 'schedule' : 'schedules'} →
        </Link>
    ) : <span className="text-xs text-ink-soft">No source-linked fee schedule</span>;
}

function FactCard({ fact }: { fact: ProgrammeFeeFact }) {
    return (
        <article className="min-w-0 rounded-xl border border-line bg-white p-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h5 className="min-w-0 break-words text-sm font-bold text-navy-900">{fact.feeType}</h5>
                <p className="break-words text-base font-extrabold text-navy-900 tabular-nums">{formatFeeEvidenceAmount(fact)}</p>
            </div>
            <p className="mt-1 text-xs font-semibold text-navy-700">{FEE_BASIS_LABELS[fact.basis]} · {fact.currency}</p>
            <p className="mt-2 break-words text-xs leading-relaxed text-ink-soft"><span className="font-bold text-ink">Applies to:</span> {fact.applicableCategory}</p>
            <dl className="mt-2 space-y-1 text-xs leading-relaxed text-ink-soft">
                {fact.provisional ? <div className="rounded-lg bg-orange-50 p-2 font-bold text-orange-700"><dt>Provisional amount</dt><dd>Subject to approval or revision.</dd></div> : null}
                {fact.appliesToYears?.length ? <div><dt className="inline font-semibold text-ink">Academic years: </dt><dd className="inline">{fact.appliesToYears.join(', ')}</dd></div> : null}
                {fact.appliesToCourseYears?.length ? <div><dt className="inline font-semibold text-ink">Programme years: </dt><dd className="inline">{fact.appliesToCourseYears.join(', ')}</dd></div> : null}
                {fact.installments != null ? <div><dt className="inline font-semibold text-ink">Instalments stated: </dt><dd className="inline">{fact.installments}</dd></div> : null}
                {fact.waiver ? <div><dt className="inline font-semibold text-ink">Waiver: </dt><dd className="inline">{fact.waiver}. Other fees may still apply.</dd></div> : null}
                {fact.refundable != null ? <div><dt className="inline font-semibold text-ink">Refundability: </dt><dd className="inline">{fact.refundable ? 'Refundable, subject to institution terms' : 'Non-refundable as published'}</dd></div> : null}
                {fact.includes ? <div><dt className="inline font-semibold text-ink">Includes: </dt><dd className="inline">{fact.includes}</dd></div> : null}
                {fact.excludes ? <div><dt className="inline font-semibold text-ink">Excludes: </dt><dd className="inline">{fact.excludes}</dd></div> : null}
                {fact.note ? <div><dt className="inline font-semibold text-ink">Source note: </dt><dd className="inline">{fact.note}</dd></div> : null}
            </dl>
        </article>
    );
}

function ScheduleCard({ schedule }: { schedule: StoredProgrammeFeeSchedule }) {
    const notices = feeEvidenceNotice(schedule);
    const reviewed = isReviewedProgrammeFeeEvidence(schedule);
    const hasProvisional = schedule.fees.some((fact) => fact.provisional);
    const ordinary = schedule.fees.filter((fact) => !fact.provisional);
    const provisional = schedule.fees.filter((fact) => fact.provisional);
    return (
        <section className="min-w-0 rounded-2xl border border-line bg-muted/40 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-base font-extrabold text-navy-900">Academic cycle {schedule.academicCycle}</h4>
                <div className="flex flex-wrap gap-1.5">
                    {schedule.historical ? <span className="rounded-pill bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-700">Historical</span> : <span className="rounded-pill bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy-700">Published cycle</span>}
                    {hasProvisional ? <span className="rounded-pill bg-orange-100 px-2.5 py-1 text-xs font-bold text-orange-700">Contains provisional fees</span> : null}
                </div>
            </div>
            <p className="mt-2 break-words text-xs text-ink-soft">{schedule.institutionName}{schedule.campus ? ` · ${schedule.campus}` : ''} · {schedule.city}, {schedule.state}</p>
            <p className="mt-1 break-words text-xs font-semibold text-ink-soft">{schedule.sourceSection} · Retrieved {formatDate(schedule.retrievedOn)}</p>
            <SafeLink href={schedule.sourceUrl} className="mt-2 min-h-10 text-sm font-bold text-navy-700 underline underline-offset-2">{reviewed ? 'Official fee schedule · reviewed source' : 'Recorded institution fee source'}</SafeLink>
            <ul className="mt-2 space-y-1 rounded-xl bg-orange-50 p-3 text-xs leading-relaxed text-orange-700">
                {!reviewed ? <li>Recorded issuer-linked amounts; not matched to a repository-reviewed fee schedule.</li> : null}
                {notices.map((notice) => <li key={notice}>{notice}</li>)}
            </ul>
            {ordinary.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{ordinary.map((fact, index) => <FactCard key={index} fact={fact} />)}</div> : null}
            {provisional.length ? (
                <div className="mt-4 border-t border-orange-200 pt-3">
                    <p className="mb-2 text-sm font-bold text-orange-700">Provisional figures, not a confirmed payable amount</p>
                    <div className="grid gap-2 sm:grid-cols-2">{provisional.map((fact, index) => <FactCard key={index} fact={fact} />)}</div>
                </div>
            ) : null}
            {schedule.sourceNotes.length ? (
                <div className="mt-3 rounded-xl border border-line bg-white p-3 text-xs text-ink-soft">
                    <p className="font-bold text-ink">Important source conditions</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 leading-relaxed">{schedule.sourceNotes.map((note, index) => <li key={index}>{note}</li>)}</ul>
                </div>
            ) : null}
        </section>
    );
}

export function ProgrammeFeeSchedules({ programmes }: { programmes: { id: string; name: string; schedules: StoredProgrammeFeeSchedule[]; snapshot?: boolean }[] }) {
    const published = programmes.map(programme=>({...programme,schedules:programme.schedules.filter(validStoredProgrammeFeeIntegrity)})).filter((programme) => programme.schedules.length > 0);
    if (!published.length) return (
        <div className="rounded-2xl border border-dashed border-line bg-muted/40 p-4">
            <p className="text-sm font-bold text-navy-900">No source-linked fee schedules published yet</p>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">This does not mean a programme is free. Check the institution’s current official fee notice and applicable category.</p>
        </div>
    );
    return (
        <div className="space-y-4">
            <p className="rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-xs leading-relaxed text-ink-soft">Recorded source-linked amounts retain their stated cycle, fee basis, category and currency. Components may overlap: do not add them together or multiply them into annual or programme totals. Confirm the current schedule and your category before paying.</p>
            {published.map((programme) => (
                <section key={programme.id} id={programmeFeeAnchor(programme.id)} className="min-w-0 scroll-mt-32 space-y-3 rounded-panel border border-line p-3 sm:p-4">
                    <h3 className="break-words text-base font-extrabold text-navy-900">{programme.name}</h3>
                    {programme.snapshot ? <p className="rounded-lg bg-navy-50 p-2 text-xs text-navy-800">Reviewed official source snapshot · not a stored programme fee record. The stated cycle and category still apply.</p> : null}
                    {programme.schedules.filter((schedule) => !schedule.historical).map((schedule) => <ScheduleCard key={schedule.evidenceId} schedule={schedule} />)}
                    {programme.schedules.some((schedule) => schedule.historical) ? (
                        <div className="space-y-3 border-t border-orange-200 pt-3">
                            <p className="text-sm font-bold text-orange-700">Historical schedules · not current fees</p>
                            {programme.schedules.filter((schedule) => schedule.historical).map((schedule) => <ScheduleCard key={schedule.evidenceId} schedule={schedule} />)}
                        </div>
                    ) : null}
                </section>
            ))}
        </div>
    );
}
