// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe,expect,it } from 'vitest';
import { CourseCollegeOption } from '@/components/courses/course-college-option';
import type { CourseCollegeFeeOption } from '@/db/repositories/college.repository';
const base={_id:'programme',college:'college',collegeName:'Institution',collegeSlug:'institution',courseName:'Programme',status:'active',feeScheduleCount:0,durationLabel:'4 years',provenance:{sourceId:'IR-E-U-0456',programmeSourceUrl:'https://iitm.ac.in/programme',admissionsUrl:'https://josaa.nic.in/notice',retrievedOn:'2026-12-24'}} as unknown as CourseCollegeFeeOption;
describe('public programme evidence display',()=>{
    it('does not render unsafe source tokens or invalid checked dates, retains recognized safe links',()=>{
        const {rerender}=render(<CourseCollegeOption row={base}/>);
        expect(screen.getByRole('link',{name:/Recorded programme source/})).toHaveAttribute('href',base.provenance?.programmeSourceUrl);
        expect(screen.getByRole('link',{name:/Recorded admissions source/})).toHaveAttribute('href',base.provenance?.admissionsUrl);
        expect(screen.getByText(/Source reviewed/)).toBeInTheDocument();
        rerender(<CourseCollegeOption row={{...base,provenance:{...base.provenance!,programmeSourceUrl:'https://iitm.ac.in?token=secret',admissionsUrl:'https://unrelated.edu/notice',retrievedOn:'2026-12-24'}}}/>);
        expect(screen.queryByRole('link',{name:/Recorded programme source|Recorded admissions source/})).toBeNull();
        expect(screen.queryByText(/Source reviewed/)).toBeNull();
        rerender(<CourseCollegeOption row={{...base,provenance:{...base.provenance!,retrievedOn:'2026-02-30'}}}/>);
        expect(screen.getByRole('link',{name:/Recorded programme source/})).toBeInTheDocument();
        expect(screen.queryByText(/Source reviewed/)).toBeNull();
    });
});
