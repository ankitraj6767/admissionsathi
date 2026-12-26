import {describe,expect,it} from 'vitest';
import {normalizeEditorialDirectory} from '@/lib/editorial-directory-query';
describe('bounded exact editorial filters',()=>{
    it('keeps editor-authored article categories and tag text exactly, only recognized user filters',()=>{
        expect(normalizeEditorialDirectory(new URLSearchParams('q=guidance&category=Custom+topic&tag=career+planning&sort=popular&page=2&token=private'),'article')).toEqual({
            params:{q:'guidance',category:'Custom topic',tag:'career planning',sort:'popular',page:'2'},invalid:[],page:2,
        });
        expect(normalizeEditorialDirectory({sort:'latest',page:'1'},'article').params).toEqual({});
    });
    it('does not silently broaden repeated, invalid, malformed or oversized values',()=>{
        expect(normalizeEditorialDirectory({q:['one','two'],category:'x'.repeat(81),tag:'x'.repeat(141),sort:'unknown',page:'10001'},'article').invalid).toEqual(['q','category','tag','sort','page']);
        expect(normalizeEditorialDirectory(new URLSearchParams('category=registration&category=result'),'news').invalid).toEqual(['category']);
        expect(normalizeEditorialDirectory({category:'unrecognized'},'news').invalid).toEqual(['category']);
        expect(normalizeEditorialDirectory({category:'registration',tag:'ignored',page:'2'},'news')).toMatchObject({params:{category:'registration',page:'2'},invalid:[]});
    });
});
