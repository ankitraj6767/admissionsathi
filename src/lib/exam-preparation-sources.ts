import { OFFICIAL_EXAM_RESOURCES, type ExamResource, type ExamResourceKind } from '@/config/official-exam-resources';

export type ExamPreparationSection = 'syllabus' | 'pattern' | 'papers';
export function isExamPreparationSection(section: string): section is ExamPreparationSection {
    return section === 'syllabus' || section === 'pattern' || section === 'papers';
}
export function examPreparationSources(slug: string, examYear: number | undefined, section: ExamPreparationSection) {
    const kinds: readonly ExamResourceKind[] = section === 'papers' ? ['papers', 'mock'] : [section];
    const knownYear = typeof examYear === 'number' && Number.isInteger(examYear) && examYear >= 1900 && examYear <= 2100;
    const rows = OFFICIAL_EXAM_RESOURCES.filter(row => row.exam === slug && kinds.includes(row.kind));
    const cycle: ExamResource[] = [], earlier: ExamResource[] = [], other: ExamResource[] = [];
    for (const row of rows) {
        if (!knownYear) other.push(row);
        else if (row.yearFrom <= examYear! && row.yearTo >= examYear!) cycle.push(row);
        else if (row.yearTo < examYear!) earlier.push(row);
        // Later editions do not establish the requirements for an earlier exam.
    }
    return { cycle, earlier, other };
}
