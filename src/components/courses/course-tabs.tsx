import { GuideSectionsNav } from '@/components/shared/guide-sections-nav';

export function CourseTabs({ slug }: { slug: string }) {
    const base = `/courses/${slug}`;
    return <GuideSectionsNav label="Course sections" links={[
        { label: 'Overview', href: base },
        { label: 'Colleges', href: `/colleges/course/${slug}` },
        { label: 'Admission', href: `${base}/admission` },
        { label: 'Fees', href: `${base}/fees` },
        { label: 'Specialisations', href: `${base}/specializations` },
        { label: 'Syllabus', href: `${base}/syllabus` },
        { label: 'Career', href: `${base}/career` },
    ]} />;
}
