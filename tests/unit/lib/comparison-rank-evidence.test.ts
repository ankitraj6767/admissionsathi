import { expect,it } from 'vitest';
import { exactComparisonRanking,safeComparisonRankSource } from '@/lib/comparison-rank-evidence';
const scope={collegeId:'id',collegeName:'College A',year:2025,categoryName:'Engineering',rank:12};
const evidence={college:'id',collegeName:'College A',year:2025,categoryName:'Engineering',rank:12,publisher:'NIRF',status:'active',sourceUrl:'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html'};
it('requires exact institution, rank, category, year, active publisher and official table path',()=>{
    expect(exactComparisonRanking(scope,[evidence])).toEqual({key:'2025:engineering',url:evidence.sourceUrl});
    for(const patch of [{college:'other'},{collegeName:'Other'},{rank:11},{year:2024},{categoryName:'Law'},{status:'inactive'},{publisher:'NIRF (demonstration data)'},{sourceUrl:'https://www.nirfindia.org/'},{sourceUrl:'https://www.nirfindia.org/Rankings/2025/LawRanking.html'},{sourceUrl:evidence.sourceUrl+'?token=x'}])
        expect(exactComparisonRanking(scope,[{...evidence,...patch}])).toBeNull();
    expect(exactComparisonRanking(scope,[evidence,{...evidence,rank:13}])).toBeNull();
    expect(safeComparisonRankSource(evidence.sourceUrl,'2024:engineering')).toBeNull();
});
