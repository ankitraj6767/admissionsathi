// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HistoricalRankGuideHub } from '@/components/predictors/historical-rank-guide-hub';
import { getStaticSitemapEntries } from '@/config/sitemap';
import { HISTORICAL_RANK_GUIDES, matchingHistoricalGuides } from '@/config/historical-rank-guides';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}: {href:string;children:React.ReactNode})=><a href={href}>{children}</a>}));
describe('historical rank guide hub',()=>{
    it('catalogues unique safe actual internal guide URLs and states metric scope',()=>{
        expect(new Set(HISTORICAL_RANK_GUIDES.map(guide=>guide.href)).size).toBe(HISTORICAL_RANK_GUIDES.length);
        expect(HISTORICAL_RANK_GUIDES.every(guide=>guide.href.startsWith('/')&&!guide.href.startsWith('//')&&guide.metric&&guide.scope)).toBe(true);
        const crawlerUrls=new Set(getStaticSitemapEntries().map(entry=>entry.url));
        // These three historical movement/interval audit pages deliberately declare noIndex.
        // Check exact route names instead of a positional exemption which drifts when guides are added.
        const intentionallyNoIndex = ['/ccmt-gate-round-movement','/josaa-final-stage-backtest','/nift-ug-round-movement'].sort();
        expect(HISTORICAL_RANK_GUIDES.filter(guide=>!crawlerUrls.has(guide.href)).map(guide=>guide.href).sort()).toEqual(intentionallyNoIndex);
        expect(matchingHistoricalGuides('vocational','Tamil Nadu')).toHaveLength(1);
        expect(matchingHistoricalGuides('gujcet','Gujarat')[0]?.href).toBe('/gujarat-acpc-cutoffs');
    });
    it('uses accessible filters and clear recovery without asserting admission availability',()=>{
        render(<HistoricalRankGuideHub/>);
        expect(screen.getByRole('status')).toHaveTextContent(`Showing 1–12 of ${HISTORICAL_RANK_GUIDES.length} matching source guides (${HISTORICAL_RANK_GUIDES.length} total reviewed)`);
        fireEvent.change(screen.getByLabelText('Region'),{target:{value:'Karnataka'}});
        const karnatakaCount=matchingHistoricalGuides('','Karnataka').length;
        expect(screen.getByRole('status')).toHaveTextContent(`Showing 1–${Math.min(12,karnatakaCount)} of ${karnatakaCount} matching source guides (${HISTORICAL_RANK_GUIDES.length} total reviewed)`);
        expect(screen.getByRole('link',{name:/Open Karnataka KCET guide/})).toHaveAttribute('href','/karnataka-kcet-cutoffs');
        expect(screen.getByRole('link',{name:/Open Karnataka PGCET MBA/})).toHaveAttribute('href','/karnataka-pgcet-historical-ranks');
        fireEvent.change(screen.getByLabelText('Exam, source or state'),{target:{value:'unknown'}});
        expect(screen.getByText('No source guide matches these filters')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Browse official counselling authorities/})).toHaveAttribute('href','/counselling-authorities');
        fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));
        expect(screen.getByRole('status')).toHaveTextContent(`Showing 1–12 of ${HISTORICAL_RANK_GUIDES.length} matching source guides`);
    });
    it('offers every reviewed guide exactly once across bounded result pages in registry order',()=>{
        render(<HistoricalRankGuideHub/>);
        const previous=()=>screen.getByRole('button',{name:'Previous page'});
        const next=()=>screen.getByRole('button',{name:'Next page'});
        const urls=()=>within(screen.getByRole('region',{name:'Historical rank source guides'})).getAllByRole('link').map(link=>link.getAttribute('href'));
        const pages=Math.ceil(HISTORICAL_RANK_GUIDES.length/12);
        expect(previous()).toBeDisabled();
        expect(urls()).toEqual(HISTORICAL_RANK_GUIDES.slice(0,12).map(guide=>guide.href));
        const allUrls:string[]=[];
        for(let page=1;page<=pages;page++){
            expect(urls()).toHaveLength(Math.min(12,HISTORICAL_RANK_GUIDES.length-(page-1)*12));
            expect(screen.getByRole('status')).toHaveTextContent(`Showing ${(page-1)*12+1}–${Math.min(page*12,HISTORICAL_RANK_GUIDES.length)} of ${HISTORICAL_RANK_GUIDES.length} matching source guides`);
            expect(screen.getByText(`Page ${page} of ${pages}`)).toBeInTheDocument();
            allUrls.push(...urls().map(url=>url??''));
            if(page<pages){
                fireEvent.click(next());
                expect(screen.getByRole('heading',{name:'Historical rank source guides'})).toHaveFocus();
            }
        }
        expect(allUrls).toEqual(HISTORICAL_RANK_GUIDES.map(guide=>guide.href));
        expect(next()).toBeDisabled();
        fireEvent.click(previous());
        expect(urls()).toEqual(HISTORICAL_RANK_GUIDES.slice((pages-2)*12,(pages-1)*12).map(guide=>guide.href));
    });
    it('filters the complete catalogue, resets later pages and keeps search focus',()=>{
        render(<HistoricalRankGuideHub/>);
        const next=()=>screen.getByRole('button',{name:'Next page'});
        fireEvent.click(next());
        const search=screen.getByLabelText('Exam, source or state');
        search.focus();
        const last=HISTORICAL_RANK_GUIDES[HISTORICAL_RANK_GUIDES.length-1]!;
        fireEvent.change(search,{target:{value:last.label}});
        const matches=matchingHistoricalGuides(last.label,'');
        expect(search).toHaveFocus();
        expect(screen.getByRole('status')).toHaveTextContent(`Showing 1–${Math.min(12,matches.length)} of ${matches.length} matching source guides`);
        expect(screen.getByRole('link',{name:`Open ${last.label} guide`})).toHaveAttribute('href',last.href);
        fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));
        fireEvent.click(next());
        const region=screen.getByLabelText('Region');
        const inRegion=matchingHistoricalGuides('',last.region);
        region.focus();
        fireEvent.change(region,{target:{value:last.region}});
        expect(region).toHaveFocus();
        expect(screen.getByRole('status')).toHaveTextContent(`Showing 1–${Math.min(12,inRegion.length)} of ${inRegion.length} matching source guides`);
        expect(within(screen.getByRole('region',{name:'Historical rank source guides'})).getAllByRole('link').map(link=>link.getAttribute('href'))).toEqual(inRegion.slice(0,12).map(guide=>guide.href));
        fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));
        expect(screen.getByRole('button',{name:'Previous page'})).toBeDisabled();
    });
});
