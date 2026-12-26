// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,expect,it,vi} from 'vitest';
import {CollegeHistoricalRankJourney} from '@/components/colleges/college-historical-rank-journey';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));

describe('College historical guide journey',()=>{
    it('shows exact source coverage and accessible source links without asserting chance or eligibility',()=>{
        render(<CollegeHistoricalRankJourney guide={{href:'/josaa-iiit-gfti-historical-ranks',title:'JoSAA IIIT/GFTI historical ranks',sourceScope:'GFTI',year:2026,round:5,filterLabel:'Assam University, Silchar',sourceUrl:'https://josaa.nic.in/or-cr/'}}/>);
        expect(screen.getByText('Assam University, Silchar')).toBeInTheDocument();
        expect(screen.getByText(/Matched source coverage.*2026.*Round 5/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Open JoSAA IIIT/GFTI historical ranks'})).toHaveAttribute('href','/josaa-iiit-gfti-historical-ranks');
        expect(screen.getByRole('link',{name:/Official JoSAA archive/})).toHaveAttribute('rel','noopener noreferrer');
        expect(screen.getByText(/not proof of current eligibility, seat availability or admission/)).toBeInTheDocument();
    });
    it('falls back to general evidence navigation without implying a source match or absence of cutoffs',()=>{
        render(<CollegeHistoricalRankJourney guide={null}/>);
        expect(screen.getByText(/No exact institution match is available/)).toBeInTheDocument();
        expect(screen.queryByText(/Matched source coverage/)).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Browse historical source guides'})).toHaveAttribute('href','/historical-admission-ranks');
        expect(screen.getByRole('link',{name:'Find the official counselling authority'})).toHaveAttribute('href','/counselling-authorities');
    });
});
