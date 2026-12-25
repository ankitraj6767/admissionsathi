import { describe, expect,it } from 'vitest';
import { publicRankingRow,type RankingScopeRow } from '@/lib/public-ranking-evidence';
const now=new Date('2026-12-26T00:00:00Z');
const row:RankingScopeRow={_id:'rank',publisher:'NIRF',categoryName:'Engineering',year:2025,rank:12,count:1,collegeName:'Example College',sourceUrl:'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html',sourceRetrievedAt:'2026-12-01'};
describe('public ranking evidence',()=>{
    it('exposes exact edition/category source and actual checked day, not raw note',()=>{
        expect(publicRankingRow(row,'Example College',now)).toEqual({_id:'rank',publisher:'NIRF',categoryName:'Engineering',year:2025,rank:12,state:'recorded',sourceKind:'official-table',sourceUrl:row.sourceUrl,checkedOn:'2026-12-01'});
        expect(publicRankingRow({...row,sourceRetrievedAt:'2026-12-27'},'Example College',now)).not.toHaveProperty('checkedOn');
    });
    it('withholds conflicting or duplicate records without choosing an arbitrary rank or source',()=>{
        expect(publicRankingRow({...row,count:2},'Example College',now)).toMatchObject({rank:null,state:'multiple',sourceKind:'none'});
        expect(publicRankingRow({...row,rank:3.5},'Example College',now)).toMatchObject({rank:null,state:'invalid',sourceKind:'none'});
    });
    it('keeps legacy/manual rank clearly recorded but does not attach wrong issuer tables, unsafe URLs or wrong institutions',()=>{
        for(const candidate of [
            {...row,sourceUrl:'https://www.nirfindia.org/Rankings/2024/EngineeringRanking.html'},
            {...row,sourceUrl:'https://www.nirfindia.org/Rankings/2025/CollegeRanking.html'},
            {...row,sourceUrl:'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html?token=secret'},
            {...row,sourceUrl:'https://www.nirfindia.org.example.com/Rankings/2025/EngineeringRanking.html'},
            {...row,collegeName:'Other Institution'},{...row,sourceUrl:undefined},
        ]){
            const result=publicRankingRow(candidate,'Example College',now);
            expect(result).toMatchObject({rank:12,state:'recorded',sourceKind:'none'});
            expect(result).not.toHaveProperty('sourceUrl');
        }
        expect(publicRankingRow({...row,publisher:'Other publisher',sourceUrl:'https://rankings.ac.in/2025'},'Example College',now)).toMatchObject({sourceKind:'recorded-source',rank:12});
    });
});
