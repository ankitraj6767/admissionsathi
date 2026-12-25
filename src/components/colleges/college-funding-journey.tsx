import { IntentLink as Link } from '@/components/ui/intent-link';

const links = [
    { label: 'Find official scholarships', href: '/scholarship-finder', detail: 'Review documented schemes, study levels and application windows.' },
    { label: 'Official education funding', href: '/education-funding', detail: 'Find issuer portals, scholarships and public loan-interest support information.' },
    { label: 'Model monthly repayment', href: '/education-loans/calculator', detail: 'Use your own amount, interest rate and term. No loan terms are pre-filled.' },
    { label: 'Compare lender information', href: '/education-loans/compare', detail: 'Review recorded terms and seek a current written lender quote.' },
] as const;

export function CollegeFundingJourney({ collegeSlug, section }: { collegeSlug: string; section: 'fees' | 'scholarships' }) {
    const collegeBase = `/colleges/${encodeURIComponent(collegeSlug)}`;
    const companion = section === 'fees'
        ? { label: 'Review institution financial aid', href: collegeBase + '/scholarships', detail: 'Check recorded college guidance and exact issuer references.' }
        : { label: 'Check institution fee schedules', href: collegeBase + '/fees', detail: 'Review recorded fees, source-linked schedules, category and academic cycle.' };
    return <section aria-labelledby="college-funding-heading" className="rounded-2xl border border-navy-100 bg-white p-4 shadow-card sm:p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Student finance</p>
        <h2 id="college-funding-heading" className="mt-1 font-display text-xl font-extrabold text-navy-900">Plan funding before you commit</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">Confirm actual tuition, hostel and other costs first. Count only savings and confirmed aid against them. Model borrowing for the remaining gap if needed; eligibility, awards, rates and approval are decided by the issuer or lender.</p>
        <nav aria-label="College funding next steps" className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[companion, ...links].map(item => <Link key={item.href} href={item.href} className="block min-h-11 min-w-0 rounded-xl border border-line p-3 hover:border-navy-200 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500">
                <span className="block break-words text-sm font-bold text-navy-700">{item.label} →</span>
                <span className="mt-1 block text-xs leading-relaxed text-ink-soft">{item.detail}</span>
            </Link>)}
        </nav>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Source schedules may include overlapping or provisional amounts. No recorded fee or unconfirmed scholarship is automatically used as a borrowing amount. Verify official requirements and keep private documents on the issuer or lender portal.</p>
    </section>;
}
