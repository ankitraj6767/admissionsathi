// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe,expect,it } from 'vitest';
import { UpcomingDatesSection } from '@/components/homepage/upcoming-dates-section';
import { ScholarshipsSection } from '@/components/homepage/scholarships-section';
import { CounsellorsSection } from '@/components/homepage/counsellors-section';
import type { ExamDateDoc } from '@/db/models/exam.model';
import type { ScholarshipDoc } from '@/db/models/finance.model';
import type { CounsellorDoc } from '@/db/models/counselling.model';
const exam=(value:Partial<ExamDateDoc>)=>value as ExamDateDoc;
const grant=(value:Partial<ScholarshipDoc>)=>value as ScholarshipDoc;
describe('cached homepage decision cards',()=>{
    it('shows source precision, complete absolute ranges, cycle and tentative even when decorative badge disabled',()=>{
        render(<UpcomingDatesSection heading="Recorded dates" config={{limit:4,keyDatesOnly:false,showTentativeBadge:false}} dates={[
            exam({_id:'fixture1' as never,examShortName:'JEE Main',examYear:2027,event:'Application preferences',startDate:new Date('2027-01-02T05:30:00Z'),endDate:new Date('2027-01-06T10:30:00Z'),description:'Issuer: https://jeemain.nta.nic.in/notice; reviewed 2026-12-26. Start time in IST. End time in IST.',isTentative:true,sessionLabel:'Session 1'}),
            exam({_id:'fixture2' as never,examShortName:'Other',examYear:2027,event:'Recorded registration',startDate:new Date('2027-02-01'),endDate:new Date('2027-01-31')}),
        ]}/>);
        expect(screen.getByText('Tentative')).toBeTruthy();
        expect(screen.getByText('JEE Main · 2027')).toBeTruthy();
        expect(screen.getByText('Session 1')).toBeTruthy();
        expect(screen.getByText(/Recorded schedule:.*2 Jan 2027.*11:00 am IST.*6 Jan 2027.*4:00 pm IST/i)).toBeTruthy();
        expect(screen.getByRole('link',{name:/Recorded issuer notice/}).getAttribute('href')).toBe('https://jeemain.nta.nic.in/notice');
        expect(screen.getByText(/Recorded date range is inconsistent/)).toBeTruthy();
        expect(screen.getByText('Issuer source not recorded.')).toBeTruthy();
        expect(screen.queryByText(/in \d+ days|today/)).toBeNull();
    });
    it('offers real official-source routes for a healthy-empty or unavailable card feed, without closure claims',()=>{
        render(<UpcomingDatesSection heading="Recorded dates" config={{limit:4,keyDatesOnly:false,showTentativeBadge:true}} dates={[]}/>);
        expect(screen.getByText(/No schedule cards are available here/)).toBeTruthy();
        expect(screen.getByRole('link',{name:'Official-source admission calendar'}).getAttribute('href')).toBe('/admission-calendar');
        expect(screen.getByRole('link',{name:'Institution notices'}).getAttribute('href')).toBe('/institution-admission-notices');
    });
    it('shows zero benefit and missing deadline accurately, exact source-only AICTE cycle and no apply-now/countdown',()=>{
        render(<ScholarshipsSection heading="Funding references" scholarships={[
            grant({_id:'one' as never,slug:'zero-grant',name:'Recorded grant',provider:'Provider',providerType:'Government',amountMin:0,amountMax:0,sourceUrl:'https://scholarships.gov.in/Reference',sourceRetrievedAt:new Date('2026-12-26')}),
            grant({_id:'two' as never,slug:'pragati-scholarship-girls',name:'Pragati Scholarship for Girl Students in Technical Education',provider:'AICTE (demo)',providerType:'Government'}),
        ]}/>);
        expect(screen.getByText('₹0.00')).toBeTruthy();
        expect(screen.getByText('Not recorded')).toBeTruthy();
        expect(screen.getByText('Official reference')).toBeTruthy();
        expect(screen.getByText('AY 2026–27')).toBeTruthy();
        expect(screen.getByText('31 December 2026')).toBeTruthy();
        expect(screen.getByRole('link',{name:/Official NSP calendar/}).getAttribute('href')).toBe('https://scholarships.gov.in/All-Scholarships');
        expect(screen.getByRole('link',{name:/Recorded source/}).getAttribute('href')).toBe('https://scholarships.gov.in/Reference');
        expect(screen.queryByRole('link',{name:/apply now|eligibility & apply/i})).toBeNull();
        expect(screen.queryByText(/closes today|days left to apply/i)).toBeNull();
    });
    it('shows general vs named request actions from exact active acceptance, modes and recorded duration',()=>{
        const base={status:'active',isDeleted:false,experienceYears:0,rating:{average:0,count:0},sessionModes:['Video Call'],freeSessionMinutes:30,isAcceptingLeads:true,specializations:['Engineering']} as Partial<CounsellorDoc>;
        const row=(slug:string,name:string,patch:Partial<CounsellorDoc>)=>({...base,slug,name,...patch}) as CounsellorDoc;
        render(<CounsellorsSection heading="Counsellors" counsellors={[
            row('ready','Ready counsellor',{}),
            row('paused','Paused counsellor',{isAcceptingLeads:false}),
            row('unknown','Unknown mode',{sessionModes:[]}),
        ]} config={{showRating:true}}/>);
        expect(screen.getByRole('link',{name:'Request preferred time with Ready counsellor'}).getAttribute('href')).toBe('/book-counselling?counsellor=ready');
        expect(screen.getByText('Not accepting named requests')).toBeTruthy();
        expect(screen.getByText('Request options not confirmed')).toBeTruthy();
        expect(screen.getAllByRole('link',{name:/General counselling request/}).map(link=>link.getAttribute('href'))).toEqual(['/book-counselling','/book-counselling']);
        expect(screen.getAllByText(/0 years recorded.*No recorded ratings/)).toHaveLength(3);
        expect(within(screen.getByRole('region',{name:'Counsellors'})).getAllByRole('link').every(link=>link.className.includes('min-h-11'))).toBe(true);
        expect(screen.queryByRole('link',{name:/Book a session/})).toBeNull();
    });
});
