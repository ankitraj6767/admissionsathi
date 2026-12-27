import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import Colleges from '@/app/(public)/filtered/colleges/page';

const mocks=vi.hoisted(()=>({resolve:vi.fn(), search:vi.fn(),facets:vi.fn()}));
vi.mock('@/services/college.service',()=>({resolveCollegeFilters:mocks.resolve, searchColleges:mocks.search,getCollegeFacets:mocks.facets,buildCollegeFilterGroups:()=>[],COLLEGE_SORTS:[]}));
vi.mock('@/components/shared/filter-panel',()=>({FilterPanel:()=>null}));
vi.mock('@/components/shared/sort-select',()=>({SortSelect:()=>null}));
vi.mock('@/components/search/search-box',()=>({SearchBox:()=>null}));
vi.mock('@/components/colleges/college-facet-shortcuts',()=>({CollegeFacetShortcuts:()=>null}));
vi.mock('@/components/colleges/college-card',()=>({CollegeCard:()=>null,toCollegeCard:(row:unknown)=>row}));
const empty={items:[],total:0,totalPages:1,page:1,pageSize:12};
beforeEach(()=>{
    mocks.resolve.mockResolvedValue({page:1,pageSize:12});
    mocks.search.mockResolvedValue(empty);
    mocks.facets.mockResolvedValue({categories:[]});
});
describe('directory empty and unavailable states',()=>{
    it('keeps official UGC source records distinct from published directory results',async()=>{
        const html=renderToStaticMarkup(await Colleges({searchParams:Promise.resolve({})}));
        expect(html).toContain('href="/official-institution-catalogue"');
        expect(html).toContain('separate source catalogue');
        expect(html).toContain('published colleges match');
        expect(html.match(/Jump to filters &amp; results/g)).toHaveLength(1);
        expect(html).toContain('id="colleges-directory-controls"');
    });
    it('distinguishes unresolved filters with a narrow reset link',async()=>{
        mocks.resolve.mockResolvedValue({unresolvedFilters:['state'],page:1,pageSize:12});
        const html=renderToStaticMarkup(await Colleges({searchParams:Promise.resolve({state:'unknown',q:'law',sort:'name-asc'})}));
        expect(html).toContain('Some filter selections are unavailable');
        expect(html).toContain('href="/colleges?q=law&amp;sort=name-asc"');
        expect(html).not.toContain('No colleges match these filters');
    });
    it('does not describe a failed database lookup as no matches',async()=>{
        mocks.search.mockImplementation(async()=>{markReadFailure();return empty;});
        const html=renderToStaticMarkup(await Colleges({searchParams:Promise.resolve({q:'law'})}));
        expect(html).toContain('College catalogue could not be fully searched');
        expect(html).not.toContain('No colleges match these filters');
    });
    it('offers first and last pages when an existing directory request points beyond the range',async()=>{
        mocks.search.mockResolvedValue({...empty,total:14,totalPages:2,page:99});
        const html=renderToStaticMarkup(await Colleges({searchParams:Promise.resolve({q:'law',page:'99'})}));
        expect(html).toContain('This results page is no longer available');
        expect(html).toContain('href="/colleges?q=law&amp;page=2"');
        expect(html).not.toContain('No colleges match these filters');
    });
});
