import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach,describe,expect,it,vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import Exams from '@/app/(public)/filtered/exams/page';
import ExamsByCategory from '@/app/(public)/filtered/exams/category/[slug]/page';
const mocks=vi.hoisted(()=>({resolve:vi.fn(),search:vi.fn(),groups:vi.fn()}));
vi.mock('@/services/exam.service',()=>({resolveExamFilters:mocks.resolve,searchExams:mocks.search,buildExamFilterGroups:mocks.groups,EXAM_SORTS:[]}));
vi.mock('@/components/shared/filter-panel',()=>({FilterPanel:()=>null}));
vi.mock('@/components/shared/sort-select',()=>({SortSelect:()=>null}));
vi.mock('@/components/search/search-box',()=>({SearchBox:()=>null}));
vi.mock('next/navigation',()=>({usePathname:()=>'/exams',notFound:()=>{throw Error('missing');},useRouter:()=>({prefetch:vi.fn()})}));
const empty={items:[],total:0,page:1,pageSize:12,totalPages:1};
beforeEach(()=>{mocks.resolve.mockReset().mockResolvedValue({page:1,pageSize:12});mocks.search.mockReset().mockResolvedValue(empty);mocks.groups.mockReset().mockResolvedValue([]);});
describe('exam tracker and category recovery',()=>{
    it('removes unavailable selections without losing exact keyword or recorded year',async()=>{
        mocks.resolve.mockReturnValue({page:1,pageSize:12,unresolvedFilters:['level']});
        const html=renderToStaticMarkup(await Exams({searchParams:Promise.resolve({q:'NEET',level:'unknown',year:'2027',sort:'name-asc'})}));
        expect(html).toContain('Some exam filter selections are unavailable');
        expect(html).toContain('href="/exams?q=NEET&amp;year=2027&amp;sort=name-asc"');
        expect(html).not.toContain('No exams match these filters');
    });
    it('does not treat a handled read outage as no exams and gives real source routes',async()=>{
        mocks.search.mockImplementation(async()=>{markReadFailure();return empty;});
        const html=renderToStaticMarkup(await Exams({searchParams:Promise.resolve({q:'NEET'})}));
        expect(html).toContain('Exam catalogue could not be fully searched');
        expect(html).not.toContain('No exams match these filters');
        expect(html).toContain('href="/official-exam-resources"');
        expect(html).toContain('href="/official-exam-catalogue"');
        expect(html.match(/Jump to filters &amp; results/g)).toHaveLength(1);
        expect(html).toContain('id="exams-directory-controls"');
    });
    it('preserves exact contextual category and a unique first-page recovery',async()=>{
        mocks.search.mockResolvedValue({...empty,total:15,totalPages:2,page:99});
        const html=renderToStaticMarkup(await ExamsByCategory({params:Promise.resolve({slug:'engineering'}),searchParams:Promise.resolve({q:'JEE',year:'2027',category:'Medical',page:'99'})}));
        expect(mocks.resolve).toHaveBeenCalledWith({q:'JEE',year:'2027',category:'Engineering',page:'99'});
        expect(html).toContain('This results page is no longer available');
        expect(html.match(/>First page</g)).toHaveLength(1);
        expect(html).toContain('href="/exams/category/engineering?q=JEE&amp;year=2027"');
    });
});
