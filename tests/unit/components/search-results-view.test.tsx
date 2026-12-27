// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SearchResultsView, SearchScopeNavigation } from '@/components/search/search-results-view';
import type { SearchResponse } from '@/services/search.service';
import { publicPrefetchMode } from '@/lib/public-link-prefetch';
vi.mock('@/components/ui/intent-link', () => ({
    IntentLink: ({children,href,...props}: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props} data-intent-link="true">{children}</a>,
}));
const empty = {term:'IIT Delhi',groups:[],total:0,tookMs:10};
const examples = ['IIT Delhi','IIM Bangalore','B.Tech','NEET UG'];
const college = {type:'college' as const,id:'1',label:'Example Institute',url:'/colleges/example-institute',sublabel:'New Delhi',meta:'Government'};
const hit = {type:'college' as const,id:'2',label:'Other college',url:'/colleges/other-college'};
const result: SearchResponse = {...empty,total:2,groups:[{type:'college',label:'Colleges',hits:[college,hit]}]};

describe('search results view', () => {
    it('gives mobile-friendly native category links, preserving q and one current scope', () => {
        render(<SearchScopeNavigation term="IIT Delhi" scope="college" />);
        const nav = screen.getByRole('navigation',{name:'Filter search by content type'});
        expect(within(nav).getAllByRole('link')).toHaveLength(9);
        expect(within(nav).getByRole('link',{name:'Colleges'})).toHaveAttribute('aria-current','page');
        expect(within(nav).getByRole('link',{name:'Courses'})).toHaveAttribute('href','/search?q=IIT+Delhi&type=course');
        expect(within(nav).getByRole('link',{name:'All'})).toHaveAttribute('href','/search?q=IIT+Delhi');
    });
    it('shows actual recorded metadata, explicit unknowns, safe college compare links and scoped tool paths', () => {
        render(<SearchResultsView term="IIT Delhi" scope="college" result={result} examples={examples} />);
        expect(screen.getByRole('status')).toHaveTextContent('2 catalogue matches');
        expect(screen.getByText('New Delhi')).toBeInTheDocument();
        expect(screen.getByText('Government')).toBeInTheDocument();
        expect(screen.getAllByText('Not recorded')).toHaveLength(2);
        expect(screen.getByRole('link',{name:'Compare Example Institute'})).toHaveAttribute('href','/compare-colleges?colleges=example-institute');
        expect(screen.getByRole('link',{name:/Find your college match/})).toHaveAttribute('href','/college-match');
        expect(screen.getByRole('link',{name:/Browse Colleges/})).toHaveAttribute('href','/colleges?q=IIT%20Delhi');
    });
    it('distinguishes complete no-match from partial and unavailable results', () => {
        const {rerender}=render(<SearchResultsView term="IIT Delhi" scope="course" result={empty} examples={examples} />);
        expect(screen.getByRole('status')).toHaveTextContent('No matches found');
        expect(screen.getByRole('link',{name:'Search all categories'})).toHaveAttribute('href','/search?q=IIT+Delhi');
        expect(screen.getByRole('link',{name:'B.Tech'})).toHaveAttribute('href','/search?q=B.Tech&type=course');
        expect(screen.queryByRole('link',{name:'IIM Bangalore'})).toBeNull();
        rerender(<SearchResultsView term="IIT Delhi" scope="college" result={{...result,unavailable:true}} examples={examples} />);
        expect(screen.getByRole('status')).toHaveTextContent('2 catalogue matches (partial results)');
        expect(screen.getByRole('alert')).toHaveTextContent('The catalogue could not be fully searched');
        expect(screen.getByRole('link',{name:'Retry this search'})).toHaveAttribute('href','/search?q=IIT+Delhi&type=college');
        expect(screen.getByText('Example Institute')).toBeInTheDocument();
        rerender(<SearchResultsView term="IIT Delhi" result={{...empty,unavailable:true}} examples={examples} />);
        expect(screen.getByRole('status')).toHaveTextContent('Search temporarily unavailable');
        expect(screen.queryByText('No matches found')).toBeNull();
        expect(screen.queryByRole('link',{name:'IIM Bangalore'})).toBeNull();
    });
    it('separates catalogue and editorial counts, jumps to actual groups and keeps scope links canonical', () => {
        render(<SearchResultsView term="JEE Main" result={{...empty,total:3,groups:[
            {type:'exam',label:'Suggested',hits:[{type:'exam',id:'promotion',label:'Editorial portal guide',url:'/official-exam-resources',promoted:true}]},
            {type:'college',label:'Colleges',hits:[college,hit]},
        ]}} examples={examples} />);
        expect(screen.getByRole('status')).toHaveTextContent('2 catalogue matches · 1 editorial suggestion');
        const nav = screen.getByRole('navigation', {name:'Jump to displayed result groups'});
        expect(within(nav).getByRole('link',{name:'Editorial suggestions 1'})).toHaveAttribute('href','#search-results-group-0');
        expect(within(nav).getByRole('link',{name:'Colleges 2'})).toHaveAttribute('href','#search-results-group-1');
        for(const link of within(nav).getAllByRole('link')){expect(link).toHaveAttribute('data-intent-link','true');expect(publicPrefetchMode(link.getAttribute('href'))).toBe('none');}
        expect(screen.getByRole('link',{name:'Search only colleges'})).toHaveAttribute('href','/search?q=JEE+Main&type=college');
        expect(screen.getByRole('link',{name:'JoSAA historical ranks'})).toHaveAttribute('href','/josaa-cutoffs');
    });
    it.each([['city','Cities','/colleges/city'],['state','States','/colleges/state']] as const)('links empty %s scope to its actual public index', (scope, label, href) => {
        const {rerender}=render(<SearchResultsView term="" scope={scope} result={null} examples={examples} />);
        expect(screen.getByRole('link',{name:'Browse '+label})).toHaveAttribute('href',href);
        rerender(<SearchResultsView term="unknown" scope={scope} result={{...empty,term:'unknown'}} examples={examples} />);
        expect(screen.getByRole('link',{name:'Browse directory without keyword'})).toHaveAttribute('href',href);
    });
    it.each([
        ['WBJEE','/wbjee-historical-ranks'],
        ['JoSAA IIIT','/josaa-iiit-gfti-historical-ranks'],
        ['IIIT ECE','/josaa-iiit-gfti-historical-ranks'],
        ['JoSAA NIT','/josaa-nit-historical-ranks'],
        ['mht   cet','/maharashtra-cap-cutoffs'],
        ['Maharashtra MBBS','/maharashtra-health-historical-cutoffs'],
        ['Telangana EAPCET','/telangana-eapcet-cutoffs'],
        ['Gujarat ACPC','/gujarat-acpc-cutoffs'],
        ['TNEA vocational','/tnea-vocational-cutoffs'],
        ['Karnataka KCET','/karnataka-kcet-cutoffs'],
        ['Karnataka PGCET MBA','/karnataka-pgcet-historical-ranks'],
        ['Kerala KEAM','/kerala-keam-cutoffs'],
        ['Kerala architecture','/kerala-architecture-historical-ranks'],
        ['Kerala B.Pharm','/kerala-pharmacy-historical-ranks'],
        ['JENPAS UG','/jenpas-ug-historical-ranks'],
        ['JECA MCA','/jeca-mca-historical-ranks'],
        ['WBJEE Pharmacy','/wbjee-pharmacy-historical-ranks'],
        ['ANM GNM','/anm-gnm-historical-ranks'],
        ['JEMScN','/jemscn-historical-ranks'],
        ['JELET','/jelet-lateral-entry-historical-ranks'],
        ['Tamil Nadu MBA','/tamil-nadu-mba-historical-ranks'],
        ['Tamil Nadu MCA','/tamil-nadu-mca-historical-ranks'],
        ['Tamil Nadu MCA marks','/tamil-nadu-mca-historical-marks'],
        ['Maharashtra BBA','/maharashtra-ug-management-historical-merit'],
        ['Maharashtra BCA','/maharashtra-bca-historical-merit'],
        ['Maharashtra BBA State','/maharashtra-ug-management-state-historical-merit'],
        ['Maharashtra BCA State','/maharashtra-bca-state-historical-merit'],
        ['Kerala AYUSH','/kerala-ayush-allied-historical-ranks'],
        ['Kerala MBBS','/kerala-medical-historical-ranks'],
        ['Kerala PG medical','/kerala-pg-medical-historical-ranks'],
        ['Kerala PG dental','/kerala-pg-dental-historical-ranks'],
        ['Kerala LL.M','/kerala-llm-historical-ranks'],
        ['Kerala PG nursing','/kerala-pg-nursing-historical-ranks'],
        ['Odisha OJEE','/odisha-ojee-cutoffs'],
        ['Bihar UGEAC','/bihar-ugeac-cutoffs'],
        ['MP DTE','/mp-dte-cutoffs'],
        ['AP EAPCET','/ap-eapcet-cutoffs'],
        ['Chhattisgarh DTE','/chhattisgarh-dte-cutoffs'],
        ['Punjab PTU','/punjab-ptu-cutoffs'],
        ['Haryana HSTES','/haryana-hstes-cutoffs'],
        ['Himachal HPCET','/himachal-hpcet-cutoffs'],
        ['GGSIPU MBA','/ipu-mba-historical-ranks'],
        ['GGSIPU B.Tech','/ipu-btech-historical-ranks'],
        ['JAC Delhi','/jac-delhi-cutoffs'],
        ['NIFT UG','/nift-ug-historical-ranks'],
        ['NIFT PG','/nift-pg-historical-ranks'],
        ['UCEED','/uceed-bdes-historical-ranks'],
        ['CCMT GATE','/ccmt-gate-historical-scores'],
        ['CCMN JAM','/ccmn-jam-historical-results'],
    ])('offers exact %s source navigation but does not fabricate a match', (term, href) => {
        render(<SearchResultsView term={term} scope="exam" result={{...empty,term}} examples={examples} />);
        expect(screen.getByRole('status')).toHaveTextContent('No matches found');
        expect(document.querySelector(`a[href="${href}"]`)).toBeInTheDocument();
    });
    it('distinguishes editorial suggestions and removes unusable external links from the displayed count', () => {
        render(<SearchResultsView term="IIT Delhi" result={{...empty,total:2,groups:[{type:'college',label:'Suggested',hits:[
            {...college,promoted:true}, {...hit,url:'https://outside.example/'}]}]}} examples={examples} />);
        expect(screen.getByRole('heading',{name:'Editorial suggestions'})).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('1 editorial suggestion');
        expect(screen.getByText('Editorial suggestion')).toBeInTheDocument();
        expect(screen.queryByText('Government')).toBeNull();
        expect(screen.queryByText('Other college')).toBeNull();
        expect(screen.queryByRole('link',{name:'Compare Example Institute'})).toBeNull();
    });
});

it('offers a private cost-planning utility for the exact manual planning intent, not a fabricated result', () => {
    render(<SearchResultsView term="education cost planner" result={{...empty, term:'education cost planner'}} examples={examples} />);
    const tool = screen.getByRole('link', { name: /Education cost planner/ });
    expect(tool).toHaveAttribute('href', '/education-cost-planner');
    expect(screen.getByText('These tools are available regardless of the search result.')).toBeInTheDocument();
});
