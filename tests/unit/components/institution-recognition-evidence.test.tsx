// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import rows from '../../../data/verified/institution-recognition-evidence-1.json';
import {InstitutionRecognitionEvidencePanel} from '@/components/colleges/institution-recognition-evidence';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/content-blocks',()=>({SectionCard:({title,children}:React.PropsWithChildren<{title:string}>)=><section><h2>{title}</h2>{children}</section>}));
describe('recognition evidence panel',()=>{
 it('displays historical annexure status and exact source record, not a current accreditation claim',()=>{
    const r=rows.institutions.find(r=>r.ugc&&r.naac?.kind==='parliament-list')!;
    render(<InstitutionRecognitionEvidencePanel evidence={r}/>);
    expect(screen.getByText('Historical university accreditation listing on 2024-12-18')).toBeInTheDocument();
    expect(screen.getByText('Not printed in this historical list')).toBeInTheDocument();
    expect(screen.getByRole('link',{name:'View exact UGC source record'})).toHaveAttribute('href','/official-institution-catalogue/university/'+r.ugc!.sourceId);
    expect(screen.getByRole('link',{name:'Open official UGC accreditation annexure (PDF)'})).toHaveAttribute('href',r.naac!.sourceUrl);
 });
 it('renders direct certificate printed validity, not a live badge, and hides missing evidence',()=>{
    const r=rows.institutions.find(r=>r.identity.sourceId==='IR-O-U-0120')!;
    const {container,rerender}=render(<InstitutionRecognitionEvidencePanel evidence={r}/>);
    expect(screen.getByText('2030-08-07')).toBeInTheDocument();
    expect(screen.getByText(/not a live regulator-status check/)).toBeInTheDocument();
    expect(screen.getByRole('link',{name:'Open institution-hosted NAAC certificate'})).toHaveAttribute('href',r.naac!.sourceUrl);
    rerender(<InstitutionRecognitionEvidencePanel evidence={null}/>);
    expect(container).toBeEmptyDOMElement();
 });
});
