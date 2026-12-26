import {SectionCard} from '@/components/shared/content-blocks';
import {institutionSeatEvidenceReviewedOn,institutionSeatEvidenceSources,nmcIntakeSourceUrl,mccQuotaSourcePages,type InstitutionSeatEvidence,type NmcIntakeEvidence,type MccQuotaEvidence} from '@/lib/institution-seat-evidence';

const count=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
const link='inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';

function Intake({row}:{row:NmcIntakeEvidence}){
    const latest=row.sourceKey==='nmc2026';
    const source=latest?institutionSeatEvidenceSources.nmc2026:institutionSeatEvidenceSources.nmc2025;
    return <article className="min-w-0 rounded-xl border border-line bg-white p-3 sm:p-4">
        <h4 className="text-sm font-extrabold text-navy-900">{latest?'AY 2026–27 · dated regulator-approved MBBS intake':'AY 2025–26 · historical final MBBS matrix'}</h4>
        <p className="mt-1 break-words text-xs text-ink-soft">Snapshot as of {source.asOf} · NMC notice {source.noticeDate}</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">{row.printedInstitution} · Source row {row.serial}{row.institutionCode?' · '+row.institutionCode:''}</p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-3">
            <div className="rounded-lg bg-muted/30 p-3"><dt className="text-xs font-semibold text-ink-soft">{latest?'Approved annual seats in dated source':'Seats for AY 2025–26 as listed'}</dt><dd className="mt-1 text-xl font-extrabold tabular-nums text-navy-900">{count.format(row.totalApprovedSeats)}</dd></div>
            {latest&&row.renewedSeats!==null&&row.increasedSeats!==null?<>
                <div className="rounded-lg bg-muted/30 p-3"><dt className="text-xs font-semibold text-ink-soft">Seats renewed</dt><dd className="mt-1 text-xl font-extrabold tabular-nums text-navy-900">{count.format(row.renewedSeats)}</dd></div>
                <div className="rounded-lg bg-muted/30 p-3"><dt className="text-xs font-semibold text-ink-soft">Seats increased</dt><dd className="mt-1 text-xl font-extrabold tabular-nums text-navy-900">{count.format(row.increasedSeats)}</dd></div>
            </>:null}
        </dl>
        <p className="mt-2 text-xs leading-relaxed text-ink-soft">{latest?'The NMC 2026–27 matrix excludes Institutes of National Importance and may be revised by competent authorities. This is approved annual intake on the source date, not available seats.':'This is a separate historical cycle including INIs in the source’s overall scope, not current approved intake or a present-day vacancy count.'}</p>
        <a href={nmcIntakeSourceUrl(row)} className={link} target="_blank" rel="noopener noreferrer">Open official NMC source · PDF page {row.sourcePage}</a>
    </article>;
}

function Quota({group}:{group:MccQuotaEvidence}){
    return <article className="min-w-0 rounded-xl border border-line bg-white p-3 sm:p-4">
        <h4 className="break-words text-sm font-extrabold text-navy-900">{group.programmeAsListed} · {group.quotaAsListed}</h4>
        <p className="mt-1 break-words text-xs text-ink-soft">MCC institute code {group.instituteCode} · {group.institutionTypeAsListed}</p>
        <p className="mt-1 break-words text-xs leading-relaxed text-ink-soft">{group.printedInstitution}</p>
        {group.quotaLabelIncomplete?<p className="mt-2 text-xs font-semibold text-ink-soft">Quota label is incomplete in the published PDF and retained as printed; no eligibility interpretation is inferred.</p>:null}
        <dl className="mt-3 grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3">
            {group.rows.map(row=><div key={row.categoryAsListed+'|'+row.seatGenderAsListed} className="min-w-0 rounded-lg bg-muted/30 p-2.5">
                <dt className="break-words text-xs font-semibold text-ink-soft">Category {row.categoryAsListed}<span className="block font-normal">Seat gender: {row.seatGenderAsListed}</span></dt>
                <dd className="mt-1 font-extrabold tabular-nums text-navy-900">{count.format(row.seats)} <span className="font-normal text-xs text-ink-soft">seats listed</span></dd>
            </div>)}
        </dl>
        <div className="mt-2 flex flex-wrap gap-x-4">
            {mccQuotaSourcePages(group).map(p=><a key={p.page} href={p.href} className={link} target="_blank" rel="noopener noreferrer">MCC PDF page {p.page}</a>)}
            {group.institutionRelationSource?<a href={group.institutionRelationSource} className={link} target="_blank" rel="noopener noreferrer">Official institution/unit identity</a>:null}
        </div>
    </article>;
}

export function InstitutionSeatEvidencePanel({evidence}:{evidence:InstitutionSeatEvidence|null}){
    if(!evidence)return null;
    return <SectionCard title="Official medical and dental seat reference" icon="Info" description="Dated regulator intake and original counselling matrices are different kinds of evidence.">
        <p className="text-sm leading-relaxed text-ink-soft">These records describe the exact institution or explicitly identified unit in the cited source. They do not establish current vacancies, an open application window, admission eligibility, or an individual chance of admission.</p>
        {evidence.nmcIntake.length?<section aria-label="NMC annual intake source evidence" className="mt-4 min-w-0 rounded-xl border border-line bg-navy-50 p-3 sm:p-4">
            <h3 className="text-base font-extrabold text-navy-900">NMC annual intake evidence (MBBS)</h3>
            <div className="mt-3 grid min-w-0 gap-3">{evidence.nmcIntake.map(row=><Intake key={row.sourceKey} row={row}/>)}</div>
        </section>:null}
        {evidence.mccRound1Quotas.length?<section aria-label="MCC original Round 1 source evidence" className="mt-4 min-w-0 rounded-xl border border-line bg-navy-50 p-3 sm:p-4">
            <h3 className="text-base font-extrabold text-navy-900">MCC NEET UG 2026 · original Round 1 matrix</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">The official PDF was created {institutionSeatEvidenceSources.mcc2026.sourceDate} according to its file metadata. Counts below are the original listed round, quota and category cells, with MCC’s category codes and seat gender as printed. They are not current vacancies or the regulator’s total sanctioned intake; do not combine different quotas or categories into an institution-wide intake. Unlisted categories are not assumed to be zero.</p>
            <div className="mt-3 grid min-w-0 gap-3">{evidence.mccRound1Quotas.map(group=><Quota key={group.instituteCode+'|'+group.quotaAsListed+'|'+group.programmeAsListed} group={group}/>)}</div>
            <a href={institutionSeatEvidenceSources.mcc2026.sourceIndex} className={link} target="_blank" rel="noopener noreferrer">Official MCC counselling source & updates</a>
        </section>:null}
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Evidence reviewed {institutionSeatEvidenceReviewedOn}. Later notices, court decisions or authority revisions can change the seat matrix. Check the current official authority guidance before making an application decision.</p>
    </SectionCard>;
}
