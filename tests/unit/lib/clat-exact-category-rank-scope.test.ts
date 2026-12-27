import {describe,expect,it} from 'vitest';
import {clatCategoryScopeSelected,compareClatScopedRank,clatComparisonScopeKey} from '@/lib/clat-rank-comparison';
import * as ug from '@/lib/clat-historical-ranks';
import * as pg from '@/lib/clat-pg-historical-ranks';
const reservation='vertical|General (General)';
describe('source-scoped CLAT rank comparisons',()=>{
    it.each([['UG',ug],['PG',pg]] as const)('keeps AIR available across exact reservation %s but requires one programme list for category rank',(_,source)=>{
        const values=source.queryClatRows(source.parseClatFilters({reservation})).rows;
        expect(new Set(values.map(r=>r.entryId)).size).toBeGreaterThan(1);
        const row=values.find(r=>r.air&&/^\d+$/.test(r.air)&&r.categoryRank&&/^\d+$/.test(r.categoryRank))!;
        const all={entryId:null,reservation},one={entryId:row.entryId,reservation};
        expect(clatCategoryScopeSelected(all)).toBe(false);
        expect(compareClatScopedRank('1',row,'air',all,false)).toBe('at-or-better');
        expect(compareClatScopedRank('1',row,'categoryRank',all,true)).toBeNull();
        expect(clatCategoryScopeSelected(one)).toBe(true);
        expect(compareClatScopedRank('1',row,'categoryRank',one,false)).toBeNull();
        expect(compareClatScopedRank('1',row,'categoryRank',one,true)).toBe('at-or-better');
        expect(compareClatScopedRank('1',row,'categoryRank',{...one,entryId:row.entryId+100},true)).toBeNull();
        expect(compareClatScopedRank('1',row,'air',{...all,reservation:'horizontal|General (General)'},false)).toBeNull();
        expect(compareClatScopedRank('1',row,'air',{...all,reservation:''},false)).toBeNull();
        expect(compareClatScopedRank('invalid',row,'air',all,false)).toBeNull();
        expect(clatComparisonScopeKey(one)).not.toBe(clatComparisonScopeKey(all));
    });
    it('preserves issuer nonnumeric markers instead of creating a cutoff',()=>{
        const row={entryId:1,programme:'Matched list',type:'horizontal' as const,reservation:'PWD',air:'**',categoryRank:'-'};
        const scope={entryId:1,reservation:'horizontal|PWD'};
        expect(compareClatScopedRank('1',row,'air',scope,false)).toBe('deemed-fulfilled');
        expect(compareClatScopedRank('1',row,'categoryRank',scope,true)).toBe('not-listed');
        expect(compareClatScopedRank('1',{...row,categoryRank:null},'categoryRank',scope,true)).toBe('not-listed');
    });
});
