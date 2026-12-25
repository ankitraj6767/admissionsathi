import { describe, expect, it } from 'vitest';
import {
    comparisonResultHref, parseSearchScope, publicSearchResultHref, scopedSearchExamples,
    searchDirectoryHref, searchResultFields, searchResultsHref, searchTerm, visibleSearchGroups,
} from '@/lib/search-results-presentation';
import type { SearchHit } from '@/services/search.service';

const college: SearchHit = { type:'college', id:'c', label:'Example College',url:'/colleges/example-college',sublabel:'Delhi',meta:'Government' };

describe('search results presentation', () => {
    it('normalizes only valid type and bounded term without carrying arbitrary query parameters', () => {
        expect(parseSearchScope('college')).toBe('college');
        expect(parseSearchScope(['college','exam'])).toBeUndefined();
        expect(parseSearchScope('private-token')).toBeUndefined();
        expect(searchTerm(['private data','other'])).toBe('');
        expect(searchTerm(' x'.repeat(100))).toHaveLength(80);
        expect(searchResultsHref('IIT Delhi','college')).toBe('/search?q=IIT+Delhi&type=college');
        expect(searchDirectoryHref('college','IIT Delhi')).toBe('/colleges?q=IIT%20Delhi');
        expect(searchDirectoryHref('predictor','private query')).toBe('/predictors');
    });
    it('renders only safe public destinations and compares only individual canonical college slugs', () => {
        for (const href of ['javascript:alert(1)','//evil.example','/\\evil.example','/api/private','/%61dmin/leads','/colleges/../../admin','/colleges/%5cproblem','/colleges/\nunsafe']) {
            expect(publicSearchResultHref(href)).toBeNull();
        }
        expect(publicSearchResultHref('/courses/b-tech')).toBe('/courses/b-tech');
        expect(comparisonResultHref(college)).toBe('/compare-colleges?colleges=example-college');
        expect(comparisonResultHref({...college,url:'/colleges/city'})).toBeNull();
        expect(comparisonResultHref({...college,url:'/colleges/abc?other=1'})).toBeNull();
    });
    it('uses only recorded metadata and never labels missing placeholders as known facts', () => {
        expect(searchResultFields(college)).toEqual([{label:'Location',value:'Delhi'},{label:'Ownership',value:'Government'}]);
        expect(searchResultFields({...college,sublabel:'—',meta:undefined})).toEqual([{label:'Location',value:null},{label:'Ownership',value:null}]);
        expect(searchResultFields({...college,promoted:true})).toEqual([]);
        expect(scopedSearchExamples(['IIT Delhi','B.Tech','MBA','NEET UG'],'course')).toEqual(['B.Tech','MBA']);
        expect(scopedSearchExamples(['MBA'],'scholarship')).toEqual([]);
    });
    it('retains scoped suggested links and filters unusable or out-of-scope results', () => {
        const groups = [{type:'college' as const,label:'Suggested',hits:[{...college,promoted:true},{...college,url:'//evil.example'},{...college,type:'article' as const,url:'/articles/example'}]}];
        expect(visibleSearchGroups(groups,'college')).toEqual([{type:'college',label:'Suggested',hits:[{...college,promoted:true}]}]);
    });
});
