import { describe,expect,it } from 'vitest';
import { classifyImportIdentity,expectedCollegeSlug,expectedImportId,REVIEWED_COHORTS,type CollegeIdentity,type RankingIdentity } from '@/lib/admin/import-review';
import { createRankedCollegeCandidateIndex,createRankedRankingCandidateIndex } from '@/lib/admin/import-review-index';
const row=REVIEWED_COHORTS[0].institutions[0];
const id=(n:number)=>n.toString(16).padStart(24,'0');
const expectedCollege=expectedImportId('college:'+row.sourceId);
const expectedRank=expectedImportId('ranking:'+row.sourceId+':'+row.rankingYear);
const exact:CollegeIdentity={_id:expectedCollege,name:row.name,cityName:row.city,stateName:row.state,slug:expectedCollegeSlug(row),status:'published',isDeleted:false,dataSourceNote:'('+row.sourceId+')'};
function compare(colleges:CollegeIdentity[],rankings:RankingIdentity[]){
    const selected=createRankedCollegeCandidateIndex(colleges,[row])(row);
    const selectedRanks=createRankedRankingCandidateIndex(rankings)(row,selected);
    expect(classifyImportIdentity(row,selected,selectedRanks)).toEqual(classifyImportIdentity(row,colleges,rankings));
    return {selected,selectedRanks};
}
describe('ranked import review exact request-local candidate index',()=>{
    it('includes every exact slug/name+city/literal token/raw-ID hit in original positions including duplicates',()=>{
        const nested={_id:id(2),name:'wrong name',cityName:'wrong city',dataSourceNote:'before (('+row.sourceId+')) after',status:'archived',isDeleted:true};
        const casefold={_id:id(3),name:row.name.toUpperCase(),cityName:row.city,stateName:row.state};
        const slug={_id:id(4),name:'Wrong',slug:expectedCollegeSlug(row)};
        const collision={_id:expectedCollege,name:'unrelated record'};
        const unrelated={_id:id(1),name:row.name,cityName:row.city.toLowerCase()+' different'};
        const notToken={_id:id(5),name:'Unrelated',dataSourceNote:'('+row.sourceId+'0) '+row.sourceId};
        const records=[unrelated,nested,casefold,nested,slug,notToken,collision,exact];
        const result=compare(records,[]);
        expect(result.selected).toEqual([nested,casefold,nested,slug,collision,exact]);
        expect(result.selected[0]).toBe(result.selected[2]);
    });
    it('includes deterministic ranking IDs across publishers and exact NIRF name/linked-college candidates only',()=>{
        const base={publisher:'NIRF',year:row.rankingYear,categoryName:row.category,rank:row.rank,score:row.score,sourceUrl:row.rankingSource,status:'active'};
        const exactRank={...base,_id:expectedRank,college:expectedCollege,collegeName:row.name};
        const wrongPublisher={...base,_id:expectedRank,publisher:'Other',collegeName:'unrelated'};
        const linkedWrongName={...base,_id:id(4),college:expectedCollege,collegeName:'other',status:'archived'};
        const namedUnlinked={...base,_id:id(5),college:id(99),collegeName:row.name};
        const wrongYear={...base,_id:id(6),college:expectedCollege,collegeName:row.name,year:row.rankingYear+1};
        const wrongCategory={...base,_id:id(7),college:expectedCollege,collegeName:row.name,categoryName:'other'};
        const wrongCase={...base,_id:id(8),college:id(99),collegeName:row.name.toUpperCase()+' other'};
        const result=compare([exact],[wrongYear,wrongPublisher,linkedWrongName,wrongCategory,namedUnlinked,wrongCase,exactRank]);
        expect(result.selectedRanks).toEqual([wrongPublisher,linkedWrongName,namedUnlinked,exactRank]);
    });
    it('falls back to the full college snapshot for a non-pinned source token rather than asserting absence',()=>{
        const other={...row,sourceId:'a-future-unreviewed-id'};
        const records=[{_id:id(1),name:'different',dataSourceNote:'('+other.sourceId+')'},exact];
        expect(createRankedCollegeCandidateIndex(records,[row])(other)).toBe(records);
        expect(createRankedCollegeCandidateIndex(records,[other])(other)).toBe(records);
        const trailing={...row,sourceId:row.sourceId+'\n'};
        expect(createRankedCollegeCandidateIndex(records,[trailing])(trailing)).toBe(records);
    });
    it('falls back to original records when a malformed legacy value cannot be indexed',()=>{
        const broken={toString:()=>{throw new Error('malformed legacy document')}};
        const colleges=[{_id:broken,name:'Other'},exact];
        expect(createRankedCollegeCandidateIndex(colleges,[row])(row)).toBe(colleges);
        const rankings=[{_id:id(3),publisher:'Other',college:broken}];
        expect(createRankedRankingCandidateIndex(rankings)(row,[exact])).toBe(rankings);
    });
    it('uses fresh request-local inputs after edits, without mutating the original arrays',()=>{
        const records=[{...exact}];
        const baseline=structuredClone(records);
        const first=compare(records,[]);
        expect(records).toEqual(baseline);
        expect(first.selected).toHaveLength(1);
        records[0]={_id:id(22),name:'Unrelated',cityName:'Other city'};
        expect(compare(records,[]).selected).toHaveLength(0);
    });
});
