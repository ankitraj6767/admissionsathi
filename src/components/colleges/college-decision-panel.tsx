import { ArrowRight, CalendarCheck, GraduationCap, IndianRupee, TrendingUp } from 'lucide-react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { DecisionJourney } from '@/components/shared/decision-journey';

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

    return <DecisionJourney
        id="college-decision-summary"
        eyebrow="Your next steps"
        title="Before you apply"
        description="Start with these four decisions. Source coverage here describes this listing, not the institution’s complete or current offerings."
        steps={cards}
        footer={<Link href="/college-decision" className="inline-flex min-h-11 max-w-full items-center gap-2 py-2 text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Compare your options in the decision worksheet <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" /></Link>}
    />;
}
