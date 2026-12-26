import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { CollegeDecisionWorksheet } from '@/components/college-decision/college-decision-worksheet';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'College Choice Worksheet | Private Personal Decision Tool',
    description: 'Compare your own college priorities, research notes and trade-offs in a private, browser-based worksheet. No generated admissions predictions or rankings.',
    path: '/college-decision',
});

export default function CollegeDecisionPage() {
    return <>
        <JsonLd data={buildBreadcrumbJsonLd([{ label: 'Home', href: '/' }, { label: 'College choice worksheet', href: '/college-decision' }])} />
        <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
            <div className="shell py-7 md:py-12">
                <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 text-xs text-navy-50"><Link href="/" className="hover:underline">Home</Link><span aria-hidden="true">›</span><span aria-current="page">College choice worksheet</span></nav>
                <div className="mt-5 max-w-3xl">
                    <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-200">A decision on your terms</p>
                    <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,3.05rem)] font-extrabold tracking-tight text-white">Which college fits your life?</h1>
                    <p className="mt-3 text-sm leading-relaxed text-navy-50 md:text-base">Build your personal choice worksheet. Choose priorities, assess alternatives with your own research, identify questions and talk through trade-offs with people you trust.</p>
                    <ul className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">{['Private to this browser', 'No guessed college ratings', 'No admissions predictions'].map(label => <li key={label} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5">✓ {label}</li>)}</ul>
                </div>
            </div>
        </section>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <CollegeDecisionWorksheet />
            <section className="rounded-panel border border-line bg-white p-4 sm:p-5">
                <h2 className="text-lg font-extrabold text-navy-800">Continue your research</h2>
                <p className="mt-1 text-sm text-ink-soft">Your personal fit scores are subjective and separate from institutional rankings, admissions decisions and public facts.</p>
                <div className="mt-4 flex flex-wrap gap-3 text-sm font-bold text-navy-700 underline"><Link href="/college-match">Discover colleges</Link><Link href="/compare-colleges">Compare published metrics</Link><Link href="/admission-calendar">Check official dates</Link><Link href="/admission-planner">Plan your applications</Link><Link href="/education-cost-planner">Plan total education costs</Link></div>
            </section>
        </div>
    </>;
}
