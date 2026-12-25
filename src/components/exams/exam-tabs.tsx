import { EXAM_SECTIONS } from '@/config/exam-sections';
import { GuideSectionsNav } from '@/components/shared/guide-sections-nav';

export function ExamTabs({ base }: { base: string }) {
    return <GuideSectionsNav label="Exam sections" links={EXAM_SECTIONS.map((section) => ({
        label: section.label,
        href: section.segment ? `${base}/${section.segment}` : base,
    }))} />;
}
