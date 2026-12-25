// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import CollegeScholarshipsPage from '@/app/(public)/colleges/[slug]/scholarships/page';
import p1 from '../../../data/verified/programmes-1.json';
import { validateProgrammeReferences } from '@/lib/programme-reference-fallback';
const mocks=vi.hoisted(()=>({profile:{} as Record<string,unknown>,scholarships:[] as unknown[]}));
vi.mock('next/navigation',()=>({notFound:()=>{throw new Error('not found');},useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:async()=>({college:mocks.profile})}));
vi.mock('@/services/finance.service',()=>({listScholarshipsForCollege:async()=>mocks.scholarships}));
const source=validateProgrammeReferences([p1])[0]!;
beforeEach(()=>{
    mocks.profile={_id:'college',slug:'iit-madras',name:source.institutionName,cityName:source.city,stateName:source.state,
        status:'published',isDeleted:false,contact:{website:source.officialWebsite},dataSourceNote:'Reviewed ('+source.sourceId+'): '+source.rankingSource+'.',
        scholarshipsHtml:'<p>Editor-recorded institutional information</p>'};
    mocks.scholarships=[{_id:'real-catalogue-row',slug:'reviewed-scheme',name:'Existing catalogue scholarship',provider:'Recorded agency',benefitType:'Recorded benefit'}];
});
describe('institution scholarship sources public page',()=>{
    it('preserves editor HTML and catalogue schemes alongside direct institution references',async()=>{
        render(await CollegeScholarshipsPage({params:Promise.resolve({slug:'iit-madras'})}));
        expect(screen.getByText('Editor-recorded institutional information')).toBeTruthy();
        expect(screen.getByText('Existing catalogue scholarship')).toBeTruthy();
        expect(screen.getByRole('heading',{name:'Official institution financial aid references'})).toBeTruthy();
        expect(screen.getByRole('link',{name:/Open official information for Indian Institute of Technology Madras/}).getAttribute('href')).toBe('https://www.iitm.ac.in/academics/academic-services/scholarships-and-financial-assistance');
        expect(screen.getByRole('heading',{name:'Scholarships to explore'})).toBeTruthy();
        expect(screen.queryByRole('heading',{name:'Scholarships you can apply for'})).toBeNull();
    });
    it('withholds institution reference when identity is not verified, without suppressing stored content',async()=>{
        mocks.profile.dataSourceNote='Not a verified NIRF identity';
        render(await CollegeScholarshipsPage({params:Promise.resolve({slug:'iit-madras'})}));
        expect(screen.queryByRole('heading',{name:'Official institution financial aid references'})).toBeNull();
        expect(screen.getByText('Editor-recorded institutional information')).toBeTruthy();
        expect(screen.getByText('Existing catalogue scholarship')).toBeTruthy();
    });
    it('still offers the exact official source when the broad catalogue has no listings',async()=>{
        mocks.scholarships=[];
        render(await CollegeScholarshipsPage({params:Promise.resolve({slug:'iit-madras'})}));
        expect(screen.getByText('No catalogue scholarship listings available')).toBeTruthy();
        expect(screen.getByRole('heading',{name:'Official institution financial aid references'})).toBeTruthy();
    });
});
