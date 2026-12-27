import { ArrowRight, CalendarCheck, GraduationCap, IndianRupee, TrendingUp } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';

type PlacementEvidence = 'historical' | 'recorded' | 'not-recorded';

interface CollegeDecisionPanelProps {
    slug: string;
    programmeCount: number;
    programmeSourceCount: number;
    examLinkCount: number;
    placementEvidence: PlacementEvidence;
}

const fmt = (value: number) => value.toLocaleString('en-IN');

/** Reuses the overview's existing evidence summaries. These are navigation aids,
 * not completeness, admission-chance, current-affordability or outcome scores. */
export function CollegeDecisionPanel({
    slug, programmeCount, programmeSourceCount, examLinkCount, placementEvidence,
}: CollegeDecisionPanelProps) {
    const base = `/colleges/${slug}`;
    const section = (tab: string) => `${base}/${tab}#college-section-content`;
    const actionClass = 'inline-flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-navy-100 bg-white px-3 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
    const cards = [
        {
            title: 'Find your programme',
            icon: GraduationCap,
            status: programmeCount > 0
                ? `${fmt(programmeSourceCount)} of ${fmt(programmeCount)} records with a source link`
                : 'No linked programme records in this overview',
            detail: 'Check the exact degree, duration, seats and source. The catalogue may not include every offering.',
            action: 'Explore programmes',
            href: section('courses'),
        },
        {
            title: 'Check the admission route',
            icon: CalendarCheck,
            status: examLinkCount > 0
                ? `${fmt(examLinkCount)} published exam ${examLinkCount === 1 ? 'link' : 'links'} in this overview`
                : 'No published exam links in this overview',
            detail: 'Confirm programme-specific eligibility and deadlines; compare cutoffs only for your applicable rank list, quota and round.',
            action: 'Review admissions',
            href: section('admissions'),
            secondary: { action: 'Explore historical cutoffs', href: section('cutoff') },
        },
        {
            title: 'Work out total costs',
            icon: IndianRupee,
            status: 'Check the fee basis and cycle',
            detail: 'Review available source-linked fee schedules, hostel charges and scholarships. An unrecorded cost is not zero.',
            action: 'Review fees',
            href: section('fees'),
            secondary: { action: 'Explore scholarships', href: section('scholarships') },
        },
        {
            title: 'Understand career outcomes',
            icon: TrendingUp,
            status: placementEvidence === 'historical' ? 'Historical NIRF cohort evidence'
                : placementEvidence === 'recorded' ? 'Recorded placement information'
                : 'Placement figures not recorded in this overview',
            detail: 'Compare the programme, reported cohort, year and salary period. Historical outcomes do not guarantee a result.',
            action: 'Review placements',
            href: section('placements'),
        },
    ];

    return <section id="college-decision-summary" aria-labelledby="college-decision-summary-title" className="min-w-0 rounded-panel border border-navy-100 bg-linear-to-br from-white via-white to-navy-50/70 p-4 shadow-card sm:p-5">
        <p className="text-xs font-bold uppercase tracking-[0.09em] text-navy-700">Your next steps</p>
        <h2 id="college-decision-summary-title" className="mt-1 font-display text-xl font-extrabold tracking-tight text-navy-900">Before you apply</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">Start with these four decisions. Source coverage here describes this listing, not the institution’s complete or current offerings.</p>
        <ol className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
            {cards.map((card, index) => {
                const Icon = card.icon;
                return <li key={card.title} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-3.5">
                    <div className="flex min-w-0 items-center gap-2">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                        <h3 className="min-w-0 break-words text-sm font-extrabold leading-snug text-navy-900"><span className="sr-only">Step {index + 1}: </span>{card.title}</h3>
                    </div>
                    <p className="mt-3 break-words text-xs font-bold leading-relaxed text-navy-700">{card.status}</p>
                    <p className="mt-1 flex-1 break-words text-xs leading-relaxed text-ink-soft">{card.detail}</p>
                    <div className="mt-3 space-y-1">
                        <Link href={card.href} className={actionClass}>{card.action}<ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Link>
                        {card.secondary ? <Link href={card.secondary.href} className="inline-flex min-h-11 items-center break-words px-1 text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">{card.secondary.action}</Link> : null}
                    </div>
                </li>;
            })}
        </ol>
        <Link href="/college-decision" className="mt-3 inline-flex min-h-11 max-w-full items-center gap-2 text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Compare your options in the decision worksheet <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Link>
    </section>;
}
