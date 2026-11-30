/** Exact fingerprints from the old sample-review seeder, never student content. */
export const DEMO_REVIEW_TEMPLATES = [
    {
        authorName: 'Rohit S.',
        title: 'Strong faculty support and active placement cell',
        text: 'The teaching staff is approachable and the placement cell starts preparation from the pre-final year. Labs are well maintained and the library subscription list is genuinely useful for projects.',
        pros: 'Faculty support, placement preparation, lab infrastructure',
        cons: 'Hostel mess menu could be more varied',
        rating: 4.5,
    },
    {
        authorName: 'Anjali M.',
        title: 'Good academics, campus life could improve',
        text: 'Academics are rigorous and the curriculum is updated regularly. Clubs exist but need more student-led initiative. Overall a solid choice for the fee you pay.',
        pros: 'Updated curriculum, transparent evaluation',
        cons: 'Limited club activity, crowded canteen at peak hours',
        rating: 4.0,
    },
    {
        authorName: 'Faizan K.',
        title: 'Value for money for a private institute',
        text: 'Fees are reasonable compared to peers in the city and the placement percentage is consistent. Faculty availability during project work is the biggest positive.',
        pros: 'Reasonable fee, consistent placements',
        cons: 'Sports facilities are basic',
        rating: 4.2,
    },
] as const;

/** Mongo null equality intentionally matches both absent and explicitly null fields.
 * Preserve any actual submitting account or email, even if its text matches an example.
 */
export function demoReviewExclusions() {
    return DEMO_REVIEW_TEMPLATES.map(({ authorName, title, text, rating }) => ({
        authorName,
        title,
        reviewText: text,
        'ratings.overall': rating,
        user: null,
        email: null,
    }));
}
