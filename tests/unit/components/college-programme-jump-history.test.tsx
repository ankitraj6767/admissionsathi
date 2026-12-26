/** @vitest-environment jsdom */
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import p1 from '../../../data/verified/programmes-1.json';
import { validateProgrammeReferences } from '@/lib/programme-reference-fallback';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';

const mocks = vi.hoisted(() => ({ courses: [] as unknown[], profile: {} as Record<string,unknown>, exists: vi.fn() }));
vi.mock('next/navigation', () => ({ notFound: () => { throw Error('not found'); }, useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }), usePathname: () => '/colleges/exact-college/courses' }));
vi.mock('next/link', () => ({ default: ({prefetch,...props}:ComponentProps<'a'>&{prefetch?:boolean|'auto'}) => <a {...props} data-next-prefetch={String(prefetch)} /> }));
vi.mock('@/services/college.service', () => ({ getCollegeDetail: async () => ({ college: mocks.profile }), getCollegeDetailCourses: async () => mocks.courses, checkCollegeProgrammeRelations: mocks.exists }));
const source = validateProgrammeReferences([p1])[0]!;
beforeEach(() => {
    mocks.courses = []; mocks.exists.mockReset(); mocks.exists.mockResolvedValue(false);
    mocks.profile = { _id:'verified-college-id',slug:'exact-college',name:source.institutionName,cityName:source.city,stateName:source.state,
        status:'published',isDeleted:false,courses:[],contact:{website:source.officialWebsite},dataSourceNote:'Source ('+source.sourceId+'): '+source.rankingSource+'. Reviewed.' };
});
function assertColdJump(link:HTMLElement,href:string) {
    expect(link).toHaveAttribute('href',href);expect(link).toHaveAttribute('data-next-prefetch','false');
    fireEvent.focus(link);fireEvent.touchStart(link);expect(link).toHaveAttribute('data-next-prefetch','false');
}
describe('college programme evidence jump history',()=>{
    it('uses Next-managed exact source-reference anchors with speculation disabled',async()=>{
        render(await CollegeCoursesPage({params:Promise.resolve({slug:'exact-college'})}));
        const nav=screen.getByRole('navigation',{name:'Programme evidence sections'});
        assertColdJump(within(nav).getByRole('link',{name:'Official programme references'}),'#programme-references');
        assertColdJump(screen.getByRole('link',{name:/Explore official programme references/}),'#programme-references');
        assertColdJump(within(nav).getByRole('link',{name:'Curriculum sources'}),'#programme-curriculum');
    });
    it('preserves exact record and numbered level destinations for active programme rows',async()=>{
        mocks.courses=[{_id:'one',courseName:'Fixture undergraduate',level:'Undergraduate'},{_id:'two',courseName:'Fixture postgraduate',level:'Postgraduate'}];
        const {container}=render(await CollegeCoursesPage({params:Promise.resolve({slug:'exact-college'})}));
        const nav=screen.getByRole('navigation',{name:'Programme evidence sections'});assertColdJump(within(nav).getByRole('link',{name:'Programme records'}),'#programme-records');expect(container.querySelector('#programme-records')).not.toBeNull();
        const levels=screen.getByRole('navigation',{name:'Programme levels'});const links=within(levels).getAllByRole('link');expect(links).toHaveLength(2);links.forEach((link,index)=>{assertColdJump(link,'#programme-level-'+index);expect(container.querySelector('#programme-level-'+index)).not.toBeNull()});
    });
});
