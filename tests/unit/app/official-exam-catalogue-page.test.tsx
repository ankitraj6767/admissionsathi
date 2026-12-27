// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Page,{generateMetadata} from '@/app/(public)/official-exam-catalogue/page';

vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
afterEach(cleanup);
describe('official source catalogue page',()=>{
    it('renders a bounded page of identities, not a canonical exam count or guessed profile links',async()=>{
        const props={searchParams:Promise.resolve({})};
        const {container}=render(await Page(props));
        expect(screen.getByRole('heading',{name:'Exam identity catalogue'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'1–24 of 1003 source exam identities'})).toBeInTheDocument();
        expect(screen.getAllByRole('heading',{level:3})).toHaveLength(24);
        expect(screen.getByText(/not the live published exam count/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href','/official-exam-catalogue?page=2');
        expect(container.querySelector('a[href^="/exams/"]')).toBeNull();
        const issuerLinks=Array.from(container.querySelectorAll('a[href]')).filter(link=>link.textContent?.includes('Read issuer evidence'));
        expect(issuerLinks).toHaveLength(24);
        for(const link of issuerLinks){
            expect(link).toHaveAttribute('href',expect.stringMatching(/^https:\/\//));
            expect(link).toHaveAttribute('rel','noopener noreferrer');
        }
        expect((await generateMetadata(props)).robots).toMatchObject({index:true});
    });
    it('exact alias/level/category/year match and query variant noindex',async()=>{
        const props={searchParams:Promise.resolve({q:'KCET',level:'State',category:'Engineering',year:'2026'})};
        render(await Page(props));
        expect(screen.getByRole('heading',{name:'1–1 of 1 source exam identities'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Karnataka Undergraduate Common Entrance Test'})).toBeInTheDocument();
        expect(screen.getByText('2 issuer calendar milestones')).toBeInTheDocument();
        const m=await generateMetadata(props);
        expect(m.robots).toMatchObject({index:false,follow:true});
        expect(m.alternates?.canonical).toBe('/official-exam-catalogue');
    });
    it('shows four distinct Woxsen identities with issuer links and no invented calendar dates',async()=>{
        render(await Page({searchParams:Promise.resolve({q:'Woxsen University'})}));
        expect(screen.getByRole('heading',{name:'1–4 of 4 source exam identities'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Woxsen Joint Engineering Entrance Test'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Woxsen Aptitude Test'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Woxsen Design Test'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Woxsen Law Aptitude Test'})).toBeInTheDocument();
        expect(screen.getAllByText(/No structured calendar dates in this reviewed record/)).toHaveLength(4);
        for(const link of screen.getAllByRole('link',{name:'Read issuer evidence (opens in new tab)'})){
            expect(link).toHaveAttribute('href','https://woxsen.edu.in/admissions/eligibilty');
            expect(link).toHaveAttribute('rel','noopener noreferrer');
        }
    });
    it('shows distinct Khalsa LL.M. and KUCET source mechanisms with exact historical notices',async()=>{
        render(await Page({searchParams:Promise.resolve({q:'Khalsa KUCET'})}));
        expect(screen.getByRole('heading',{name:'1–1 of 1 source exam identities'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Khalsa University Common Entrance Test'})).toBeInTheDocument();
        expect(screen.getByText('2 issuer calendar milestones')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Read issuer evidence (opens in new tab)'})).toHaveAttribute('href','https://khalsauniversity.ac.in/upload/2026/enterance/enterance-exam-socialscis-bscess.pdf#page=1');
    });
    it('shows one vocational IIPCET source family and retains the exact issuer link',async()=>{
        render(await Page({searchParams:Promise.resolve({q:'IIPCET'})}));
        expect(screen.getByRole('heading',{name:'1–1 of 1 source exam identities'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Indian Institute of Packaging Common Entrance Test'})).toBeInTheDocument();
        expect(screen.getByText('5 issuer calendar milestones')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Read issuer evidence (opens in new tab)'})).toHaveAttribute('href','https://iiponline.iip-in.com/UI/Pages/MS-Instructions.aspx');
    });
    it('empty exact filter explains missing coverage without generating fabricated exam',async()=>{
        render(await Page({searchParams:Promise.resolve({q:'not-an-exam-record'})}));
        expect(screen.getByRole('heading',{name:'No matching source exam identities'})).toBeInTheDocument();
        expect(screen.getByText(/not proof that an exam does not exist/)).toBeInTheDocument();
        expect(screen.queryByRole('link',{name:/Read issuer evidence/})).not.toBeInTheDocument();
    });
});
