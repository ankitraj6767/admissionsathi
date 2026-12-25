import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { SectionCard } from '@/components/shared/content-blocks';

const historical: Readonly<Record<string, { label: string; href: string; detail: string }>> = {
    'jee-main': { label: 'JoSAA historical opening & closing ranks', href: '/josaa-cutoffs', detail: 'Official 2026 round records; filter the applicable seat type, branch and category.' },
    'jee-advanced': { label: 'JoSAA historical opening & closing ranks', href: '/josaa-cutoffs', detail: 'Official 2026 round records; filter the applicable seat type, branch and category.' },
    'neet-ug': { label: 'MCC UG historical counselling sources', href: '/neet-historical-ranks', detail: 'Historical official MCC records, not a current rank or seat forecast.' },
    'wbjee': { label: 'WBJEE historical opening & closing ranks', href: '/wbjee-historical-ranks', detail: 'Official 2026 GMR records; verify the category, round and seat scope.' },
    'mht-cet': { label: 'Maharashtra CAP historical state merit', href: '/maharashtra-cap-cutoffs', detail: '2026 state merit records, not your raw exam rank or an admission prediction.' },
};

export function ExamResearchLinks({ slug, portal, section }: { slug: string; portal: string | null; section?: string }) {
    const evidence = historical[slug];
    const policy = ['clat', 'ailet'].includes(slug) ? { href: '/law-admission-policies', label: 'Official law admission policies' }
        : ['cat', 'xat', 'mat'].includes(slug) ? { href: '/mba-admission-policies', label: 'Official MBA admission policies' } : null;
    return <SectionCard title={section === 'application' ? 'Before you submit an application' : 'Official counselling and historical evidence'} icon="Landmark">
        {section === 'application' ? <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
            <li>Read the current issuer notice for the exact session, eligibility, documents and fees.</li>
            <li>Use the official application portal and follow its instructions. Do not share passwords or payment details here.</li>
            <li>Retain the issuer’s confirmation or receipt and check correction/admit-card notices separately.</li>
        </ol> : <p className="text-sm leading-relaxed text-ink-soft">The exam authority, institution and seat-allocation body have different responsibilities. Historical ranks describe earlier rounds and are not predictions, qualification decisions or current seat guarantees.</p>}
        {portal && <SafeLink href={portal} className="mt-2 min-h-11 font-bold text-navy-700 underline underline-offset-2">Open issuer website</SafeLink>}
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
            <Link href="/admission-calendar" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-navy-700">Official date calendar →</Link>
        </div>
    </SectionCard>;
}
