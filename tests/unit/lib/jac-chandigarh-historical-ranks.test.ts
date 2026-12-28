import {describe,it,expect} from 'vitest';
import {queryJacChdRanks,jacChdSource,jacChdHref} from '@/lib/jac-chandigarh-historical-ranks';
describe('JAC Chandigarh historical source',()=>{
    it('keeps all five source rounds separate, exact counts and paging',()=>{
        const counts=[230,177,122,149,109];
        expect(jacChdSource.rounds).toEqual(['Round 1','Round 2','Round 3','Special Round','SPOT Round']);
        jacChdSource.rounds.forEach((round,i)=>{
            const result=queryJacChdRanks({round});
            expect(result?.total).toBe(counts[i]);
            expect(result?.rows.length).toBe(24);
            expect(result?.rows.every(r=>r.round===round)).toBe(true);
        });
        const end=queryJacChdRanks({round:'Round 1',page:'10'});
        expect(end?.rows).toHaveLength(14);
        expect(end?.rows.at(-1)?.serial).toBe(230);
        expect(queryJacChdRanks({round:'Round 1',page:'11'})).toBeNull();
    });
    it('preserves literal exact score format and filters',()=>{
        const r=queryJacChdRanks({});
        expect(r?.rows[0]).toMatchObject({serial:1,opening:'335903.00',closing:'392596.00',quota:'Home State',category:'SC'});
        const selected=queryJacChdRanks({round:'Round 1',institute:'Chandigarh College of Engineering & Technology, Chandigarh',program:'B.E. in Mechanical Engineering',quota:'Home State',category:'SC'});
        expect(selected?.total).toBe(1);
        expect(selected?.rows[0].serial).toBe(1);
        expect(jacChdHref(selected!.selected,1)).toContain('category=SC');
        expect(queryJacChdRanks({round:'Round 2'})?.rows[0].opening).toBe('1587');
    });
    it('rejects unknown, malformed and repeated params without widening',()=>{
        expect(queryJacChdRanks({round:'round1'})).toBeNull();
        expect(queryJacChdRanks({round:['Round 1','Round 2']})).toBeNull();
        expect(queryJacChdRanks({round:'Round 1',rank:'1'})).toBeNull();
        expect(queryJacChdRanks({page:'01'})).toBeNull();
        expect(queryJacChdRanks({category:'sc'})).toBeNull();
    });
});
