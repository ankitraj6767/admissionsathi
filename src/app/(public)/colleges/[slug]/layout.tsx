import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { CollegeHero } from '@/components/colleges/college-hero';
import { CollegeTabs } from '@/components/colleges/college-tabs';
import { CardSkeleton, Skeleton } from '@/components/ui/primitives';
import { getCollegeDetail } from '@/services/college.service';
import { ViewCountTracker } from '@/components/analytics/view-count-tracker';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd, buildCollegeJsonLd } from '@/lib/seo/json-ld';
import { getLayoutSettings } from '@/services/public-layout.service';
import { comparisonSourceStatus } from '@/lib/college-comparison';
import { readString } from '@/services/settings.service';
import { safeCollegePhone, safeCollegeWebsite } from '@/lib/college-contact-safety';
import { collegeProfileImage } from '@/lib/media/college-gallery-source';

interface LayoutProps {
    children: React.ReactNode;
    params: Promise<{ slug: string }>;
}

/** Placeholder for the tab panel while its data resolves. */
function CollegeTabFallback() {
    return (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]" aria-busy="true">
            <div className="space-y-4">
                <CardSkeleton lines={6} />
                <CardSkeleton lines={4} />
            </div>
            <div className="space-y-4">
                <Skeleton className="h-40 w-full rounded-[18px]" />
                <Skeleton className="h-56 w-full rounded-[18px]" />
            </div>
        </div>
    );
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slug: string }>;
}): Promise<Metadata> {
    const { slug } = await params;
    const detail = await getCollegeDetail(slug);
    if (!detail || 'redirectTo' in detail) {
        return buildMetadata({ title: 'College not found', path: `/colleges/${slug}`, noIndex: true });
    }

    const { college } = detail;
    return buildMetadata({
        title:
            college.seo?.title ??
            `${college.name}, ${college.cityName} — Courses, Fees, Placements & Admission`,
        description:
            college.seo?.description ??
            `${college.name} in ${college.cityName}: courses, fee structure, admission process, cut-offs, placements, facilities and student reviews.`,
        path: `/colleges/${college.slug}`,
        ogImage: collegeProfileImage(college, 'banner') ?? collegeProfileImage(college, 'logo') ?? undefined,
        noIndex: college.seo?.noIndex || comparisonSourceStatus(college.isVerified, college.dataSourceNote) === 'demonstration',
        noFollow: college.seo?.noFollow,
    });
}

export default async function CollegeLayout({ children, params }: LayoutProps) {
    const { slug } = await params;
    const [detail, settings] = await Promise.all([getCollegeDetail(slug), getLayoutSettings()]);

    if (!detail) notFound();
    if ('redirectTo' in detail) redirect(`/colleges/${detail.redirectTo}`);

    const { college } = detail;

    const demonstration = comparisonSourceStatus(college.isVerified, college.dataSourceNote) === 'demonstration';

    return (
        <div data-college-profile className="min-w-0">
            <ViewCountTracker entity="college" id={String(college._id)} slug={college.slug} />
            <JsonLd
                data={[
                    ...(!demonstration ? [buildCollegeJsonLd({
                        name: college.name,
                        slug: college.slug,
                        description: college.description,
                        logoUrl: collegeProfileImage(college, 'logo') ?? undefined,
                        cityName: college.cityName,
                        stateName: college.stateName,
                        address: college.address,
                        phone: safeCollegePhone(college.contact?.phone)?.display,
                        website: safeCollegeWebsite(college.contact?.website)??undefined,
                        foundingDate: college.establishedYear,
                        rating: college.rating,
                        // getCollegeDetail replaces catalogue ratings with public approved-review aggregation.
                        ratingSource: 'approved-reviews',
                    })] : []),
                    buildBreadcrumbJsonLd([
                        { label: 'Home', href: '/' },
                        { label: 'Colleges', href: '/colleges' },
                        { label: college.name, href: `/colleges/${college.slug}` },
                    ]),
                ]}
            />

            <CollegeHero college={college} />
            <CollegeTabs base={`/colleges/${college.slug}`} />

            {/*
              An explicit boundary rather than a `loading.tsx`, and placed here on
              purpose: this is *after* the `notFound()`/`redirect()` decision above,
              so the 404 status for an unknown slug is still committed correctly. A
              `loading.tsx` on this segment would flush a 200 first and turn every
              unknown college URL into a soft 404 — see "Route loading states and
              404 correctness" in docs/architecture.md.

              What it buys: the hero paints as soon as the college resolves, and
              switching tabs swaps only the panel below it.
            */}
            <div id="college-section-content" tabIndex={-1} className="shell scroll-mt-[var(--college-profile-anchor-margin,112px)] py-6 [&_section[id]]:scroll-mt-[var(--college-profile-anchor-margin,112px)]">
                <Suspense fallback={<CollegeTabFallback />}>{children}</Suspense>
            </div>

            <div className="shell pb-8">
                <p className="rounded-[10px] border border-line bg-white px-3 py-2 text-[11px] text-ink-soft">
                    {readString(
                        settings,
                        'legal.dataNotice',
                        'Figures are collected from public sources and may change. Confirm with the institute.',
                    )}
                </p>
            </div>
        </div>
    );
}

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('college');
}
