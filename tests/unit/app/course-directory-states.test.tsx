import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach,describe,expect,it,vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import Courses from '@/app/(public)/filtered/courses/page';
import CoursesByLevel from '@/app/(public)/filtered/courses/level/[slug]/page';
const mocks=vi.hoisted(()=>({resolve:vi.fn(),search:vi.fn(),categories:vi.fn(),groups:vi.fn()}));
vi.mock('@/services/course.service',()=>({resolveCourseFilters:mocks.resolve,searchCourses:mocks.search,getCourseCategoryOptions:mocks.categories,buildCourseFilterGroups:mocks.groups,COURSE_SORTS:[]}));
vi.mock('@/db/repositories/course.repository',()=>({listCourseCategories:mocks.categories}));
vi.mock('@/components/shared/filter-panel',()=>({FilterPanel:()=>null}));
vi.mock('@/components/shared/sort-select',()=>({SortSelect:()=>null}));
vi.mock('@/components/search/search-box',()=>({SearchBox:()=>null}));
vi.mock('@/components/courses/course-stream-shortcuts',()=>({CourseStreamShortcuts:()=>null}));
vi.mock('@/components/courses/course-card',()=>({CourseCard:()=>null,toCourseCard:(row:unknown)=>row}));
vi.mock('next/navigation',()=>({usePathname:()=>'/courses',notFound:()=>{throw Error('missing');},useRouter:()=>({prefetch:vi.fn()})}));
const empty={items:[],total:0,page:1,pageSize:12,totalPages:1};
beforeEach(()=>{mocks.resolve.mockReset().mockResolvedValue({page:1,pageSize:12});mocks.search.mockReset().mockResolvedValue(empty);mocks.categories.mockResolvedValue([]);mocks.groups.mockResolvedValue([]);});
describe('main and level course directory recovery',()=>{
    it('offers separately labelled official course sources without changing published result counts',async()=>{
        const html=renderToStaticMarkup(await Courses({searchParams:Promise.resolve({})}));
        for(const route of ['/official-medical-pg-programmes','/official-technical-course-nomenclature','/official-allied-health-degree-nomenclature','/official-historical-degree-nomenclature','/official-online-distance-programmes','/official-distance-programme-prospectus','/official-bhu-pg-programmes','/official-jnu-pg-programmes','/official-du-pg-programmes','/official-jmi-pg-programmes','/official-uoh-pg-programmes','/official-uoh-integrated-programmes','/official-curaj-pg-programmes','/official-sikkim-pg-programmes','/official-jammu-pg-programmes','/official-cup-pg-programmes','/official-cuk-one-year-pg-programmes','/iit-jam-historical-ranks'])expect(html).toContain('href="'+route+'"');
        expect(html).toContain('Official course source catalogues');
        expect(html).toContain('published courses match');
        expect(html).toContain('101 distinct course IDs and 116 exact institute/course/paper combinations');
        expect(html).toContain('not published course profiles or verified current offerings');
        expect(html).toContain('>0</span> published courses match');
        expect(html.match(/href="\/iit-jam-historical-ranks"/g)).toHaveLength(1);
        expect(html.match(/href="\/official-bhu-pg-programmes"/g)).toHaveLength(1);
        expect(html.match(/href="\/official-jnu-pg-programmes"/g)).toHaveLength(1);
        expect(html.match(/href="\/official-du-pg-programmes"/g)).toHaveLength(1);
        expect(html.match(/href="\/official-jmi-pg-programmes"/g)).toHaveLength(1);
        expect(html.match(/href="\/official-uoh-pg-programmes"/g)).toHaveLength(1);
        expect(mocks.search).toHaveBeenCalledTimes(1);
        expect(html.match(/Jump to filters &amp; results/g)).toHaveLength(1);
        expect(html).toContain('id="courses-directory-controls"');
    });
    it('distinguishes unavailable selected filters, narrow removal preserving keyword and zero fee',async()=>{
        mocks.resolve.mockResolvedValue({page:1,pageSize:12,unresolvedFilters:['exam']});
        const html=renderToStaticMarkup(await Courses({searchParams:Promise.resolve({q:'MBA',exam:'unknown',feeMax:'0',sort:'name-asc'})}));
        expect(html).toContain('Some course filter selections are unavailable');
        expect(html).toContain('href="/courses?q=MBA&amp;feeMax=0&amp;sort=name-asc"');
        expect(html).not.toContain('No courses match these filters');
    });
    it('does not treat a handled read failure as no courses',async()=>{
        mocks.search.mockImplementation(async()=>{markReadFailure();return empty;});
        const html=renderToStaticMarkup(await Courses({searchParams:Promise.resolve({q:'MBA'})}));
        expect(html).toContain('Course catalogue could not be fully searched');
        expect(html).not.toContain('No courses match these filters');
    });
    it('offers only one first-page recovery and preserves page context on level routes',async()=>{
        mocks.search.mockResolvedValue({...empty,total:18,totalPages:2,page:90});
        const html=renderToStaticMarkup(await CoursesByLevel({params:Promise.resolve({slug:'postgraduate'}),searchParams:Promise.resolve({q:'physics',exam:'gate',page:'90'})}));
        expect(html).toContain('This results page is no longer available');
        expect(html.match(/>First page</g)).toHaveLength(1);
        expect(html).toContain('href="/courses/level/postgraduate?q=physics&amp;exam=gate"');
        expect(mocks.resolve).toHaveBeenCalledWith({q:'physics',exam:'gate',page:'90'},{level:'Postgraduate'});
    });
});
