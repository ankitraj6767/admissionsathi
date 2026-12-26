// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HistoricalRankGuideHub } from '@/components/predictors/historical-rank-guide-hub';
import { HISTORICAL_RANK_GUIDES, matchingHistoricalGuides } from '@/config/historical-rank-guides';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}: {href:string;children:React.ReactNode})=><a href={href}>{children}</a>}));
describe('historical rank guide hub',()=>{
    it('catalogues unique safe actual internal guide URLs and states metric scope',()=>{
        expect(new Set(HISTORICAL_RANK_GUIDES.map(guide=>guide.href)).size).toBe(HISTORICAL_RANK_GUIDES.length);
        expect(HISTORICAL_RANK_GUIDES.every(guide=>guide.href.startsWith('/')&&!guide.href.startsWith('//')&&guide.metric&&guide.scope)).toBe(true);
        expect(matchingHistoricalGuides('vocational','Tamil Nadu')).toHaveLength(1);
        expect(matchingHistoricalGuides('gujcet','Gujarat')[0]?.href).toBe('/gujarat-acpc-cutoffs');
    });
    it('uses accessible filters and clear recovery without asserting admission availability',()=>{
        render(<HistoricalRankGuideHub/>);
        expect(screen.getByRole('status')).toHaveTextContent(`${HISTORICAL_RANK_GUIDES.length} of ${HISTORICAL_RANK_GUIDES.length} source guides shown`);
        fireEvent.change(screen.getByLabelText('Region'),{target:{value:'Karnataka'}});
        expect(screen.getByRole('status')).toHaveTextContent(`2 of ${HISTORICAL_RANK_GUIDES.length}`);
        expect(screen.getByRole('link',{name:/Open Karnataka KCET guide/})).toHaveAttribute('href','/karnataka-kcet-cutoffs');
        expect(screen.getByRole('link',{name:/Open Karnataka PGCET MBA/})).toHaveAttribute('href','/karnataka-pgcet-historical-ranks');
        fireEvent.change(screen.getByLabelText('Exam, source or state'),{target:{value:'unknown'}});
        expect(screen.getByText('No source guide matches these filters')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Browse official counselling authorities/})).toHaveAttribute('href','/counselling-authorities');
        fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));
        expect(screen.getByRole('status')).toHaveTextContent(`${HISTORICAL_RANK_GUIDES.length} of ${HISTORICAL_RANK_GUIDES.length}`);
    });
});
