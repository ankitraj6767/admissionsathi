import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ArrowRight, CalendarDays, Compass, GitCompare, ListChecks } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { parseCollegeMatchQuery, type MatchQueryParams } from '@/lib/college-match';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';
import { CollegeMatchContent } from './match-content';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ searchParams }: { searchParams: Promise<MatchQueryParams> }): Promise<Metadata> {
    const query = parseCollegeMatchQuery(await searchParams);
    return buildMetadata({
        title: 'College Match | Discover Colleges by Your Preferences',
        description: 'Discover published colleges by discipline, preferred location and ownership. Optional budget matching uses only explicitly verified tuition ranges.',
        path: '/college-match', noIndex: query.submitted,
    });
}
const tools = [
    { title:'Browse college directory', detail:'Use additional published catalogue filters.', href:'/colleges', icon:Compass },
    { title:'Compare colleges', detail:'Review fees, rankings, placements and evidence side by side.', href:'/compare-colleges', icon:GitCompare },
    { title:'Admission planner', detail:'Organise application checklists and your personal dates.', href:'/admission-planner', icon:ListChecks },
    { title:'Admission calendar', detail:'Find source-linked exam and admission dates.', href:'/admission-calendar', icon:CalendarDays },
] as const;
function MatchContentFallback() {
    return (
        <section aria-busy="true" role="status" className="min-h-[240px] rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <h2 className="text-lg font-extrabold text-navy-900">Loading verified catalogue options…</h2>
            <p className="mt-2 text-sm text-ink-soft">The matching tool is retrieving published college information.</p>
            <div aria-hidden="true" className="mt-5 grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-12 rounded-xl bg-navy-50 motion-safe:animate-pulse" />)}
            </div>
        </section>
    );
}

export default async function CollegeMatchPage({ searchParams }: { searchParams: Promise<MatchQueryParams> }) {
    // Search params are request data, but catalogue I/O is isolated below so
    // the actual heading and next-step links can stream immediately.
    const params = await searchParams;
    const query = parseCollegeMatchQuery(params);
    const contentKey = JSON.stringify([query.preferences, query.submitted, query.page, query.issues]);

    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd([{label:'Home',href:'/'},{label:'College match',href:'/college-match'}])} />
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-5 sm:py-7 lg:py-9">
                    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium text-navy-50">
                        <Link href="/" className="hover:underline">Home</Link><span aria-hidden="true">›</span><span aria-current="page">College match</span>
                    </nav>
                    <div className="mt-4 max-w-3xl">
                        <p className="text-xs font-bold uppercase tracking-widest text-orange-200">Student discovery tool</p>
                        <h1 className="mt-2 text-white font-display text-[clamp(1.85rem,4vw,2.75rem)] font-extrabold leading-tight tracking-tight">Find your college match</h1>
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-navy-50 sm:text-base">
                            Build a shortlist in three steps using your study interests, location and optional annual tuition target. Compare recorded evidence, not an admission probability.
                        </p>
                        <ul className="mt-3 flex min-w-0 flex-wrap gap-2 text-xs font-semibold">
                            {['Published catalogue only','Transparent preferences','No account required'].map((label) => <li key={label} className="rounded-full border border-white/25 bg-white/10 px-3 py-1.5">{label}</li>)}
                        </ul>
                    </div>
                </div>
            </section>

            <div className="shell min-w-0 space-y-5 py-5 sm:py-7">
                <Suspense key={contentKey} fallback={<MatchContentFallback />}>
                    <CollegeMatchContent params={params} />
                </Suspense>
                <section aria-labelledby="match-next-steps" className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                    <h2 id="match-next-steps" className="text-lg font-extrabold text-navy-900">Take the next step</h2>
                    <p className="mt-1 text-sm text-ink-soft">Explore the directory, compare recorded information, and organise applications using these separate tools.</p>
                    <ul className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {tools.map(({title,detail,href,icon:Icon}) => <li key={href} className="min-w-0">
                            <Link href={href} className="group flex h-full min-h-16 min-w-0 items-start gap-3 rounded-xl border border-line p-3 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600">
                                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700"><Icon className="h-5 w-5" aria-hidden /></span>
                                <span className="min-w-0 flex-1"><span className="block break-words text-sm font-bold text-navy-900">{title}</span><span className="mt-1 block text-xs leading-relaxed text-ink-soft">{detail}</span></span>
                                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-navy-500" aria-hidden />
                            </Link>
                        </li>)}
                    </ul>
                </section>
            </div>
        </>
    );
}
