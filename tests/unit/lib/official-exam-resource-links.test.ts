import {describe,expect,it} from 'vitest';
import {officialExamResourceHref,parseOfficialResourceSelection} from '@/lib/official-exam-resource-links';
describe('share-safe reviewed resource filter links',()=>{
    it('serializes only exact known enums, never arbitrary search or unreviewed cycles',()=>{
        expect(officialExamResourceHref({exam:'gate',kind:'mock',edition:'2027'})).toBe('/official-exam-resources#source-filters?exam=gate&kind=mock&edition=2027');
        expect(officialExamResourceHref({exam:'NEET',kind:'private',edition:'2028'})).toBe('/official-exam-resources');
        expect(officialExamResourceHref({exam:'__proto__',kind:'constructor'})).toBe('/official-exam-resources');
        expect(parseOfficialResourceSelection('#ordinary-heading').invalid).toBe(false);
        expect(parseOfficialResourceSelection('#source-filters?exam=gate&kind=mock&edition=2027')).toEqual({filters:{exam:'gate',kind:'mock',edition:'2027'},invalid:false});
    });
    it('does not broaden unknown, repeated or arbitrary shared filter payloads',()=>{
        for(const hash of ['#source-filters?exam=gate&exam=gate','#source-filters?exam=unknown','#source-filters?kind=unknown','#source-filters?edition=2028','#source-filters?query=private','#source-filters?exam=gate&token=secret','#source-filters?exam='+('x'.repeat(251))])expect(parseOfficialResourceSelection(hash).invalid).toBe(true);
    });
});
