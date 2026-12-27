import {describe,it,expect} from 'vitest';
import {ccmtGateData} from '@/lib/ccmt-gate-scores';
import {ccmtCoverage,ccmtMovementDefault,evaluateCcmtMovement,parseCcmtMovementFilters,queryCcmtMovement,ccmtMovementHref} from '@/lib/ccmt-gate-round-movement';
describe('CCMT exact 2026 round movement',()=>{
    it('accounts for all exact regular-round targets without mixing R1 group labels',()=>{
        expect(ccmtGateData.records).toHaveLength(6648);
        expect(ccmtCoverage).toEqual({target:1275,matched:1220,abstained:55,missing:55,ambiguous:0,invalid:0,priorCount:2196,priorOnly:976,round1Count:3177});
    });
    it('reproduces exact source serials and raw minimum score change',()=>{
        const d=queryCcmtMovement({...ccmtMovementDefault,programme:'Computer Science & Engineering'});
        expect(d).toMatchObject({target:1,matched:1,abstained:0});
        expect(d.rows[0]).toMatchObject({kind:'target',match:{prior:{sourceSerial:4415,minGateScore:758},target:{sourceSerial:6389,minGateScore:758},change:0}});
        const another=queryCcmtMovement({...ccmtMovementDefault,institute:'Indian Institute of Information Technology Tiruchirappalli',programme:'Computer Science & Engineering'});
        expect(another.rows[0]).toMatchObject({kind:'target',match:{prior:{sourceSerial:4887,minGateScore:530},target:{sourceSerial:5387,minGateScore:520},change:-10}});
    });
    it('does not infer cross-institute, programme, group or category equivalence',()=>{
        const p=ccmtGateData.records.find(r=>r.sourceSerial===4415)!;
        const t=ccmtGateData.records.find(r=>r.sourceSerial===6389)!;
        for(const old of [{...p,institute:'Different institute'},{...p,programme:'Computer Science and Engineering'},{...p,group:'G1'},{...p,category:'OBC-NCL'}]){
            expect(evaluateCcmtMovement([old],[t]).results[0]).toMatchObject({status:'missing prior',change:null,prior:null});
        }
        expect(evaluateCcmtMovement([p,p],[t]).results[0]).toMatchObject({status:'ambiguous scope',change:null});
        expect(evaluateCcmtMovement([p],[t,t]).results[0]).toMatchObject({status:'ambiguous scope',change:null});
        expect(evaluateCcmtMovement([{...p,minGateScore:0}],[t]).results[0]).toMatchObject({status:'invalid source score',change:null});
    });
    it('bounds target and earlier-only rows while preserving exact scope',()=>{
        const d=queryCcmtMovement(ccmtMovementDefault),next=queryCcmtMovement({...ccmtMovementDefault,page:2});
        expect(d).toMatchObject({target:15,matched:15,priorOnly:10,pageCount:2,page:1});
        expect(d.rows).toHaveLength(24);expect(next.rows).toHaveLength(1);
        expect(next.rows[0]).toMatchObject({kind:'prior-only'});
        const ids=[...d.rows,...next.rows].map(r=>r.kind==='prior-only'?r.prior.sourceSerial:r.match.target.sourceSerial);
        expect(new Set(ids).size).toBe(25);
        expect(ccmtMovementHref(ccmtMovementDefault,2)).toContain('page=2');
    });
    it('does not widen malformed filters',()=>{
        expect(parseCcmtMovementFilters({})).toEqual(ccmtMovementDefault);
        expect(parseCcmtMovementFilters({group:'G1'})).toBeNull();
        expect(parseCcmtMovementFilters({institute:'all'})).toBeNull();
        expect(parseCcmtMovementFilters({category:['OPEN','SC']})).toBeNull();
        expect(parseCcmtMovementFilters({page:'0'})).toBeNull();
    });
});
