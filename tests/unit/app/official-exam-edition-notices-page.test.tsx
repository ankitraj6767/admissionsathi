// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import Detail from '@/app/(public)/official-exam-catalogue/[slug]/page';
import Catalogue from '@/app/(public)/official-exam-catalogue/page';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
afterEach(cleanup);
describe('source-only exam edition announcements',()=>{
    it('shows UID 2027 notice separately from historical base; source-linked, no canonical claims',async()=>{
        const {container}=render(await Detail({params:Promise.resolve({slug:'uid-dat'})}));
        expect(screen.getByRole('heading',{name:'Newer 2027 issuer edition'})).toBeInTheDocument();
        expect(screen.getByText(/Base catalogue source: 2026 edition/)).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Tier I online UID DAT'})).toBeInTheDocument();
        expect(container.querySelector('time[datetime="2027-01-03"]')).toBeInTheDocument();
        expect(container.querySelector('time[datetime="2027-01-04"]')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Read additional issuer notice/})).toHaveAttribute('href','https://uid.edu.in/admission/');
    });
    it('renders CMI precision only once in the existing timeline; no invented application date',async()=>{
        const {container}=render(await Detail({params:Promise.resolve({slug:'cmi-entrance'})}));
        expect(screen.getByRole('heading',{name:'2027 issuer time confirmation'})).toBeInTheDocument();
        expect(container.querySelectorAll('time[datetime="2027-05-15T14:00:00+05:30"]')).toHaveLength(1);
        expect(container.querySelector('time[datetime="2027-05-15"]')).toBeNull();
        expect(container.querySelector('time[datetime="2027-03-01"]')).toBeNull();
        expect(screen.getByText(/no exact application day is asserted/)).toBeInTheDocument();
    });
    it('source list highlights UID newer edition without a second identity card',async()=>{
        render(await Catalogue({searchParams:Promise.resolve({q:'UID DAT'})}));
        expect(screen.getByRole('heading',{name:'1–1 of 1 source exam identities'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'View newer edition notice'})).toHaveAttribute('href','/official-exam-catalogue/uid-dat');
    });
});
