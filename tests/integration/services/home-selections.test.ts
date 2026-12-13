import { describe, expect, it, vi } from 'vitest';
import { Counsellor } from '@/db/models/counselling.model';
import { Scholarship } from '@/db/models/finance.model';
import { getHomeCounsellors, getHomeScholarships } from '@/services/home-data.service';

vi.mock('next/cache', () => ({ unstable_cache: <T>(load: T) => load }));

describe('editor-selected homepage rows', () => {
    it('loads each panel once and applies eligibility and editorial order before the limit', async () => {
        const slugs = ['alpha', 'beta', 'hidden', 'expired'];
        await Counsellor.collection.insertMany(slugs.map((slug) => ({
            slug, status: slug === 'hidden' ? 'inactive' : 'active',
        })));
        await Scholarship.collection.insertMany(slugs.map((slug) => ({
            slug, name: slug, provider: 'Test', status: slug === 'hidden' ? 'draft' : 'published',
            applicationDeadline: new Date(slug === 'expired' ? '2020-01-01' : '2099-01-01'),
        })));
        const counsellors = vi.spyOn(Counsellor, 'find');
        const scholarships = vi.spyOn(Scholarship, 'find');
        try {
            const selection = ['missing', 'hidden', ' BETA ', 'alpha', 'beta', 'alpha'];
            const people = await getHomeCounsellors({ slugs: selection, limit: 3 });
            const grants = await getHomeScholarships({ slugs: ['expired', ...selection], limit: 3 });
            expect(people.map((row) => row.slug)).toEqual(['beta', 'alpha', 'beta']);
            expect(grants.map((row) => row.slug)).toEqual(['beta', 'alpha', 'beta']);
            expect(counsellors).toHaveBeenCalledTimes(1);
            expect(scholarships).toHaveBeenCalledTimes(1);
        } finally {
            counsellors.mockRestore();
            scholarships.mockRestore();
        }
    });
});
