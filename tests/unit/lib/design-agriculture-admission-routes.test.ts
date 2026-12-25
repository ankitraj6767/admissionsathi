import {describe,it,expect} from 'vitest';
import {designAgriData,parseDesignAgriRoutes,filterDesignAgriRoutes,DEFAULT_DESIGN_AGRI_FILTERS} from '@/lib/design-agriculture-admission-routes';
describe('Design, architecture and agricultural admission route evidence',()=>{
    it('retains 17 route references and 10 verified institution identities',()=>{
        expect(designAgriData.entries).toHaveLength(17);
        expect(new Set(designAgriData.entries.map(e=>e.nirfId)).size).toBe(10);
        expect(designAgriData.entries.filter(e=>e.cycle==='2027–28')).toHaveLength(3);
    });
    it('keeps central and direct routes distinct, and exact exam papers',()=>{
        expect(filterDesignAgriRoutes(designAgriData.entries,{...DEFAULT_DESIGN_AGRI_FILTERS,exam:'UCEED',authority:'UCEED joint allocation'})).toHaveLength(3);
        expect(filterDesignAgriRoutes(designAgriData.entries,{...DEFAULT_DESIGN_AGRI_FILTERS,exam:'UCEED',authority:'Institution admission'}).map(e=>e.id)).toEqual(['cept-bdes']);
        expect(filterDesignAgriRoutes(designAgriData.entries,{...DEFAULT_DESIGN_AGRI_FILTERS,exam:'JEE Main Paper IIB'}).map(e=>e.id)).toEqual(['spa-bplan']);
        expect(filterDesignAgriRoutes(designAgriData.entries,{...DEFAULT_DESIGN_AGRI_FILTERS,sector:'Veterinary science',exam:'CUET (ICAR-UG)'})).toEqual([]);
    });
    it('rejects substituted programme, quota, exam year or official evidence',()=>{
        for(const patch of [{cycle:'2026–27'},{scope:'Direct admission'},{exam:'NATA'},{program:'B.Arch.'},{source:'https://example.com/'}]){
            const copy=structuredClone(designAgriData);Object.assign(copy.entries[0],patch);expect(()=>parseDesignAgriRoutes(copy)).toThrow();
        }
    });
});
