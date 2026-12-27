import {describe,it,expect} from 'vitest';
import {josaaPriorDriftData,josaaDrift,parsePriorJosaaDrift,evaluateJosaaDrift,scopedJosaaDrift,parseDriftScope,defaultDriftScope} from '@/lib/josaa-historical-rank-drift';
import {josaaNitCseData} from '@/lib/josaa-nit-ranks';
describe('JoSAA published-archive historical drift',()=>{
    it('pins exact fixed cohort and accounts for every row',()=>{
        expect(josaaPriorDriftData.records).toHaveLength(244);
        expect(josaaDrift.results).toHaveLength(250);
        expect(josaaDrift.results.filter(x=>x.status==='matched')).toHaveLength(234);
        expect(josaaDrift.results.filter(x=>x.status==='missing prior')).toHaveLength(16);
        expect(josaaDrift.priorOnly).toHaveLength(10);
        expect(new Set(josaaDrift.results.map(x=>x.target.sourceTableRow)).size).toBe(250);
    });
    it('reproduces exact source cells, direction and errors within one pool',()=>{
        const scope=scopedJosaaDrift(defaultDriftScope);
        expect(scope.matched).toBe(10);
        expect(scope.medianAbsolute).toBe(1692.5);
        const patna=scope.results.find(x=>x.target.institute==='National Institute of Technology Patna');
        expect(patna).toMatchObject({prior:{sourceTableRow:2638,closingRankRaw:'13948'},target:{sourceTableRow:2773,closingRankRaw:'17282'},change:3334});
    });
    it('fails source mutation and refuses incompatible or ambiguous scope',()=>{
        const d=structuredClone(josaaPriorDriftData);d.records[0].closingRankRaw='999999';
        expect(()=>parsePriorJosaaDrift(d)).toThrow();
        const target=josaaNitCseData.records.find(r=>r.sourceTableRow===2773)!;
        const prior=josaaPriorDriftData.records.find(r=>r.sourceTableRow===2638)!;
        for(const v of [{...prior,quota:'HS'},{...prior,seatType:'EWS'},{...prior,genderPool:'Female-only (including Supernumerary)'},{...prior,closingRankList:'Category rank' as const}]) {
            expect(evaluateJosaaDrift([v],[target]).results[0]).toMatchObject({status:'missing prior',change:null});
        }
        expect(evaluateJosaaDrift([prior,prior],[target]).results[0]).toMatchObject({status:'ambiguous scope',change:null});
        expect(evaluateJosaaDrift([prior],[target,target]).results[0]).toMatchObject({status:'ambiguous scope',change:null});
        expect(evaluateJosaaDrift([{...prior,openingRankRaw:'1P'}],[target]).results[0]).toMatchObject({status:'nonordinary rank',change:null});
    });
    it('rejects repeated, wrong-case and unknown filters; valid empty scope abstains',()=>{
        expect(parseDriftScope({quota:['OS','HS']})).toBeNull();
        expect(parseDriftScope({seatType:'open'})).toBeNull();
        expect(parseDriftScope({})).toEqual(defaultDriftScope);
        const s=scopedJosaaDrift({quota:'JK',seatType:'ST (PwD)',genderPool:'Female-only (including Supernumerary)'});
        expect(s.results).toHaveLength(0);
        expect(s.medianAbsolute).toBeNull();
        expect(s.meanAbsolute).toBeNull();
    });
});
