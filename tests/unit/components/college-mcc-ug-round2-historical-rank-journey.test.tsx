// @vitest-environment jsdom
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import crosswalk from '../../../data/verified/college-mcc-ug-round2-historical-guide-crosswalk.json';
import {CollegeHistoricalRankJourney} from '@/components/colleges/college-historical-rank-journey';
import {getCollegeMccUgRound2HistoricalRankGuide} from '@/lib/college-mcc-ug-round2-historical-rank-guides';
import {getCollegeMccHistoricalRankGuide} from '@/lib/college-mcc-historical-rank-guides';
import Page from '@/app/(public)/neet-ug-mcc-round2-historical-ranks/page';
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/lib/seo/metadata',()=>({buildMetadata:()=>({})}));
afterEach(cleanup);
const profile=(r:typeof crosswalk.rows[number])=>({_id:'public-college',slug:r.slug,name:r.name,cityName:r.city,stateName:r.state,ownership:r.ownership,contact:{website:r.website},dataSourceNote:r.exactSourceMarker,status:'published',isDeleted:false});
it('separately displays the prior and Round 2 guides with the PwD-only limitation and no category or rank choice',()=>{
    const c=profile(crosswalk.rows[0]!),r1=getCollegeMccHistoricalRankGuide(c)!,g=getCollegeMccUgRound2HistoricalRankGuide(c)!;
    render(<CollegeHistoricalRankJourney guide={null} mccGuide={r1} mccUgRound2Guide={g}/>);
    expect(screen.getByRole('link',{name:'Open MBBS · Open Seat Quota evidence'})).toHaveAttribute('href',r1.scopes[0]!.href);
    expect(screen.getByRole('link',{name:'Open Round 2 · MBBS · Open Seat Quota evidence'})).toHaveAttribute('href',g.scopes[0]!.href);
    expect(screen.getByText(/Only PwD-category results are observed here/)).toBeVisible();
    expect(screen.getByText(/Observed allotted categories: OBC PwD, Open PwD/)).toBeVisible();
    expect(screen.getByText(/0 fresh and 2 upgraded allotments/)).toBeVisible();
    expect(screen.queryByText(/No exact institution match/)).toBeNull();
});
it('MAIDS keeps All India and Delhi University BDS distinct and exact server-filtered landing category remains user-selected',async()=>{
    const c=profile(crosswalk.rows[1]!),g=getCollegeMccUgRound2HistoricalRankGuide(c)!;
    const {unmount}=render(<CollegeHistoricalRankJourney guide={null} mccUgRound2Guide={g}/>);
    expect(screen.getByRole('link',{name:'Open Round 2 · BDS · All India evidence'})).toHaveAttribute('href',g.scopes[0]!.href);
    expect(screen.getByRole('link',{name:'Open Round 2 · BDS · Delhi University Quota evidence'})).toHaveAttribute('href',g.scopes[1]!.href);
    expect(screen.queryByText(/Only PwD-category results/)).toBeNull();unmount();
    for(const s of g.scopes){
        const q=Object.fromEntries(new URL(s.href,'https://local.invalid').searchParams);
        const {container,unmount:remove}=render(await Page({searchParams:Promise.resolve(q)}));
        expect(container.querySelector('input[name="institution"]')).toHaveValue(g.institutionLabel);
        expect(screen.getByLabelText('Exact programme')).toHaveValue('BDS');
        expect(screen.getByLabelText('Allotted quota')).toHaveValue(s.quota);
        expect(screen.getByLabelText('Allotted seat category')).toHaveValue('');
        const list=screen.getByRole('list',{name:/Round 2/});
        expect(within(list).getAllByRole('listitem')).toHaveLength(s.groups);
        expect(within(list).getAllByRole('heading',{level:3}).every(n=>n.textContent===g.institutionLabel)).toBe(true);
        remove();
    }
});
