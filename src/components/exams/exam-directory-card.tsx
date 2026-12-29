import { IntentLink as Link } from '@/components/ui/intent-link';
import { BaseExamScheduleSource } from '@/components/exams/base-exam-schedule-evidence';
import { examScheduleDay, getBaseExamScheduleEvidence } from '@/lib/exam-base-schedule';
import { Badge, IconTile } from '@/components/ui/primitives';
import { safeWebUrl } from '@/lib/url';
import { SafeLink } from '@/components/shared/safe-link';
import { isNimcet2027DemoCard, nimcetOfficialPortal } from '@/config/nimcet-2027-demo';
import { managementCollegeExam } from '@/config/management-exam-colleges';
import { cat2027, isCat2027 } from '@/config/cat-2027';
import { iniCetJanuary2027Schedule, jeeMain2027Schedule, pending2027Schedule, unverifiedDateStatus } from '@/config/exam-calendar-2027';
import { Engineering2027ExamDate } from '@/components/exams/engineering-2027-schedule';
import { engineering2027Schedule } from '@/config/engineering-2027';
import { isXat2027, xat2027 } from '@/components/exams/xat-2027-schedule';
import { Gate2027ExamDates, gate2027Portal, isGate2027 } from '@/components/exams/gate-2027-schedule';
import { law2027Schedule } from '@/components/exams/law-2027-schedule';
import { examCalendarPhase, formatExamDate } from '@/lib/exam-calendar-display';
import type { ExamDoc } from '@/db/models/exam.model';

function recordedDate(date?: Date | string | null) {
    const label = formatExamDate(examScheduleDay(date));
    return label === 'Not announced' ? 'Not recorded' : label;
}

