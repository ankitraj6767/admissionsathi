import type { Metadata } from 'next';
import { PageHeader } from '@/components/shared/page-header';
import { OfficialExamResourceDirectory } from '@/components/exams/official-exam-resource-directory';
import { OFFICIAL_EXAM_RESOURCES_REVIEWED_ON } from '@/config/official-exam-resources';
import { buildMetadata } from '@/lib/seo/metadata';
import { JsonLd, buildBreadcrumbJsonLd } from '@/lib/seo/json-ld';

export const metadata: Metadata = buildMetadata({
    title: 'Official exam preparation resources | Syllabi, past papers and mock links',
    description: 'Filter official examination resources by exam cycle and type. Find source-linked syllabi, published past-paper indexes, exam formats and organiser mock materials.',
    path: '/official-exam-resources',
});

const breadcrumbs = [{ label: 'Home', href: '/' }, { label: 'Official exam resources', href: '/official-exam-resources' }];

export default function OfficialExamResourcesPage() {
    return (
        <>
            <JsonLd data={buildBreadcrumbJsonLd(breadcrumbs)} />
            <PageHeader
                eyebrow="Exam preparation"
                title="Study from official sources"
                description="Find issuer-published syllabi, exam formats, question-paper indexes and mock links. Select the exact exam and cycle, then verify the latest official notices."
                breadcrumbs={breadcrumbs}
            />
            <div className="shell space-y-5 py-7">
                <aside aria-labelledby="official-resource-policy" className="rounded-2xl border border-line bg-white p-5 shadow-card">
                    <h2 id="official-resource-policy" className="font-extrabold text-ink">Verified links, not copied test content</h2>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                        Source pages reviewed <time dateTime={OFFICIAL_EXAM_RESOURCES_REVIEWED_ON}>26 December 2026</time>. This directory links to official issuers; it does not host their question papers or create mock exams. A listed source may require navigating an archive, following the issuer’s link or checking for publication. Availability can change and not every individual file or linked practice interface has been tested. Free access, costs and sign-in requirements are not verified; check each issuer’s terms.
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">Historical material is not a confirmed current syllabus or pattern. For exams named by admission cycle, the examination may already have occurred in the previous calendar year.</p>
                </aside>
                <OfficialExamResourceDirectory />
            </div>
        </>
    );
}
