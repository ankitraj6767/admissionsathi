// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import rows from '../../../data/verified/institution-seat-evidence-1.json';
import {InstitutionSeatEvidencePanel} from '@/components/colleges/institution-seat-evidence';
vi.mock('@/components/shared/content-blocks',()=>({SectionCard:({title,children}:React.PropsWithChildren<{title:string}>)=><section><h2>{title}</h2>{children}</section>}));
describe('official seat references UI',()=>{
 it('clearly separates approved dated capacity, past final matrix, and original MCC quota counts',()=>{
    const rims=rows.institutions.find(r=>r.identity.sourceId==='issuer-rims-imphal')!;
    render(<InstitutionSeatEvidencePanel evidence={rims}/>);
    expect(screen.getByRole('heading',{name:'AY 2026–27 · dated regulator-approved MBBS intake'})).toBeInTheDocument();
    expect(screen.getByRole('heading',{name:'AY 2025–26 · historical final MBBS matrix'})).toBeInTheDocument();
    expect(screen.getByRole('heading',{name:'MCC NEET UG 2026 · original Round 1 matrix'})).toBeInTheDocument();
    expect(screen.getByText(/not current vacancies or the regulator/)).toBeInTheDocument();
    expect(screen.getByText(/Unlisted categories are not assumed to be zero/)).toBeInTheDocument();
 });
 it('does not invent current regulator capacity for an INI and retains incomplete printed quota label',()=>{
    const aiims=rows.institutions.find(r=>r.identity.sourceId==='IR-D-N-15')!;
    const {rerender,container}=render(<InstitutionSeatEvidencePanel evidence={aiims}/>);
    expect(screen.queryByRole('heading',{name:'AY 2026–27 · dated regulator-approved MBBS intake'})).toBeNull();
    const maids=rows.institutions.find(r=>r.identity.sourceId==='IR-N-C-28507')!;
    rerender(<InstitutionSeatEvidencePanel evidence={maids}/>);
    expect(screen.getByText(/Quota label is incomplete/)).toBeInTheDocument();
    rerender(<InstitutionSeatEvidencePanel evidence={null}/>);
    expect(container).toBeEmptyDOMElement();
 });
});
