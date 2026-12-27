// @vitest-environment jsdom
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import crosswalk from '../../../data/verified/college-mcc-pg-historical-guide-crosswalk.json';
import {CollegeHistoricalRankJourney} from '@/components/colleges/college-historical-rank-journey';
import {getCollegeMccPgHistoricalRankGuide} from '@/lib/college-mcc-pg-historical-rank-guides';
import Round1Page from '@/app/(public)/neet-pg-mcc-historical-ranks/page';
import Round2Page from '@/app/(public)/neet-pg-mcc-round2-historical-ranks/page';
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/lib/seo/metadata',()=>({buildMetadata:()=>({})}));
afterEach(cleanup);
const row=crosswalk.rows[0];
const guide=(await getCollegeMccPgHistoricalRankGuide({_id:'public',slug:row.slug,name:row.name,cityName:row.city,stateName:row.state,ownership:row.ownership,contact:{website:row.website},dataSourceNote:row.exactSourceMarker,status:'published',isDeleted:false}))!;

it('renders distinct round links plus identity source without rank, category, odds or widened identity',()=>{
    render(<CollegeHistoricalRankJourney guide={null} mccPgGuide={guide}/>);
    expect(screen.getByText(row.round1InstitutionLabel)).toBeInTheDocument();
    expect(screen.getByText(row.round2InstitutionLabel)).toBeInTheDocument();
    expect(screen.getByRole('link',{name:/Official PG seat matrix identity source/})).toHaveAttribute('href',row.matrixSource);
    expect(screen.getByRole('link',{name:'Open PG Round 1 · All India evidence'})).toHaveAttribute('href',guide.rounds[0].href);
    expect(screen.getByRole('link',{name:'Open PG Round 2 · All India evidence'})).toHaveAttribute('href',guide.rounds[1].href);
    expect(screen.getByText(/fresh and upgraded allotments, not retained seats/)).toBeInTheDocument();
    expect(screen.queryByText(/No exact institution match/)).not.toBeInTheDocument();
});
for(const round of guide.rounds){
    it('lands on exact Round '+round.round+' server results and retains literal institution on GET form',async()=>{
        const Page=round.round===1?Round1Page:Round2Page;
        const query=Object.fromEntries(new URL(round.href,'https://example.invalid').searchParams);
        const {container,rerender}=render(await Page({searchParams:Promise.resolve(query)}));
        expect(screen.getByText('Exact source institution filter')).toBeInTheDocument();
        expect(container.querySelector('input[name="institution"]')).toHaveValue(round.institutionLabel);
        expect(screen.getByLabelText('Exact programme')).toHaveValue(row.programme);
        expect(screen.getByLabelText('Allotted quota')).toHaveValue('All India');
        expect(screen.getByLabelText('Allotted seat category')).toHaveValue('');
        const list=screen.getByRole('list',{name:/Historical MCC NEET PG|Round 2 historical/i});
        expect(within(list).getAllByRole('listitem')).toHaveLength(round.groups);
        expect(within(list).getAllByRole('heading',{level:3}).every(node=>node.textContent===round.institutionLabel)).toBe(true);
        expect(screen.queryByLabelText(/Your compatible NEET PG overall rank/)).not.toBeInTheDocument();
        const clear=new URL(screen.getByRole('link',{name:'Clear exact institution filter'}).getAttribute('href')!,'https://example.invalid');
        expect(clear.searchParams.has('institution')).toBe(false);
        expect(clear.searchParams.get('programme')).toBe(row.programme);
        expect(clear.searchParams.get('quota')).toBe('All India');
        rerender(await Page({searchParams:Promise.resolve({...query,institution:[round.institutionLabel,round.institutionLabel]})}));
        expect(screen.getByRole('alert')).toHaveTextContent('unrecognised or repeated');
        expect(screen.queryByRole('list',{name:/Historical MCC NEET PG|Round 2 historical/i})).not.toBeInTheDocument();
    });
}
