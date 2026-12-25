import { z } from 'zod';
import { containsReviewContact } from '@/lib/review-privacy';
import { MODERATION_STATUSES } from '@/config/constants';

const ratingField = z.union([z.number(), z.string().trim().min(1)]).transform(Number).pipe(z.number().int().min(1, 'Select a rating').max(5));

export const reviewFormSchema = z.object({
    collegeId: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid college'),
    collegeSlug: z.string().min(1).max(160).regex(/^[a-z0-9][a-z0-9-]*$/),
    authorName: z.string().trim().max(120).optional(),
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    isAnonymous: z.boolean().default(false),
    courseName: z.string().max(160).optional().or(z.literal('')),
    passingYear: z.union([z.number(), z.string().trim().min(1)]).transform(Number).pipe(z.number().int().min(1980).max(2100)).or(z.literal('').transform(() => undefined)).optional(),
    title: z.string().trim().min(6, 'Add a short headline').max(200),
    reviewText: z
        .string()
        .trim()
        .min(40, 'Write at least 40 characters so the review is useful')
        .max(6000),
    pros: z.string().max(1500).optional().or(z.literal('')),
    cons: z.string().max(1500).optional().or(z.literal('')),
    ratings: z.object({
        overall: ratingField,
        placement: ratingField,
        faculty: ratingField,
        infrastructure: ratingField,
        campusLife: ratingField,
        valueForMoney: ratingField,
    }),
    consent: z.boolean().refine((v) => v, 'Please confirm the declaration'),
    website: z.string().max(200).optional().or(z.literal('')),
}).superRefine((review, ctx) => {
    if (!review.isAnonymous && (review.authorName?.length ?? 0) < 2) {
        ctx.addIssue({ code: 'custom', path: ['authorName'], message: 'Enter a public display name or choose anonymous' });
    }
    const publicFields = ['title', 'reviewText', 'pros', 'cons', ...(!review.isAnonymous ? ['authorName', 'courseName'] as const : [])] as const;
    for (const field of publicFields) {
        if (containsReviewContact(review[field])) ctx.addIssue({ code: 'custom', path: [field], message: 'Remove personal contact details, contact links and personal IDs from public text' });
    }
});

export type ReviewFormInput = z.infer<typeof reviewFormSchema>;
export type ReviewFormValues = z.input<typeof reviewFormSchema>;

export const moderateReviewSchema = z.object({
    id: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid review'),
    moderationStatus: z.enum(MODERATION_STATUSES),
    moderationNote: z.string().max(600).optional(),
    isFeatured: z.boolean().optional(),
}).refine(data => !data.isFeatured || data.moderationStatus === 'approved', { path: ['isFeatured'], message: 'Only approved reviews can be featured' });

export const RATING_FIELDS = [
    { key: 'overall', label: 'Overall experience' },
    { key: 'placement', label: 'Placements' },
    { key: 'faculty', label: 'Faculty' },
    { key: 'infrastructure', label: 'Infrastructure' },
    { key: 'campusLife', label: 'Campus life' },
    { key: 'valueForMoney', label: 'Value for money' },
] as const;