export function ExamDirectoryCard({ exam, asOf = new Date() }: { exam: ExamDoc; asOf?: Date }) {
    const law = law2027Schedule(exam.slug, exam.examYear);
    const cat = isCat2027(exam.slug, exam.examYear);
    const jee = jeeMain2027Schedule(exam.slug, exam.examYear);
    const pending = pending2027Schedule(exam.slug, exam.examYear);
    const nimcet = isNimcet2027DemoCard(exam);
    const ini = iniCetJanuary2027Schedule(exam.slug, exam.examYear);
    const gate = isGate2027(exam.slug, exam.examYear);
    const xat = isXat2027(exam.slug, exam.examYear);
    const engineering = engineering2027Schedule(exam.slug, exam.examYear);
    const hasSnapshot = Boolean(law || jee || ini || gate || xat || engineering);
    const unverified = Boolean(nimcet || pending || cat);
    const source = !hasSnapshot && !unverified ? getBaseExamScheduleEvidence(exam,asOf) : null;
    const sourceForCard = source && source.dates.some(row=>['registrationStart','registrationEnd','examDateFrom','examDateTo'].includes(row.field)) ? source : null;
    const pendingPortal = nimcet ? nimcetOfficialPortal : cat ? cat2027.portal : pending?.updates;
    const portal = pendingPortal ?? jee?.portal ?? ini?.keyDates ?? (gate ? gate2027Portal : null) ?? (xat ? xat2027.portal : null) ?? law?.portal ?? engineering?.portal ?? safeWebUrl(exam.officialWebsite);
    const generic=!hasSnapshot&&!unverified;
    const registrationFrom=examScheduleDay(exam.registrationStart),registrationTo=examScheduleDay(exam.registrationEnd);
    const examStartDay=examScheduleDay(exam.examDateFrom),examEndDay=examScheduleDay(exam.examDateTo);
    const registrationConflict=generic&&registrationFrom&&registrationTo&&registrationFrom>registrationTo;
    const examinationConflict=generic&&examStartDay&&examEndDay&&examStartDay>examEndDay;
    const registrationPhase = registrationConflict?'unknown':examCalendarPhase(jee?.session2.regularCloses.iso ?? law?.registrationCloses.iso ?? (xat ? xat2027.closes.iso : hasSnapshot || unverified ? undefined : examScheduleDay(exam.registrationEnd)), undefined, asOf);
    const examinationPhase = examinationConflict||generic&&!examStartDay?'unknown':examCalendarPhase(ini?.exam.iso ?? law?.exam.iso ?? (xat ? xat2027.exam.iso : engineering?.exam?.iso ?? (hasSnapshot || unverified ? undefined : examScheduleDay(exam.examDateFrom))),
        hasSnapshot || unverified ? undefined : examScheduleDay(exam.examDateTo), asOf);
    const examFrom = recordedDate(exam.examDateFrom);
    const examTo = recordedDate(exam.examDateTo);
    const genericExamDate=examinationConflict
        ? `Conflicting date fields: start ${examFrom}; end ${examTo}`
        : !examStartDay&&examEndDay?`Start not recorded · end ${examTo}`
            : examStartDay&&examEndDay&&examFrom!==examTo?`${examFrom} to ${examTo}`:examFrom;
    const genericRegistrationDate=registrationConflict
        ? `Conflicting date fields: start ${recordedDate(exam.registrationStart)}; end ${recordedDate(exam.registrationEnd)}`
        : !registrationTo&&registrationFrom?`End not recorded · start ${recordedDate(exam.registrationStart)}`:recordedDate(exam.registrationEnd);
    const count = !nimcet && !managementCollegeExam(exam.slug) && !law && typeof exam.acceptedByCollegeCount === 'number' && Number.isInteger(exam.acceptedByCollegeCount) && exam.acceptedByCollegeCount >= 0 ? exam.acceptedByCollegeCount : null;
    // Keep multi-session deadlines and contradictory stored intervals readable
    // on phone cards. Wider directory grids retain the existing columns.
    const longDateLayout = Boolean(jee || registrationConflict || examinationConflict);
    const dateField = longDateLayout ? 'min-w-0 col-span-2 border-b border-line pb-2 sm:col-span-1 sm:border-0 sm:pb-0' : 'min-w-0';
    const dateValue = longDateLayout ? 'mt-1 break-words text-sm font-bold text-ink sm:text-xs' : 'mt-1 break-words font-bold text-ink';
    const phase = (value: ReturnType<typeof examCalendarPhase>) => value === 'past' ? <p className="mt-1 text-xs font-medium text-ink-soft">Listed date passed</p> : value === 'today' ? <p className="mt-1 text-xs font-medium text-ink-soft">Listed date includes today (IST)</p> : value === 'future' ? <p className="mt-1 text-xs font-medium text-navy-700">Later listed date</p> : null;
    return (
        <article className="flex h-full min-w-0 flex-col rounded-panel border border-line bg-white p-3 shadow-card transition-colors hover:border-navy-200 sm:p-4">
            <div className="flex min-w-0 items-start gap-3">
                <IconTile icon="FileText" tone="navy" />
                <div className="min-w-0 flex-1">
                    <h2 className="break-words font-display text-base font-extrabold text-navy-900 sm:text-lg"><Link href={`/exams/${exam.slug}`} className="inline-flex min-h-11 items-center hover:underline focus-visible:outline-2 focus-visible:outline-navy-500">{exam.shortName} {exam.examYear}</Link></h2>
                    <p className="mt-0.5 break-words text-xs text-ink-soft">{exam.name}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge tone={unverified ? 'amber' : hasSnapshot || sourceForCard ? 'navy' : 'neutral'}>{unverified ? 'Awaiting verified dates at review' : hasSnapshot ? 'Reviewed issuer reference' : sourceForCard ? 'Source-linked catalogue dates' : 'Catalogue dates · verify'}</Badge>
                        {exam.predictorEnabled ? <Badge tone="neutral">Predictor tool</Badge> : null}
                    </div>
                </div>
            </div>
            <dl className="mt-3 grid min-w-0 grid-cols-2 gap-2 rounded-2xl border border-line bg-muted/35 p-3 text-xs">
                <div className={dateField}>
                    <dt className="text-ink-soft">{jee ? 'Session 2 regular registration deadline' : ini ? 'Official schedule' : engineering ? 'Registration notice' : gate ? 'Registration (issuer report)' : hasSnapshot ? 'Listed registration deadline' : unverified ? 'Registration ends' : 'Recorded registration end'}</dt>
                    <dd className={dateValue}>{jee ? <time dateTime={jee.session2.regularCloses.iso}>{jee.session2.regularCloses.label}</time> : ini ? <SafeLink href={ini.keyDates} className="underline">See AIIMS Key Dates</SafeLink> : (nimcet || pending) ? unverifiedDateStatus : cat ? cat2027.status : gate ? 'Registration closed at source review' : law ? <time dateTime={law.registrationCloses.iso}>{law.registrationCloses.label}</time> : xat ? <time dateTime={xat2027.closes.iso}>{xat2027.closes.label}</time> : engineering ? engineering.registration : genericRegistrationDate}</dd>
                    {phase(registrationPhase)}
                </div>
                <div className={dateField}>
                    <dt className="text-ink-soft">{jee ? 'Session 1 and 2 exam dates' : ini ? 'January 2027 session exam' : gate ? 'Exam dates (tentative)' : hasSnapshot ? 'Listed examination date' : unverified ? 'Exam date' : 'Recorded examination date'}</dt>
                    <dd className={dateValue}>{jee ? <>{jee.examDates}; {jee.session2.examDates}</> : ini ? <time dateTime={ini.exam.iso}>{ini.exam.label}</time> : (nimcet || pending) ? unverifiedDateStatus : cat ? cat2027.status : gate ? <Gate2027ExamDates /> : law ? <time dateTime={law.exam.iso}>{law.exam.label}</time> : xat ? <time dateTime={xat2027.exam.iso}>{xat2027.exam.label}</time> : engineering ? <Engineering2027ExamDate schedule={engineering} /> : genericExamDate}</dd>
                    {phase(examinationPhase)}
                </div>
                {ini ? <div className="min-w-0"><dt className="text-ink-soft">January 2027 session result (source report)</dt><dd className="mt-1 font-semibold text-ink"><SafeLink href={ini.results} className="underline">{ini.resultsStatus}</SafeLink></dd></div> : null}
                {jee ? <div className={dateField}><dt className="text-ink-soft">Session 2 correction deadline (registered candidates)</dt><dd className="mt-1 break-words text-sm font-semibold text-ink sm:text-xs"><time dateTime={jee.session2.correctionCloses.iso}>{jee.session2.correctionCloses.label}</time></dd>{phase(examCalendarPhase(jee.session2.correctionCloses.iso, undefined, asOf))}</div> : null}
                <div className="min-w-0"><dt className="text-ink-soft">Recorded mode</dt><dd className="mt-1 break-words font-semibold text-ink">{exam.mode?.join(', ') || 'Not recorded'}</dd></div>
                <div className="min-w-0"><dt className="text-ink-soft">Catalogue college count</dt><dd className="mt-1 font-semibold text-ink">{count ?? (nimcet || managementCollegeExam(exam.slug) || law ? 'Not verified' : 'Not recorded')}</dd></div>
            </dl>
            {sourceForCard?<BaseExamScheduleSource evidence={sourceForCard}/>:null}
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">Date context as of {formatExamDate(asOf)} IST; confirm current applications, results and participation with the issuer.</p>
            <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-3 [&>a]:grow [&>a]:justify-center">
                <Link href={`/exams/${exam.slug}/dates`} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-3 text-xs font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Important dates</Link>
                <Link href={`/exams/${exam.slug}/application`} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Application guide</Link>
                <SafeLink href={portal} className="min-h-11 rounded-xl border border-line px-3 text-xs font-bold text-navy-700" fallback={<p className="self-center text-xs text-ink-soft">Issuer website not recorded.</p>}>{hasSnapshot||unverified?'Issuer website':'Recorded issuer website'}</SafeLink>
            </div>
        </article>
    );
}
