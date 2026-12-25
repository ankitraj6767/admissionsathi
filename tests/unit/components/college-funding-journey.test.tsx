// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CollegeFeesPage from '@/app/(public)/colleges/[slug]/fees/page';
import { CollegeFeeTable } from '@/components/colleges/college-fee-table';
import { CollegeFundingJourney } from '@/components/colleges/college-funding-journey';

vi.mock('next/navigation', () => ({
    notFound: () => { throw new Error('missing'); },
    useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));
vi.mock('@/services/college.service', () => ({
    getCollegeDetail: async () => ({ college: { _id: 'college', slug:'fixture', name:'Example college', feeRange:{min:1234.56,max:2345.67,currency:'USD'}, hostelFeeRange:{min:0} } }),
    getCollegeDetailCourses: async () => [],
    checkCollegeProgrammeRelations: async () => false,
}));
describe('college funding journey', () => {
    it('keeps exact explicit college currency and zero hostel amount without pre-filling a loan', async () => {
        render(await CollegeFeesPage({ params: Promise.resolve({ slug: 'fixture' }) }));
        expect(screen.getByText(/US\$1,234.56|\$1,234.56/)).toBeInTheDocument();
        expect(screen.getByText('₹0')).toBeInTheDocument();
        const nav = screen.getByRole('navigation', { name: 'College funding next steps' });
        expect(within(nav).getByRole('link',{name:/Review institution financial aid/})).toHaveAttribute('href','/colleges/fixture/scholarships');
        expect(within(nav).getByRole('link',{name:/Find official scholarships/})).toHaveAttribute('href','/scholarship-finder');
        expect(within(nav).getByRole('link',{name:/Official education funding/})).toHaveAttribute('href','/education-funding');
        expect(within(nav).getByRole('link',{name:/Model monthly repayment/})).toHaveAttribute('href','/education-loans/calculator');
        expect(within(nav).getByRole('link',{name:/Compare lender information/})).toHaveAttribute('href','/education-loans/compare');
    });
    it('renders responsive semantic recorded fee cards with zero distinct from missing or invalid, no overlapping amount total', () => {
        const {container}=render(<CollegeFeeTable courses={[{id:'1',courseName:'Example programme',durationLabel:'',annualFee:0,totalFee:123456.75,hostelFee:undefined},{id:'2',courseName:'Other programme',durationLabel:'4 years',hostelFee:-1}]}/>);
        const programmes=screen.getByRole('list',{name:'Recorded programme fees'});
        expect(within(programmes).getByText('₹0')).toBeInTheDocument();
        expect(within(programmes).getByText('₹1,23,456.75')).toBeInTheDocument();
        expect(within(programmes).getAllByText('Not recorded')).toHaveLength(4);
        expect(within(programmes).getByText('Duration not recorded')).toBeInTheDocument();
        expect(container.querySelector('table')).toBeNull();
    });
    it('has no personalised approval or inferred borrowing amount in shared funding navigation', () => {
        render(<CollegeFundingJourney collegeSlug="fixture" section="scholarships"/>);
        expect(screen.getByRole('link',{name:/Check institution fee schedules/})).toHaveAttribute('href','/colleges/fixture/fees');
        expect(screen.getByText(/No recorded fee or unconfirmed scholarship is automatically used/)).toBeInTheDocument();
        expect(screen.queryByRole('link',{name:/Apply for loan/})).not.toBeInTheDocument();
    });
});
