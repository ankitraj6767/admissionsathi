import { describe,expect,it } from 'vitest';
import { normalizeResourceDirectory } from '@/lib/resource-directory-query';
describe('bounded resource directory filters',()=>{
    it('keeps recognized exact filters and strips unrelated URL baggage',()=>{
        expect(normalizeResourceDirectory(new URLSearchParams('q=chemistry&type=guide&exam=jee-main&year=2027&page=3&email=private&share=token'))).toEqual({
            params:{q:'chemistry',type:'guide',exam:'jee-main',year:'2027',page:'3'},invalid:[],keyword:'chemistry',type:'guide',exam:'jee-main',year:2027,page:3,
        });
    });
    it('refuses repeated, malformed, overlong and conflicting filters rather than broadening',()=>{
        expect(normalizeResourceDirectory({type:'other',exam:['jee-main','neet-ug'],year:'2027x',page:'10001',q:'x'.repeat(81)}).invalid).toEqual(['q','type','exam','year','page']);
        expect(normalizeResourceDirectory({type:'ebook'},'guide')).toMatchObject({invalid:['type'],type:'guide',params:{}});
        expect(normalizeResourceDirectory({type:'guide'},'guide')).toMatchObject({invalid:[],type:'guide',params:{}});
        for(const exam of ['%2fadmin','../admin','a','exam/path'])expect(normalizeResourceDirectory({exam}).invalid).toContain('exam');
        expect(normalizeResourceDirectory({year:'1899'}).invalid).toEqual(['year']);
        expect(normalizeResourceDirectory({q:'',year:'',page:'1'})).toMatchObject({invalid:[],params:{},page:1});
    });
});
