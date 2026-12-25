import type { CollegeDoc } from '@/db/models/college.model';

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
    rating: number;
    ratingCount: number;
    nirfRank?: number;
    nirfCategoryRank?: number;
    nirfCategoryName?: string;
    nirfYear?: number;
    averagePackage?: number;
    placementPercentage?: number;
    isFeatured?: boolean;
    isVerified?: boolean;
}

export function toCollegeCard(college: CollegeDoc): CollegeCardData {
    return {
        id: String(college._id),
        name: college.name,
        shortName: college.shortName,
        slug: college.slug,
        logoUrl: college.logo?.url,
        cityName: college.cityName,
        stateName: college.stateName,
        ownership: college.ownership,
        establishedYear: college.establishedYear,
        approvals: college.approvals ?? [],
        accreditation: college.accreditation ?? [],
        feeMin: college.feeRange?.min,
        feeCurrency: college.feeRange?.currency,
        rating: college.rating?.overall ?? 0,
        ratingCount: college.rating?.count ?? 0,
        nirfRank: college.ranking?.nirfOverall,
        nirfCategoryRank: college.ranking?.nirfCategory,
        nirfCategoryName: college.ranking?.nirfCategoryName,
        nirfYear: college.ranking?.year,
        averagePackage: college.placement?.averagePackage,
        placementPercentage: college.placement?.placementPercentage,
        isFeatured: college.isFeatured,
        isVerified: college.isVerified,
    };
}

// Keep repeated card markup out of the RSC payload while retaining server-rendered HTML.
export { CollegeCard } from './college-card-view';
