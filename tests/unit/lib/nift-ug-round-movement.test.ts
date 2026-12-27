import {describe,it,expect} from 'vitest';
import {niftUgData} from '@/lib/nift-ug-cutoffs';
import {defaultNiftMovementScope,evaluateNiftMovement,getNiftMovementCoverage,getNiftScopedMovement,parseNiftMovementScope} from '@/lib/nift-ug-round-movement';
describe('NIFT UG same-cycle exact round movement',()=>{
    it('accounts for all prior and target official rows for three chronological pairs',()=>{
        expect(niftUgData.records).toHaveLength(1410);
        expect(getNiftMovementCoverage('1-2')).toMatchObject({target:464,matched:462,abstained:2,missing:2,noninteger:0,priorOnly:237,priorCount:699});
        expect(getNiftMovementCoverage('1-3')).toMatchObject({target:247,matched:244,abstained:3,missing:2,noninteger:1,priorOnly:454,priorCount:699});
        expect(getNiftMovementCoverage('2-3')).toMatchObject({target:247,matched:216,abstained:31,missing:30,noninteger:1,priorOnly:247,priorCount:464});
    });
    it('reports exact programme/category/quota metrics and fractional-row abstention',()=>{
        const d=getNiftScopedMovement(defaultNiftMovementScope);
        expect(d).toMatchObject({target:11,matched:10,abstained:1,medianAbsolute:342.5,meanAbsolute:441.4,meanSigned:113.4});
        expect(d.results.every(r=>r.target.programme===defaultNiftMovementScope.programme&&r.target.quota==='All India Quota'&&r.target.category==='Open')).toBe(true);
        expect(d.results.find(r=>r.target.sourceSerial===1245)).toMatchObject({target:{campus:'NIFT Bhubaneswar',openingRankRaw:'1406.5',closingRankRaw:'1406.5'},change:null,status:'noninteger or invalid rank'});
        expect(getNiftScopedMovement({...defaultNiftMovementScope,pair:'2-3'})).toMatchObject({matched:10,medianAbsolute:115.5,meanAbsolute:273.3,meanSigned:-107.9});
    });
    it('preserves integral decimal formatting and exact source coordinates',()=>{
        const r=getNiftScopedMovement({...defaultNiftMovementScope,programme:'Bachelor of Design (Knitwear Design)'}).results.find(x=>x.target.campus==='NIFT New Delhi');
        expect(r).toMatchObject({prior:{sourceSerial:371,closingRankRaw:'492'},target:{sourceSerial:1379,closingRankRaw:'313.0'},change:-179,status:'matched'});
    });
    it('never guesses a missing category, quota, programme variant or campus and abstains on ambiguity',()=>{
        const prior=niftUgData.records.find(r=>r.sourceSerial===371)!;
        const target=niftUgData.records.find(r=>r.sourceSerial===1379)!;
        for(const p of [{...prior,quota:'Haryana Quota'},{...prior,category:'OBC'},{...prior,campus:'NIFT Mumbai'},{...prior,programme:prior.programme+'-NRI Sponsored'}]){
            expect(evaluateNiftMovement([p],[target]).results[0]).toMatchObject({status:'missing prior',change:null,prior:null});
        }
        expect(evaluateNiftMovement([prior,prior],[target]).results[0]).toMatchObject({status:'ambiguous scope',change:null});
        expect(evaluateNiftMovement([prior],[target,target]).results[0]).toMatchObject({status:'ambiguous scope',change:null});
        expect(evaluateNiftMovement([prior],[{...target,openingRankRaw:'312.5'}]).results[0]).toMatchObject({status:'noninteger or invalid rank',change:null});
    });
    it('rejects unsupported or repeated scope values and never pools categories',()=>{
        expect(parseNiftMovementScope({})).toEqual(defaultNiftMovementScope);
        expect(parseNiftMovementScope({pair:'3-1'})).toBeNull();
        expect(parseNiftMovementScope({category:['Open','OBC']})).toBeNull();
        expect(parseNiftMovementScope({programme:'all'})).toBeNull();
        const empty=getNiftScopedMovement({...defaultNiftMovementScope,quota:'Jammu/Kashmir/Ladakh Quota',category:'OBC (PwD)'});
        expect(empty).toMatchObject({target:0,matched:0,meanAbsolute:null,medianAbsolute:null});
    });
});
