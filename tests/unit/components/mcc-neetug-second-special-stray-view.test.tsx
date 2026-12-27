// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import Page from '@/app/(public)/neet-ug-mcc-second-special-stray-ranks/page';
import {MCC_SECOND_STRAY_URL,MCC_SECOND_STRAY_EVIDENCE as evidence} from '@/lib/mcc-neetug-second-special-stray';
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:React.ReactNode})=><a href={href}>{children}</a>}));
vi.mock('@/lib/seo/metadata',()=>({buildMetadata:()=>({})}));
afterEach(cleanup);
const list=()=>screen.getByRole('list',{name:'Second special stray historical allotment groups'});
const quota=()=>screen.getByLabelText('Allotted quota');
const category=()=>screen.getByLabelText('Allotted seat category');
const rank=()=>screen.getByLabelText('Compatible NEET UG overall rank (optional)');
const confirmation=()=>screen.getByRole('checkbox',{name:/I confirm my rank/});

it('renders exact later-round source coverage and every group with literal source page links',()=>{
    render(<Page/>);
    expect(screen.getByRole('heading',{level:1})).toHaveTextContent('second special stray MBBS historical ranks');
    const cards=within(list()).getAllByRole('listitem');
    expect(cards).toHaveLength(26);
    expect(screen.getByText(/270 observed records were Self-Financed Merit Seat/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Compatible NEET UG overall rank (optional)')).not.toBeInTheDocument();
    expect(screen.getByRole('link',{name:'Full 16-page source PDF ↗'})).toHaveAttribute('href',MCC_SECOND_STRAY_URL);
    for(const [index,row] of evidence.rows.entries()){
        const card=cards[index];
        expect(card.querySelector('h3')).toHaveTextContent(row.institution);
        expect(card.querySelector('a')).toHaveAttribute('href',MCC_SECOND_STRAY_URL+'#page='+row.firstPage);
    }
});
it('only compares exact observed quota/category combinations after fresh confirmation and never truncates invalid rank',()=>{
    render(<Page/>);
    fireEvent.change(quota(),{target:{value:'All India'}});
    expect(within(category()).getAllByRole('option').map(node=>node.textContent)).toEqual(['All source categories','OBC','Open PwD','SC']);
    expect(screen.queryByLabelText('Compatible NEET UG overall rank (optional)')).not.toBeInTheDocument();
    fireEvent.change(category(),{target:{value:'SC'}});
    expect(within(list()).getAllByRole('listitem')).toHaveLength(2);
    fireEvent.change(rank(),{target:{value:'1'}});
    expect(screen.queryByText('Complete filtered source selection')).not.toBeInTheDocument();
    fireEvent.click(confirmation());
    expect(screen.getByText('Complete filtered source selection')).toBeInTheDocument();
    expect(within(list()).getAllByText('At or better than last observed rank')).toHaveLength(2);
    fireEvent.change(rank(),{target:{value:'10000000'}});
    expect(rank()).toHaveValue('10000000');expect(rank()).toHaveAttribute('aria-invalid','true');
    expect(within(list()).queryByText('At or better than last observed rank')).not.toBeInTheDocument();
    fireEvent.change(quota(),{target:{value:'Self-Financed Merit Seat'}});
    expect(category()).toHaveValue('');
    expect(within(category()).getAllByRole('option').map(node=>node.textContent)).toEqual(['All source categories','Open']);
    fireEvent.change(category(),{target:{value:'Open'}});
    expect(rank()).toHaveValue('');expect(confirmation()).not.toBeChecked();
});
it('supports complete source filtering, explicit no-match view, full restore, and rank input stays out of links',()=>{
    render(<Page/>);
    fireEvent.change(quota(),{target:{value:'Self-Financed Merit Seat'}});
    fireEvent.change(category(),{target:{value:'Open'}});
    expect(within(list()).getAllByRole('listitem')).toHaveLength(21);
    fireEvent.change(rank(),{target:{value:'9999999'}});
    fireEvent.click(confirmation());
    const only=screen.getByRole('checkbox',{name:/Show only groups/});
    fireEvent.click(only);
    expect(within(list()).queryByRole('listitem')).not.toBeInTheDocument();
    expect(screen.getByText(/No groups are at or better/)).toBeInTheDocument();
    fireEvent.click(only);
    expect(within(list()).getAllByRole('listitem')).toHaveLength(21);
    expect(Array.from(document.links).every(link=>!link.href.includes('9999999'))).toBe(true);
    fireEvent.change(screen.getByLabelText('Institution name'),{target:{value:'not-existing-unique-institution'}});
    expect(screen.getByText(/No source group matches/)).toBeInTheDocument();
});
