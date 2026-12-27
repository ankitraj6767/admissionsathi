import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';

import {getExamDecisionEvidence} from '@/lib/exam-decision-evidence';

export function ExamResearchLinks({ slug, shortName, portal, section }: { slug: string; shortName: string|null|undefined; portal: string | null; section?: string }) {
    const {links:evidence,policy}=getExamDecisionEvidence(slug,shortName);
    return <SectionCard title={section === 'application' ? 'Before you submit an application' : 'Official counselling and historical evidence'} icon="Landmark">
        {section === 'application' ? <ol className="grid gap-2 sm:grid-cols-3">
            <li className="min-w-0 rounded-xl border border-line p-3"><p className="font-bold text-sm text-ink">1. Confirm eligibility</p><p className="mt-1 text-sm leading-relaxed text-ink-soft">Read the current issuer notice for the exact session, eligibility, documents and fees.</p><Link href={`/exams/${slug}/eligibility`} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Exam eligibility guide →</Link></li>
            <li className="min-w-0 rounded-xl border border-line p-3"><p className="font-bold text-sm text-ink">2. Check the application window</p><p className="mt-1 text-sm leading-relaxed text-ink-soft">Use the official issuer portal and follow its instructions. Do not share passwords or payment details here.</p><Link href={`/exams/${slug}/dates`} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Check dated references →</Link></li>
            <li className="min-w-0 rounded-xl border border-line p-3"><p className="font-bold text-sm text-ink">3. Keep your confirmation</p><p className="mt-1 text-sm leading-relaxed text-ink-soft">Retain the issuer’s confirmation or receipt and check correction/admit-card notices separately.</p><Link href={`/exams/${slug}/admit-card`} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Check admit card guidance →</Link></li>
        </ol> : <p className="text-sm leading-relaxed text-ink-soft">The exam authority, institution and seat-allocation body have different responsibilities. Historical ranks describe earlier rounds and are not predictions, qualification decisions or current seat guarantees.</p>}
        {<SafeLink href={portal} fallback={<p className="mt-3 text-xs text-ink-soft">Issuer website not recorded here; use the official conducting body’s current published notice.</p>} className="mt-2 min-h-11 font-bold text-navy-700 underline underline-offset-2">Open issuer website</SafeLink>}
        {evidence.length>0 && <div className="mt-3 min-w-0 rounded-xl border border-navy-100 bg-navy-50 p-3">
            <h3 className="text-sm font-extrabold text-navy-900">Exam-specific official evidence</h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">Separate source scopes: these are historical records or published criteria, not current admission availability, a guarantee of eligibility, or exam acceptance by an institution.</p>
            <ul className="mt-2 grid min-w-0 gap-2 sm:grid-cols-2">
                {evidence.map(item=><li key={item.href} className="min-w-0 rounded-lg border border-line bg-white p-3">
                    {item.source?<p className="break-words text-xs font-semibold text-navy-700">{item.source}</p>:null}
                    <Link href={item.href} className="mt-1 inline-flex min-h-11 max-w-full items-center break-words text-sm font-bold text-navy-900 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">{item.label} →</Link>
                    <p className="text-xs leading-relaxed text-ink-soft">{item.detail}</p>
                </li>)}
            </ul>
        </div>}
        <div className="mt-3 flex flex-wrap gap-2">
            {policy && <Link href={policy.href} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-navy-700">{policy.label} →</Link>}
            <Link href="/historical-admission-ranks" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-navy-700">Historical admission rank guides →</Link>
            <Link href="/counselling-authorities" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-navy-700">Official counselling authorities →</Link>
            <Link href="/institution-admission-notices" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-navy-700">Institution notices →</Link>
            <Link href="/admission-planner" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-navy-700">Organise my next steps →</Link>
            <Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-navy-700">Official date calendar →</Link>
        </div>
    </SectionCard>;
}
