// @vitest-environment jsdom
import { render,screen,within } from '@testing-library/react';
import { describe,expect,it,vi } from 'vitest';
import { ExamDirectoryCard } from '@/components/exams/exam-directory-card';
import type { ExamDoc } from '@/db/models/exam.model';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()})}));
const now=new Date('2026-12-26T00:00:00Z');
const base={slug:'other',shortName:'Other',name:'Other exam',examYear:2026,officialWebsite:'https://issuer.example.edu/'} as ExamDoc;
describe('exam generic directory card source and boundary clarity',()=>{
    it('links a safe recorded generic issuer and application guide; preserves exact end-only/start-only date precision',()=>{
        render(<ExamDirectoryCard exam={{...base,examDateTo:new Date('2026-06-13T00:00:00Z'),registrationStart:new Date('2026-04-25T00:00:00Z')}} asOf={now}/>);
        const card=screen.getByRole('article');
        expect(within(card).getByText('Start not recorded · end 13 Jun 2026')).toBeInTheDocument();
        expect(within(card).getByText('End not recorded · start 25 Apr 2026')).toBeInTheDocument();
        expect(within(card).queryByText('Listed date passed')).not.toBeInTheDocument();
        expect(within(card).getByRole('link',{name:/Recorded issuer website/})).toHaveAttribute('href','https://issuer.example.edu/');
        expect(within(card).getByRole('link',{name:'Application guide'})).toHaveAttribute('href','/exams/other/application');
    });
    it('does not present reversed legacy date fields as a valid range or expose unsafe issuer',()=>{
        const {container}=render(<ExamDirectoryCard exam={{...base,officialWebsite:'javascript:alert(1)',registrationStart:new Date('2026-04-25'),registrationEnd:new Date('2026-04-24'),examDateFrom:new Date('2026-06-13'),examDateTo:new Date('2026-06-12')}} asOf={now}/>);
        expect(screen.getAllByText(/Conflicting date fields/)).toHaveLength(2);
        expect(screen.queryByText('Listed date passed')).not.toBeInTheDocument();
        expect(screen.getByText('Issuer website not recorded.')).toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
    });
    it('prioritises long multi-session and conflicting dates on mobile while retaining exact time values and desktop columns',()=>{
        const {rerender}=render(<ExamDirectoryCard exam={{...base,slug:'jee-main',shortName:'JEE Main',examYear:2027}} asOf={now}/>);
        for(const label of ['Session 2 regular registration deadline','Session 1 and 2 exam dates','Session 2 correction deadline (registered candidates)']){
            const group=screen.getByText(label).parentElement!;
            expect(group).toHaveClass('col-span-2','sm:col-span-1');
            expect(group.querySelector('dd')).toHaveClass('text-sm','sm:text-xs');
        }
        expect(screen.getByText('3 February 2027, 11:50 PM IST')).toHaveAttribute('datetime','2027-02-03T23:50:00+05:30');
        expect(screen.getByText('10 February 2027, 11:50 PM IST')).toHaveAttribute('datetime','2027-02-10T23:50:00+05:30');
        expect(screen.getByText('January 20–24 and January 28, 2027; April 2-7, 2027')).toBeInTheDocument();
        expect(screen.getByText('Recorded mode').parentElement).not.toHaveClass('col-span-2');
        expect(screen.getByText('Catalogue college count').parentElement).not.toHaveClass('col-span-2');
        rerender(<ExamDirectoryCard exam={{...base,registrationStart:new Date('2026-04-25'),registrationEnd:new Date('2026-04-24')}} asOf={now}/>);
        const conflict=screen.getByText(/Conflicting date fields/);
        expect(conflict).toHaveClass('text-sm','sm:text-xs');
        expect(conflict.parentElement).toHaveClass('col-span-2','sm:col-span-1');
        rerender(<ExamDirectoryCard exam={{...base,acceptedByCollegeCount:0}} asOf={now}/>);
        expect(screen.getByText('Recorded registration end').parentElement).not.toHaveClass('col-span-2');
        expect(screen.getByText('Recorded examination date').parentElement).not.toHaveClass('col-span-2');
        expect(screen.getByText('0')).toBeInTheDocument();
    });
    it('qualifies reviewed GATE closed status and ignores generic registrations for a pending exam cycle',()=>{
        const {rerender}=render(<ExamDirectoryCard exam={{...base,slug:'gate',shortName:'GATE',examYear:2027}} asOf={now}/>);
        expect(screen.getByText('Registration closed at source review')).toBeInTheDocument();
        rerender(<ExamDirectoryCard exam={{...base,slug:'neet-ug',shortName:'NEET UG',examYear:2027,registrationEnd:new Date('2026-04-25')}} asOf={now}/>);
        expect(screen.queryByText('25 Apr 2026')).not.toBeInTheDocument();
        expect(screen.getByText('Awaiting verified dates at review')).toBeInTheDocument();
    });
});
