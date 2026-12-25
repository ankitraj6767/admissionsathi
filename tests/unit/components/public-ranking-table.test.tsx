// @vitest-environment jsdom
import { render,screen } from '@testing-library/react';
import { describe,expect,it } from 'vitest';
import { PublicRankingTable } from '@/components/colleges/public-ranking-table';
import type { PublicRankingRow } from '@/lib/public-ranking-evidence';
const base:PublicRankingRow={_id:'rank',publisher:'NIRF',categoryName:'Engineering',year:2025,rank:12,state:'recorded',sourceKind:'official-table',sourceUrl:'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html',checkedOn:'2026-12-01'};
describe('rank source display',()=>{
    it('shows source links, checked date and recorded rather than verified rank; ambiguous values have no rank/link',()=>{
        render(<PublicRankingTable rankings={[base,{...base,_id:'other',categoryName:'Overall',rank:null,state:'multiple',sourceUrl:undefined,checkedOn:undefined,sourceKind:'none'},{...base,_id:'third',publisher:'Other',categoryName:'Overall',rank:9,sourceKind:'none',sourceUrl:undefined,checkedOn:undefined}]}/>);
        expect(screen.getByRole('link',{name:/Official edition table/})).toHaveAttribute('href',base.sourceUrl);
        expect(screen.getByText('Source checked 2026-12-01')).toBeInTheDocument();
        expect(screen.getByText('Multiple records · review needed')).toBeInTheDocument();
        expect(screen.getAllByText('Source not established')).toHaveLength(2);
        expect(screen.getByText('#12')).toBeInTheDocument();
        expect(screen.getByText('#9')).toBeInTheDocument();
        expect(screen.getByText(/not an independent verification/)).toBeInTheDocument();
    });
});
