// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import Page from '@/app/(public)/neet-pg-historical-qualification/page';
import {NEET_PG_2025_INITIAL_SOURCE,NEET_PG_2025_REVISED_SOURCE,MCC_PG_2026_ADVISORY} from '@/lib/neet-pg-historical-qualification';
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:React.ReactNode})=><a href={href}>{children}</a>}));
vi.mock('@/lib/seo/metadata',()=>({buildMetadata:()=>({})}));
afterEach(cleanup);

it('uses the explicitly selected policy stage with an unchanged 2025 score and exact issuer notice',()=>{
    render(<Page/>);
    const policy=screen.getByLabelText('Historical policy stage');
    const category=screen.getByLabelText('Exact NBEMS category label');
    const score=screen.getByLabelText('NEET PG 2025 scorecard marks (out of 800)');
    fireEvent.change(score,{target:{value:'120'}});
    expect(screen.getByRole('status')).toHaveTextContent('Choose both');
    fireEvent.change(policy,{target:{value:'initial'}});
    fireEvent.change(category,{target:{value:'general-ews'}});
    expect(screen.getByRole('status')).toHaveTextContent('Below the published historical score threshold');
    expect(screen.getByRole('status')).toHaveTextContent('276/800');
    expect(within(screen.getByRole('status')).getByRole('link')).toHaveAttribute('href',NEET_PG_2025_INITIAL_SOURCE);
    fireEvent.change(policy,{target:{value:'revised-third-round'}});
    expect(score).toHaveValue('120');
    expect(screen.getByRole('status')).toHaveTextContent('Meets the published historical score threshold');
    expect(screen.getByRole('status')).toHaveTextContent('103/800');
    expect(within(screen.getByRole('status')).getByRole('link')).toHaveAttribute('href',NEET_PG_2025_REVISED_SOURCE);
    expect(screen.getByRole('status')).toHaveTextContent('does not establish overall rank');
});
it('honors the revised negative threshold without truncation and never enables a 2026 score policy',()=>{
    render(<Page/>);
    const policy=screen.getByLabelText('Historical policy stage');
    const category=screen.getByLabelText('Exact NBEMS category label');
    const score=screen.getByLabelText('NEET PG 2025 scorecard marks (out of 800)');
    fireEvent.change(policy,{target:{value:'revised-third-round'}});
    fireEvent.change(category,{target:{value:'sc-st-obc'}});
    fireEvent.change(score,{target:{value:'-40'}});
    expect(screen.getByRole('status')).toHaveTextContent('exactly at the threshold');
    fireEvent.change(score,{target:{value:'-400'}});
    expect(score).toHaveValue('-400');
    expect(score).toHaveAttribute('aria-invalid','true');
    expect(screen.getByRole('status')).not.toHaveTextContent('Meets the published historical score threshold');
    expect(within(policy).getAllByRole('option').map(item=>item.getAttribute('value'))).toEqual(['','initial','revised-third-round']);
    expect(screen.getByRole('link',{name:'MCC 3 Dec 2026 advisory ↗'})).toHaveAttribute('href',MCC_PG_2026_ADVISORY);
    expect(screen.getByText(/numeric score criteria have not been independently verified/)).toBeInTheDocument();
});
