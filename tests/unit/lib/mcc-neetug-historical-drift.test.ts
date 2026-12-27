import {describe,it,expect} from 'vitest';
import {mccUgDrift,parseMccUgDrift,parseMccUgDriftFilters,queryMccUgDrift,mccDriftHref} from '@/lib/mcc-neetug-historical-drift';
describe('MCC exact-code historical comparison',()=>{
    it('accounts for fixed target cohort and preserves abstention reasons',()=>{
        expect(mccUgDrift.rows).toHaveLength(211);
        expect(mccUgDrift.targetGroupCount).toBe(2090);
        expect(Object.values(mccUgDrift.abstentions).reduce((s,n)=>s+n,0)).toBe(1879);
        expect(mccUgDrift.priorUnused).toBe(1746);
        expect(mccUgDrift.categories.map(c=>[c.category,c.target,c.matched])).toEqual([['Open',427,44],['EWS',414,42],['OBC',426,44],['SC',423,44],['ST',400,37]]);
    });
    it('reproduces source coordinates and exact source-specific profile labels',()=>{
        const row=mccUgDrift.rows.find(r=>r.code==='200449'&&r.allottedCategory==='Open');
        expect(row).toMatchObject({instituteName:'Maulana Azad Medical College, New Delhi',prior:{lastRank:103,lastPage:6,allotmentCount:14},target:{lastRank:129,lastPage:6,allotmentCount:14},signedChange:26,priorMatrix:{page:24,categoryCode:'OP NO',seats:'14'},targetMatrix:{page:53,categoryCode:'OP NO',seats:'14'}});
        expect(row?.priorProfile.resultLabel).toBe('Maulana Azad Medical College, New Delhi,2 Bahadur Shah Zafar Marg New Delhi, Delhi (NCT), 110002');
        expect(row?.targetProfile.resultLabel).toBe('Maulana Azad Medical College, New Delhi,2 Bahadur Shah Zafar Marg New Delhi');
    });
    it('computes category-specific error and bounds pages without combining categories',()=>{
        const open=queryMccUgDrift({category:'Open',page:1});
        expect(open).toMatchObject({matched:44,abstained:383,targetCount:427,medianAbsolute:990,meanAbsolute:1253.75,pageCount:2,page:1});
        expect(open.rows).toHaveLength(24);
        const second=queryMccUgDrift({category:'Open',page:2});
        expect(second.rows).toHaveLength(20);
        expect(new Set([...open.rows,...second.rows].map(r=>r.code)).size).toBe(44);
        expect(queryMccUgDrift({category:'ST',page:1})).toMatchObject({matched:37,targetCount:400,medianAbsolute:12615});
        expect(open.rows.every(r=>r.allottedCategory==='Open')).toBe(true);
    });
    it('refuses malformed filters and any source mutation',()=>{
        expect(parseMccUgDriftFilters({category:['Open','SC']})).toBeNull();
        expect(parseMccUgDriftFilters({category:'open'})).toBeNull();
        expect(parseMccUgDriftFilters({page:'0'})).toBeNull();
        expect(parseMccUgDriftFilters({})).toEqual({category:'Open',page:1});
        expect(mccDriftHref('Open',2)).toBe('/neet-ug-mcc-historical-drift?category=Open&page=2');
        for(const change of [
            (d:typeof mccUgDrift)=>{d.rows[0].target.lastRank++;},
            (d:typeof mccUgDrift)=>{d.rows[0].priorProfile.code='200000';},
            (d:typeof mccUgDrift)=>{d.rows[0].targetMatrix.categoryCode='ST NO';},
            (d:typeof mccUgDrift)=>{d.rows[0].priorProfile.resultLabel='Different institution';},
            (d:typeof mccUgDrift)=>{d.rows[0]=d.rows[1];}
        ]){const d=structuredClone(mccUgDrift);change(d);expect(()=>parseMccUgDrift(d)).toThrow();}
    });
});
