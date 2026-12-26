import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { EducationCostPlanner } from '@/components/finance/education-cost-planner';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

const breadcrumb = [{ label: 'Home', href: '/' }, { label: 'Education funding', href: '/education-funding' }, { label: 'Education cost planner', href: '/education-cost-planner' }];
export const metadata: Metadata = buildMetadata({
    title: 'Education Cost Planner | Total study costs and funding gaps',
    description: 'Build a manual year-by-year education budget from tuition, hostel, living costs and confirmed aid. Private browser-only calculator, no inferred fees or lender offers.',
    path: '/education-cost-planner',
});

export default function EducationCostPlannerPage() {
    return <>
        <JsonLd data={buildBreadcrumbJsonLd(breadcrumb)} />
        <PageHeader eyebrow="Student finance · private local tool" title="Plan the full cost of your education"
            description="Write down each study year’s actual fee notices and your own costs. Separate confirmed funding from unknown amounts and understand the remaining cost to investigate."
            breadcrumbs={breadcrumb} />
        <div className="shell min-w-0 py-6 md:py-8"><EducationCostPlanner /></div>
    </>;
}
