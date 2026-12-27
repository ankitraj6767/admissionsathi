// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import Page from '@/app/(public)/official-exam-calendar/page';
vi.mock('next/form',()=>({default:({prefetch,...props}:ComponentProps<'form'>&{prefetch?:boolean|null})=><form {...props} data-next-prefetch={String(prefetch)}/> }));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
const renderPage=(params:Record<string,string>)=>Page({searchParams:Promise.resolve(params)});
const form=()=>screen.getByRole('search',{name:'Filter official exam source dates'}) as HTMLFormElement;
describe('official source calendar GET form navigation',()=>{
    it('keeps native GET semantics, the same successful controls and hidden exact exam with speculation disabled',async()=>{
        render(await renderPage({exam:'uid-dat',year:'2027',from:'2027-01-04',to:'2027-01-04'}));
        const f=form();expect(f.method).toBe('get');expect(f).toHaveAttribute('action','/official-exam-calendar');expect(f).toHaveAttribute('data-next-prefetch','false');
        expect(Object.fromEntries(new FormData(f))).toEqual({exam:'uid-dat',q:'',year:'2027',category:'',from:'2027-01-04',to:'2027-01-04',timing:''});
        expect(f.querySelector('[name=page]')).toBeNull();expect(within(f).getByRole('button',{name:'Apply filters'})).toBeInTheDocument();
        expect(within(f).getByRole('link',{name:'Clear filters'})).toHaveAttribute('href','/official-exam-calendar');
        expect(screen.getByRole('heading',{name:'1–1 of 1 source milestones'})).toBeInTheDocument();
    });
    it('remounts controls on query/edition/range changes and restores the exact prior URL filter defaults',async()=>{
        const {rerender}=render(await renderPage({q:'KCET',year:'2026',from:'2026-01-01',to:'2026-12-31'}));
        const previous=form();const q=within(previous).getByLabelText('Exam or issuer name');expect(q).toHaveValue('KCET');fireEvent.change(q,{target:{value:'unsubmitted text'}});
        rerender(await renderPage({q:'CMI',year:'2027',from:'2027-05-01',to:'2027-04-01'}));
        const invalid=form();expect(invalid).not.toBe(previous);expect(within(invalid).getByLabelText('Exam or issuer name')).toHaveValue('CMI');expect(within(invalid).getByLabelText('Source edition')).toHaveValue('2027');expect(within(invalid).getByLabelText('From calendar day')).toHaveValue('2027-05-01');expect(within(invalid).getByLabelText('To calendar day')).toHaveValue('2027-04-01');expect(screen.getByRole('alert')).toHaveTextContent('The from day must be on or before the to day.');
        rerender(await renderPage({}));const cleared=form();expect(cleared).not.toBe(invalid);expect(within(cleared).getByLabelText('Exam or issuer name')).toHaveValue('');expect(within(cleared).getByLabelText('Source edition')).toHaveValue('');expect(screen.queryByRole('alert')).toBeNull();
        rerender(await renderPage({q:'KCET',year:'2026',from:'2026-01-01',to:'2026-12-31'}));const back=form();expect(within(back).getByLabelText('Exam or issuer name')).toHaveValue('KCET');expect(within(back).getByLabelText('Source edition')).toHaveValue('2026');expect(within(back).getByLabelText('From calendar day')).toHaveValue('2026-01-01');
    });
});
