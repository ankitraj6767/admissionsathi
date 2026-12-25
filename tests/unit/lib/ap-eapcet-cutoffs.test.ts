import {describe,it,expect} from 'vitest';
import {apEapcetData,parseApEapcetCutoffs,filterApEapcetRows,DEFAULT_AP_EAPCET_FILTERS} from '@/lib/ap-eapcet-cutoffs';
describe('AP EAPCET XLS source evidence',()=>{
    it('preserves 656 numeric cells and exact address/category',()=>{
        expect(apEapcetData.records).toHaveLength(656);expect(apEapcetData.institutions).toHaveLength(8);
        const f={...DEFAULT_AP_EAPCET_FILTERS,college:'AUCE' as const,branch:'CSE' as const};
        expect(filterApEapcetRows(apEapcetData.records,f)).toEqual([{collegeCode:'AUCE',branchCode:'CSE',admissionRegion:'AU',categoryColumn:'OC_BOYS',rankRaw:'2524',sheetRow:647,cell:'M647'}]);
        expect(filterApEapcetRows(apEapcetData.records,{...f,categoryColumn:'OC_GIRLS'})[0]?.rankRaw).toBe('2544');
    });
    it('rejects changed rank or source category, duplicate, identity and phase',()=>{
        for(const change of [
            (d:typeof apEapcetData)=>{d.records[0].rankRaw='9999';},
            (d:typeof apEapcetData)=>{d.records[0].categoryColumn='OC_GIRLS';},
            (d:typeof apEapcetData)=>{d.institutions[0].name='Other';},
            (d:typeof apEapcetData)=>{d.records[0]=d.records[1];},
            (d:typeof apEapcetData)=>{Object.assign(d,{phase:'First round'});},
        ]){const d=structuredClone(apEapcetData);change(d);expect(()=>parseApEapcetCutoffs(d)).toThrow();}
    });
    it('does not fill absent girls-college BOYS cells',()=>expect(filterApEapcetRows(apEapcetData.records,{...DEFAULT_AP_EAPCET_FILTERS,college:'GVPW'})).toEqual([]));
});
