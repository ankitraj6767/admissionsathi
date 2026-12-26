import { SectionCard } from '@/components/shared/content-blocks';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { institutionRecognitionReviewedOn,naacEvidenceScope,type InstitutionRecognitionEvidence } from '@/lib/institution-recognition-evidence';

const linkClass='mt-2 inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';
function Field({label,value}:{label:string;value:string|number}){
    return <div className="min-w-0 rounded-lg border border-line bg-white p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 break-words text-sm font-extrabold text-navy-900">{value}</dd></div>;
}
export function InstitutionRecognitionEvidencePanel({evidence}:{evidence:InstitutionRecognitionEvidence|null}){
    if(!evidence)return null;
    const {naac,ugc}=evidence;
    return <SectionCard id="recognition" title="Official institution-level evidence" icon="ShieldCheck" description="Regulator listing and accreditation source records, kept separate from programme recognition">
        <p className="text-sm leading-relaxed text-ink-soft">The entries below refer only to the institution identity and scope printed in the cited official records. They do not establish approval of a particular programme, campus, delivery mode or admission cycle.</p>
        <div className="mt-4 grid min-w-0 gap-3">
            {ugc?<article className="min-w-0 rounded-xl border border-line bg-muted/20 p-4">
                <h3 className="break-words text-base font-extrabold text-navy-900">UGC university registry listing</h3>
                <p className="mt-1 break-words text-xs font-semibold text-ink-soft">Listing retrieved {ugc.retrievedOn} · Registry ID {ugc.registryId}</p>
                <dl className="mt-3 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                    <Field label="Name as listed" value={ugc.printedName}/>
                    <Field label="University type as listed" value={ugc.universityType}/>
                    <Field label="Statutory designation as listed" value={ugc.status}/>
                    <Field label="State as listed" value={ugc.printedState}/>
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-ink-soft">This is the exact UGC registry designation, not a categorical accreditation or blanket recognition claim. Check the current listing and relevant statutory professional council before applying.</p>
                <div className="flex flex-wrap gap-4">
                    <Link href={'/official-institution-catalogue/university/'+ugc.sourceId} className={linkClass}>View exact UGC source record</Link>
                    <a href={ugc.sourceUrl} className={linkClass} target="_blank" rel="noopener noreferrer">Open official UGC listing</a>
                </div>
            </article>:null}
            {naac?<article className="min-w-0 rounded-xl border border-line bg-muted/20 p-4">
                <h3 className="break-words text-base font-extrabold text-navy-900">NAAC institutional accreditation evidence</h3>
                <p className="mt-1 text-xs font-semibold text-ink-soft">{naacEvidenceScope(naac)}</p>
                <dl className="mt-3 grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                    <Field label="Grade as recorded" value={naac.grade}/>
                    <Field label="CGPA as recorded" value={naac.cgpa.toFixed(2)}/>
                    <Field label="Declaration / certificate date" value={naac.declarationDate}/>
                    <Field label="Cycle number" value={naac.cycle??'Not recorded in this source'}/>
                    <Field label="Validity end printed in source" value={naac.validUntil??'Not printed in this historical list'}/>
                    {naac.aisheId?<Field label="AISHE ID as listed" value={naac.aisheId}/>:null}
                    {naac.committeeRef?<Field label="Committee reference" value={naac.committeeRef}/>:null}
                    <Field label="Institution name as printed" value={naac.printedName}/>
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-ink-soft">{naac.kind==='parliament-list'
                    ?'The Ministry of Education cited this university list in its Rajya Sabha reply on 18 December 2024. No validity end is printed; the listed grade and cycle reflect that historical report, not present-day validity.'
                    :'The date shown is the validity end printed on the NAAC certificate published by the institution, not a live regulator-status check.'}
                    {' '}Confirm the latest accreditation status with NAAC and the institution; no programme-level accreditation is inferred.</p>
                <div className="flex flex-wrap gap-4">
                    <a href={naac.sourceUrl} className={linkClass} target="_blank" rel="noopener noreferrer">{naac.kind==='parliament-list'?'Open official UGC accreditation annexure (PDF)':'Open institution-hosted NAAC certificate'}</a>
                    {naac.answerUrl?<a href={naac.answerUrl} className={linkClass} target="_blank" rel="noopener noreferrer">Open Ministry parliamentary reply</a>:null}
                    <a href="https://www.ugc.gov.in/Aboutus/NAAC" className={linkClass} target="_blank" rel="noopener noreferrer">About NAAC</a>
                </div>
            </article>:null}
        </div>
        <p className="mt-3 text-xs text-ink-soft">Source evidence reviewed {institutionRecognitionReviewedOn}. No live accreditation or eligibility badge is assigned from these records.</p>
    </SectionCard>;
}
