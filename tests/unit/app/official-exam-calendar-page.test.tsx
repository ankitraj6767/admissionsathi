// @vitest-environment jsdom
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import Page,{generateMetadata} from '@/app/(public)/official-exam-calendar/page';
import Detail from '@/app/(public)/official-exam-catalogue/[slug]/page';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
afterEach(cleanup);
describe('source calendar route',()=>{
    it('renders the bounded 36-row page, explicit source counts and direct issuer notices',async()=>{
        const props={searchParams:Promise.resolve({})};
        const {container}=render(await Page(props));
        expect(screen.getByRole('heading',{name:'Exam source calendar'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'1–36 of 1092 source milestones'})).toBeInTheDocument();
        expect(container.querySelectorAll('h3')).toHaveLength(36);
        expect(screen.getByText(/not live admission status/)).toBeInTheDocument();
        expect(screen.getByText(/not proof that applications are open/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'Next'})).toHaveAttribute('href','/official-exam-calendar?page=2');
        const links=container.querySelectorAll('a[href^="https://"]');
        expect(links).toHaveLength(36);
        links.forEach(link=>{expect(link).toHaveAttribute('href',expect.stringMatching(/^https:\/\//));expect(link).toHaveAttribute('rel','noopener noreferrer');});
        expect(container.querySelector('a[href^="/exams/"]')).toBeNull();
        expect((await generateMetadata(props)).robots).toMatchObject({index:true});
    },15000);
    it('filters overlapping exact day by later UID edition without fabricating a time or canonical record',async()=>{
        const props={searchParams:Promise.resolve({exam:'uid-dat',year:'2027',from:'2027-01-04',to:'2027-01-04'})};
        const {container}=render(await Page(props));
        expect(screen.getByRole('heading',{name:'1–1 of 1 source milestones'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Tier I online UID DAT'})).toBeInTheDocument();
        expect(screen.getByText('Additional newer-edition notice; not a new exam family.')).toBeInTheDocument();
        expect(container.querySelector('time[datetime="2027-01-03"]')).toBeInTheDocument();
        expect(container.querySelector('time[datetime="2027-01-04"]')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/View source record/})).toHaveAttribute('href','/official-exam-catalogue/uid-dat');
        expect(screen.getByRole('link',{name:'Remove exam filter'})).toHaveAttribute('href','/official-exam-calendar?year=2027&from=2027-01-04&to=2027-01-04');
        const m=await generateMetadata(props);
        expect(m.robots).toMatchObject({index:false,follow:true});expect(m.alternates?.canonical).toBe('/official-exam-calendar');
    });
    it('rejects reverse ranges and provides the exact exam detail calendar link',async()=>{
        render(await Page({searchParams:Promise.resolve({from:'2027-05-01',to:'2027-04-01'})}));
        expect(screen.getByRole('alert')).toHaveTextContent('The from day must be on or before the to day.');
        expect(screen.getByRole('heading',{name:'No matching source milestones'})).toBeInTheDocument();
        cleanup();
        render(await Detail({params:Promise.resolve({slug:'cmi-entrance'})}));
        expect(screen.getByRole('link',{name:'All dates for this exam'})).toHaveAttribute('href','/official-exam-calendar?exam=cmi-entrance');
    });
});
