import { SectionCard } from '@/components/shared/content-blocks';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { matchNcahpCourseAdvisory } from '@/lib/ncahp-course-advisory';
type Course=Parameters<typeof matchNcahpCourseAdvisory>[0];
const link='inline-flex min-h-11 items-center break-words text-sm font-semibold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
function Source({href,children}:{href:string;children:React.ReactNode}){return <a href={href} target="_blank" rel="noopener noreferrer" className={link}>{children}<span className="sr-only"> (opens in a new tab)</span></a>;}
/** Historical catalogue fields remain intact; the 2026 issuer amendment is separate guidance. */
export function NcahpCourseAdvisory({course}:{course:Course}){
    const advisory=matchNcahpCourseAdvisory(course);if(!advisory)return null;
    const {entry,source}=advisory;
    return <SectionCard title="Official degree rules · 2026 update" icon="ShieldCheck">
        <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3 sm:p-4 text-sm leading-relaxed text-ink">
            {advisory.kind==='duration-minimum'?<>
                <h3 className="font-extrabold text-navy-900">Recorded duration is below the amended Gazette minimum</h3>
                <dl className="grid gap-2 sm:grid-cols-2"><div><dt className="text-xs font-semibold text-ink-soft">Recorded catalogue duration</dt><dd className="font-extrabold text-ink">{advisory.recordedDurationMonths} months</dd></div><div><dt className="text-xs font-semibold text-ink-soft">27 August 2026 UGC Gazette minimum</dt><dd className="font-extrabold text-ink">{advisory.row.minimumDurationYears} years</dd></div></dl>
                <p>The 2014 Gazette printed a minimum of {entry.base.minimumDurationYears} years for {entry.base.expanded}{entry.fourthAmendment?`; the 2022 Fourth Amendment printed ${entry.fourthAmendment.minimumDurationYears} years`:''}. The Fifth Amendment publishes a {advisory.row.minimumDurationYears}-year minimum for {advisory.row.expanded} ({advisory.row.abbreviated}). The recorded catalogue duration has not been changed by this advisory.</p>
                <p>Check the applicable academic intake, full programme duration including applicable training, and the institution&apos;s current official rules. This does not establish an individual institution&apos;s actual duration or whether earlier admissions are subject to the amended minimum.</p>
                <div className="flex flex-wrap gap-x-4"><Source href={source.fifth2026.url+'#page='+advisory.row.pdfPage}>2026 UGC Fifth Amendment · PDF p. {advisory.row.pdfPage}</Source>{advisory.row.serial===100&&<Source href={source.fifth2026.url+'#page=9'}>2026 minimum-duration change note</Source>}<Source href={source.base2014.url+'#page=15'}>2014 historical degree table</Source>{entry.fourthAmendment&&<Source href={source.fourth2022.url+'#page=6'}>2022 historical duration amendment</Source>}{entry.exactIssuerLabelBridge&&<Source href={entry.exactIssuerLabelBridge.sourceUrl}>Issuer&apos;s exact degree-title wording</Source>}</div>
            </>:<>
                <h3 className="font-extrabold text-navy-900">Specialization-specific awards from academic year 2026–27</h3>
                <p>This catalogue title is the generalized Master of Physiotherapy (MPT) recorded in the 2014 Gazette. The UGC covering circular and NCAHP communication state that from academic year 2026–27 the respective specialization must be named in the M.PT award rather than a generalized degree. Admissions made before 2026–27 may receive awards under the earlier UGC notification.</p>
                <p>This does not establish a specific accepted specialization, a current offering, an individual&apos;s eligibility or an actual programme duration. Check the institution&apos;s exact degree title and admission cycle; the generic catalogue identity has not been changed or mapped to any specialty.</p>
                <div className="flex flex-wrap gap-x-4"><Source href={source.fifth2026.url+'#page=1'}>UGC covering circular · 16 September 2026</Source><Source href={source.fifth2026.url+'#page=2'}>NCAHP communication · 3 July 2026</Source><Source href={source.fifth2026.url+'#page=9'}>2026 specialty title table · PDF p. 9</Source><Source href={source.fifth2026.url+'#page=10'}>2026 specialty title table · PDF p. 10</Source><Source href={source.base2014.url+'#page=15'}>2014 historical generic degree table</Source></div>
            </>}
            <p className="text-xs font-medium text-ink-soft">Source-only regulatory reference. Not an admissions, accreditation, registration or institution-offering decision.</p>
            <Link className={link} href="/official-allied-health-degree-nomenclature">Explore the reviewed 2026 official degree titles →</Link>
        </div>
    </SectionCard>;
}
