// @vitest-environment jsdom
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import crosswalk from '../../../data/verified/college-mcc-ug-historical-guide-crosswalk.json';
import {CollegeHistoricalRankJourney} from '@/components/colleges/college-historical-rank-journey';
import {getCollegeMccHistoricalRankGuide} from '@/lib/college-mcc-historical-rank-guides';
import Page from '@/app/(public)/neet-ug-mcc-historical-ranks/page';
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/lib/seo/metadata',()=>({buildMetadata:()=>({})}));
afterEach(cleanup);
const row=crosswalk.rows[1];
const guide=getCollegeMccHistoricalRankGuide({_id:'public-college',slug:row.slug,name:row.name,cityName:row.city,stateName:row.state,ownership:row.ownership,contact:{website:row.website},dataSourceNote:row.exactSourceMarker,status:'published',isDeleted:false})!;

it('shows only reviewed exact medical scopes with independently linked source and no applicant category or rank',()=>{
    render(<CollegeHistoricalRankJourney guide={null} mccGuide={guide}/>);
    expect(screen.getByText(row.institutionLabel)).toBeInTheDocument();
    expect(screen.getByText(/Reviewed MCC institution code 200451/)).toBeInTheDocument();
    expect(screen.getByRole('link',{name:'Open BDS · All India evidence'})).toHaveAttribute('href',guide.scopes[0].href);
    expect(screen.getByRole('link',{name:'Open BDS · Delhi University Quota evidence'})).toHaveAttribute('href',guide.scopes[1].href);
    expect(screen.getByRole('link',{name:/Official matrix identity source.*All India/})).toHaveAttribute('href',row.scopes[0].matrixSource);
    expect(screen.queryByText(/No exact institution match/)).not.toBeInTheDocument();
    expect(screen.getByText(/not current vacancies, personal eligibility or admission chances/)).toBeInTheDocument();
});
it('lands on the exact server-filtered source route, preserves the full issuer label in the GET form, and never preselects category',async()=>{
    const query=Object.fromEntries(new URL(guide.scopes[0].href,'https://example.invalid').searchParams);
    const {container,rerender}=render(await Page({searchParams:Promise.resolve(query)}));
    expect(screen.getByText('Exact source institution filter')).toBeInTheDocument();
    expect(container.querySelector('input[name="institution"]')).toHaveValue(row.institutionLabel);
    expect(screen.getByLabelText('Exact programme')).toHaveValue('BDS');
    expect(screen.getByLabelText('Allotted quota')).toHaveValue('All India');
    expect(screen.getByLabelText('Allotted seat category')).toHaveValue('');
    const list=screen.getByRole('list',{name:/Historical MCC NEET UG/});
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).getAllByRole('heading',{level:3}).every(node=>node.textContent===row.institutionLabel)).toBe(true);
    expect(screen.queryByLabelText(/Your compatible NEET UG overall rank/)).not.toBeInTheDocument();
    const clear=screen.getByRole('link',{name:'Clear exact institution filter'});
    const url=new URL(clear.getAttribute('href')!,'https://example.invalid');
    expect(url.searchParams.has('institution')).toBe(false);
    expect(url.searchParams.get('programme')).toBe('BDS');
    expect(url.searchParams.get('quota')).toBe('All India');
    rerender(await Page({searchParams:Promise.resolve({...query,institution:[row.institutionLabel,row.institutionLabel]})}));
    expect(screen.getByRole('alert')).toHaveTextContent('unrecognised or repeated');
    expect(screen.queryByRole('list',{name:/Historical MCC NEET UG/})).not.toBeInTheDocument();
});
