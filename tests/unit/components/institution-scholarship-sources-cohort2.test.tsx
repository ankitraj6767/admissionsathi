// @vitest-environment jsdom
import {describe,expect,it} from 'vitest';
import {screen,render} from '@testing-library/react';
import {InstitutionScholarshipSources} from '@/components/colleges/institution-scholarship-sources';
import manifest from '../../../data/verified/institution-scholarship-sources-2.json';
import {validateInstitutionScholarshipSourcesCohort2} from '@/lib/institution-scholarship-sources-cohort2';
const data=validateInstitutionScholarshipSourcesCohort2(manifest);
describe('expanded source-only aid section',()=>{
    it('renders dated NALSAR notice with source-specific deadline but no open-state or amount claim',()=>{
        render(<InstitutionScholarshipSources rows={data.rows.filter(r=>r.sourceId==='IR-L-N-18')}/>);
        expect(screen.getByText(/published submission deadline/)).toBeTruthy();
        expect(screen.getByText(/not establish your eligibility/)).toBeTruthy();
        expect(screen.getByRole('link',{name:/Nalsar University of Law/}).getAttribute('href')).toBe('https://nalsar.ac.in/news/nalsar-student-scholarships-2026-27/');
    });
    it('makes historical scope and aid versus scholarship distinction visible',()=>{
        const {rerender}=render(<InstitutionScholarshipSources rows={data.rows.filter(r=>r.sourceId==='IR-O-U-0345')}/>);
        expect(screen.getByText(/not a scholarship, fellowship or stipend scheme/)).toBeTruthy();
        rerender(<InstitutionScholarshipSources rows={data.rows.filter(r=>r.sourceId==='IR-E-U-0473')}/>);
        expect(screen.getByText(/historical\)/)).toBeTruthy();
        rerender(<InstitutionScholarshipSources rows={[]}/>);
        expect(screen.queryByText('Official institution financial aid references')).toBeNull();
    });
});
