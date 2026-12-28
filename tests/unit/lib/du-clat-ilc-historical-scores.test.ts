import {describe,it,expect} from 'vitest';
import {DU_ILC_COUNTS,DU_ILC_NOTICES,queryIlcNotice,ilcNoticeHref,ilcCellKind} from '@/lib/du-clat-ilc-historical-scores';
describe('DU ILC six exact historical CLAT source notices',()=>{
    it('keeps all literal scores, priority and vacancy source cells without inventing missing categories',()=>{
        expect(DU_ILC_COUNTS).toEqual({notices:6,rows:71,numeric:38,vacancy:30,priority:3,cells:142});
        expect(DU_ILC_NOTICES.map(n=>n.count)).toEqual([14,14,14,7,14,8]);
        const all=DU_ILC_NOTICES.flatMap(n=>queryIlcNotice({notice:n.key})!.groups.flatMap(g=>g.rows));
        expect(all).toHaveLength(71);
        expect(all.filter(r=>ilcCellKind(r[1])==='score')).toHaveLength(38);
        expect(all.filter(r=>ilcCellKind(r[1])==='vacancy')).toHaveLength(30);
        expect(all.filter(r=>ilcCellKind(r[1])==='priority')).toHaveLength(3);
        expect(queryIlcNotice({})!.groups[1].programme).toBe('BB.A. LL.B. (H)');
        expect(queryIlcNotice({})!.groups[1].rows[6]).toEqual(['CW','Upto Priority V (viii)']);
        expect(queryIlcNotice({notice:'spot2'})!.groups[0].rows[1]).toEqual(['OBC','No Vacancy']);
        expect(queryIlcNotice({notice:'spot1'})!.groups).toHaveLength(1);
        expect(queryIlcNotice({notice:'spot3'})!.groups[0].rows).toEqual([['UR','88']]);
    });
    it('exact single source, malformed scopes and unknown numeric conversion abstain',()=>{
        for(const notice of ['Spot1','spot 1','spot4','regular1 ',['regular1','spot1'],''])expect(queryIlcNotice({notice})).toBeNull();
        expect(ilcCellKind('no vacancy')).toBeNull();expect(ilcCellKind('NO VACANCY')).toBe('vacancy');expect(ilcCellKind('Upto Priority VI')).toBe('priority');
        expect(ilcNoticeHref('spot1')).toBe('/du-clat-ilc-historical-scores?notice=spot1');
    });
});
