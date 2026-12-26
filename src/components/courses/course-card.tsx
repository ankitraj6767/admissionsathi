import type { CourseDirectoryDoc } from '@/services/course.service';

export interface CourseCardData {
    id: string;
    name: string;
    slug: string;
    categoryName: string;
    level: string;
    durationLabel: string;
    feeMin?: number;
    feeCurrency?: string;
    collegeCount?: number;
    degreeFamilyMatch?: CourseDirectoryDoc['degreeFamilyMatch'];
    icon?: string;
    themeColor?: string;
    isFeatured?: boolean;
}

export function toCourseCard(course: CourseDirectoryDoc): CourseCardData {
    return {
        id: String(course._id),
        name: course.name,
        slug: course.slug,
        categoryName: course.categoryName,
        level: course.level,
        durationLabel: course.durationLabel,
        feeMin: course.averageFee?.min,
        feeCurrency: course.averageFee?.currency,
        collegeCount: course.collegeCount,
        degreeFamilyMatch:course.degreeFamilyMatch,
        icon: course.icon,
        themeColor: course.themeColor,
        isFeatured: course.isFeatured,
    };
}

// Send only card values in the server component stream, retaining complete HTML.
export { CourseCard } from './course-card-view';
