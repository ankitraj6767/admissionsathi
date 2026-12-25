import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';

const historical: Readonly<Record<string, { label: string; href: string; detail: string }>> = {
    'jee-main': { label: 'JoSAA NIT historical opening & closing ranks', href: '/josaa-nit-historical-ranks', detail: 'Official selected NIT Round 5 rows; exact quota, seat type, gender and programme matter. Find IIIT/GFTI evidence through the historical source hub.' },
    'jee-advanced': { label: 'JoSAA historical opening & closing ranks', href: '/josaa-cutoffs', detail: 'Official 2026 round records; filter the applicable seat type, branch and category.' },
    'neet-ug': { label: 'MCC UG historical counselling sources', href: '/neet-historical-ranks', detail: 'Historical official MCC records, not a current rank or seat forecast.' },
    'wbjee': { label: 'WBJEE historical opening & closing ranks', href: '/wbjee-historical-ranks', detail: 'Official 2026 GMR records; verify the category, round and seat scope.' },
    gate: { label: 'CCMT historical GATE scores', href: '/ccmt-gate-historical-scores', detail: 'Selected official 2026 regular Round 3 programme, group and category scores. These are not ranks, raw marks or percentiles.' },
    'mht-cet': { label: 'Maharashtra CAP historical state merit', href: '/maharashtra-cap-cutoffs', detail: '2026 state merit records, not your raw exam rank or an admission prediction.' },
};

export function ExamResearchLinks({ slug, portal, section }: { slug: string; portal: string | null; section?: string }) {
    const evidence = Object.hasOwn(historical, slug) ? historical[slug] : undefined;
    const policy = ['clat', 'ailet'].includes(slug) ? { href: '/law-admission-policies', label: 'Official law admission policies' }
        : ['cat', 'xat', 'mat'].includes(slug) ? { href: '/mba-admission-policies', label: 'Official MBA admission policies' }
        : slug === 'neet-ug' ? { href: '/medical-admission-routes', label: 'Official medical admission routes' } : null;
    return <SectionCard title={section === 'application' ? 'Before you submit an application' : 'Official counselling and historical evidence'} icon="Landmark">
        {section === 'application' ? <ol className="grid gap-2 sm:grid-cols-3">
            <li className="min-w-0 rounded-xl border border-line p-3"><p className="font-bold text-sm text-ink">1. Confirm eligibility</p><p className="mt-1 text-sm leading-relaxed text-ink-soft">Read the current issuer notice for the exact session, eligibility, documents and fees.</p><Link href={`/exams/${slug}/eligibility`} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Exam eligibility guide →</Link></li>
            <li className="min-w-0 rounded-xl border border-line p-3"><p className="font-bold text-sm text-ink">2. Check the application window</p><p className="mt-1 text-sm leading-relaxed text-ink-soft">Use the official issuer portal and follow its instructions. Do not share passwords or payment details here.</p><Link href={`/exams/${slug}/dates`} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Check dated references →</Link></li>
            <li className="min-w-0 rounded-xl border border-line p-3"><p className="font-bold text-sm text-ink">3. Keep your confirmation</p><p className="mt-1 text-sm leading-relaxed text-ink-soft">Retain the issuer’s confirmation or receipt and check correction/admit-card notices separately.</p><Link href={`/exams/${slug}/admit-card`} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Check admit card guidance →</Link></li>
        </ol> : <p className="text-sm leading-relaxed text-ink-soft">The exam authority, institution and seat-allocation body have different responsibilities. Historical ranks describe earlier rounds and are not predictions, qualification decisions or current seat guarantees.</p>}
        {<SafeLink href={portal} fallback={<p className="mt-3 text-xs text-ink-soft">Issuer website not recorded here; use the official conducting body’s current published notice.</p>} className="mt-2 min-h-11 font-bold text-navy-700 underline underline-offset-2">Open issuer website</SafeLink>}
        {evidence && <div className="mt-3 rounded-xl border border-navy-100 bg-navy-50 p-3">
            <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Historical source records</p>
            <Link href={evidence.href} className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-navy-900 underline underline-offset-2">{evidence.label} →</Link>
            <p className="text-xs leading-relaxed text-ink-soft">{evidence.detail}</p>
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
