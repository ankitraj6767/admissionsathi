import { collegeProfileImage } from '@/lib/media/college-gallery-source';
import type { DirectoryCollegeDoc } from '@/services/college.service';
import type { CollegeDoc } from '@/db/models/college.model';
import type { CourseDirectoryEvidence } from '@/db/repositories/course-directory-membership.repository';

export interface CollegeCardData {
    id: string;
    name: string;
    shortName?: string;
    slug: string;
    logoUrl?: string;
    cityName: string;
    stateName: string;
    ownership: string;
    establishedYear?: number;
    approvals: string[];
    accreditation: string[];
    feeMin?: number;
    feeCurrency?: string;
    rating?: number;
    ratingCount?: number;
    reviewStatus?: 'approved' | 'unavailable';
    nirfRank?: number;
    nirfCategoryRank?: number;
    nirfCategoryName?: string;
    nirfYear?: number;
    averagePackage?: number;
    placementPercentage?: number;
    placementYear?: number;
    isFeatured?: boolean;
    isVerified?: boolean;
    courseDirectoryEvidence?: CourseDirectoryEvidence;
}

export function toCollegeCard(college: CollegeDoc & Partial<Pick<DirectoryCollegeDoc, 'directoryReview' | 'courseDirectoryEvidence'>>): CollegeCardData {
    return {
        id: String(college._id),
        name: college.name,
        shortName: college.shortName,
        slug: college.slug,
        logoUrl: collegeProfileImage(college, 'logo') ?? undefined,
        cityName: college.cityName,
        stateName: college.stateName,
        ownership: college.ownership,
        establishedYear: college.establishedYear,
        approvals: college.approvals ?? [],
        accreditation: college.accreditation ?? [],
        feeMin: college.feeRange?.min,
        feeCurrency: college.feeRange?.currency,
        rating: college.directoryReview?.average ?? undefined,
        ratingCount: college.directoryReview?.count,
        reviewStatus: college.directoryReview ? 'approved' : 'unavailable',
        nirfRank: college.ranking?.nirfOverall,
        nirfCategoryRank: college.ranking?.nirfCategory,
        nirfCategoryName: college.ranking?.nirfCategoryName,
        nirfYear: college.ranking?.year,
        averagePackage: college.placement?.averagePackage,
        placementPercentage: college.placement?.placementPercentage,
        placementYear: college.placement?.year,
        isFeatured: college.isFeatured,
        isVerified: college.isVerified,
        courseDirectoryEvidence: college.courseDirectoryEvidence,
    };
}

// Keep repeated card markup out of the RSC payload while retaining server-rendered HTML.
export { CollegeCard } from './college-card-view';
