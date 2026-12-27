// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdmissionCalendarBoard } from '@/components/admission-calendar/admission-calendar-board';
import {formatAdmissionDate,type AdmissionCalendarData,type AdmissionCalendarEvent} from '@/lib/admission-calendar';

const mocks = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock('@/lib/admission-calendar-ics', async (importOriginal) => ({ ...await importOriginal<typeof import('@/lib/admission-calendar-ics')>(), downloadAdmissionCalendar: mocks.download }));
vi.mock('@/components/ui/intent-link', () => ({
    IntentLink: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

const common = {
    kind: 'exam' as const, category: 'Engineering' as const,
    authority: 'Issuer', cycle: '2027 cycle', isApplicationWindow: false, tentative: false,
    sourceUrl: 'https://jeeadv.ac.in/', portalUrl: 'https://jeeadv.ac.in/', reviewedOn: '2026-12-26',
    detailHref: '/exams/jee-advanced/dates',
};
const tentative: AdmissionCalendarEvent = { ...common, id: 'exam-tentative', subject: 'BITSAT', title: 'Tentative application form available by', start: '2026-12-28', tentative: true };
const past: AdmissionCalendarEvent = { ...common, id: 'exam-past', category: 'Law', subject: 'CLAT', title: 'Exam', start: '2026-12-06' };
const scholarship: AdmissionCalendarEvent = {
    ...common, id: 'scholarship-pragati', kind: 'scholarship', category: 'Scholarships', subject: 'Pragati', title: 'Student application window',
    cycle: 'AY 2026–27', start: '2026-06-01', end: '2026-12-31', isApplicationWindow: true, detailHref: '/scholarships',
};
const data: AdmissionCalendarData = {
    examReviewDate: '2026-12-26', scholarshipReviewDate: '2026-12-26', events: [tentative, past, scholarship],
    examCycles: [{ subject: 'NEET UG', category: 'Medical', portalUrl: 'https://neet.nta.nic.in/', sourceUrl: 'https://neet.nta.nic.in/', note: '2027 schedule not verified.', datedCount: 0 }],
};
const now = Date.parse('2026-12-26T10:00:00+05:30');

beforeEach(() => { mocks.download.mockReset(); });

describe('AdmissionCalendarBoard', () => {
    it('shows upcoming/current entries, changes category and past filters, and never invents a date for a pending exam', () => {
        render(<AdmissionCalendarBoard data={data} initialNow={now} />);
        const results = screen.getByRole('region', { name: 'Reviewed dates' });
        expect(within(results).getByText('BITSAT')).toBeInTheDocument();
        expect(within(results).getByText('Pragati')).toBeInTheDocument();
        expect(within(results).queryByText('CLAT')).not.toBeInTheDocument();
        expect(within(results).getByText('Tentative in source')).toBeInTheDocument();
        expect(screen.getByText(/NEET UG/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Date view'), { target: { value: 'past' } });
        expect(within(screen.getByRole('region', { name: 'Reviewed dates' })).getByText('CLAT')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Engineering' } });
        expect(screen.getByText('No reviewed dates match this view')).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button', { name: 'Reset filters' })[0]);
        expect(screen.getByText('BITSAT')).toBeInTheDocument();
    });

    it('exports only explicit selections, retains hidden selected counts, and marks tentative choices', () => {
        render(<AdmissionCalendarBoard data={data} initialNow={now} />);
        const download = screen.getByRole('button', { name: 'Download selected (.ics)' });
        expect(download).toBeDisabled();
        expect(mocks.download).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select BITSAT: Tentative application form available by for calendar export' }));
        fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Scholarships' } });
        expect(screen.getByText('1 selected outside current filters.')).toBeInTheDocument();
        expect(screen.getByText('1 tentative selected.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select Pragati: Student application window for calendar export' }));
        fireEvent.click(download);
        expect(mocks.download).toHaveBeenCalledExactlyOnceWith([tentative, scholarship]);
        expect(screen.getByText(/No calendar was connected or reminder scheduled/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
        expect(download).toBeDisabled();
        expect(screen.getByRole('heading',{name:'Export selected dates · 0'})).toHaveFocus();
        expect(screen.getByText('Selection cleared. No calendar entries remain selected.')).toBeInTheDocument();
    });

    it('filters by recorded month overlap and keeps hidden choices reviewable/removable, with no automatic export', () => {
        render(<AdmissionCalendarBoard data={data} initialNow={now} />);
        const month = screen.getByRole('combobox', {name:/Recorded month/});
        expect(within(month).getByRole('option',{name:'July 2026'})).toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox',{name:'Select BITSAT: Tentative application form available by for calendar export'}));
        fireEvent.change(month,{target:{value:'2026-07'}});
        const results=screen.getByRole('region',{name:'Reviewed dates'});
        expect(within(results).queryByText('BITSAT')).not.toBeInTheDocument();
        expect(within(results).getByText('Pragati')).toBeInTheDocument();
        const selected=screen.getByRole('list',{name:'Selected events for calendar export'});
        expect(within(selected).getByText('BITSAT: Tentative application form available by')).toBeInTheDocument();
        expect(within(selected).getByText(/Tentative in source · Outside current filters/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox',{name:'Select Pragati: Student application window for calendar export'}));
        const scholarshipEntries=within(selected).getByRole('list',{name:/Calendar file entries for Pragati/});
        expect(within(scholarshipEntries).getByText('Student application deadline')).toBeInTheDocument();
        expect(within(scholarshipEntries).getByText('31 Dec 2026')).toBeInTheDocument();
        expect(mocks.download).not.toHaveBeenCalled();
        fireEvent.click(within(selected).getByRole('button',{name:/Remove BITSAT/}));
        expect(within(selected).queryByText(/BITSAT/)).not.toBeInTheDocument();
        expect(within(selected).getByRole('button',{name:/Remove Pragati/})).toHaveFocus();
        expect(screen.getByRole('link',{name:'Review export selection ↑'})).toHaveAttribute('href','#calendar-export-heading');
        fireEvent.click(screen.getByRole('button',{name:'Download selected (.ics)'}));
        expect(mocks.download).toHaveBeenCalledExactlyOnceWith([scholarship]);
        fireEvent.click(within(selected).getByRole('button',{name:/Remove Pragati/}));
        expect(screen.getByRole('heading',{name:'Export selected dates · 0'})).toHaveFocus();
        expect(screen.getByRole('button',{name:'Download selected (.ics)'})).toBeDisabled();
    });
    it('previews the exact file entry count, mixed precision markers and hidden issuer source before download',()=>{
        const registration:AdmissionCalendarEvent={...common,id:'exam-jee-window',subject:'JEE Main',title:'Registration',start:'2027-01-05',end:'2027-02-03T23:50:00+05:30',isApplicationWindow:true,sourceUrl:'https://jeemain.nta.nic.in/',portalUrl:'https://jeemain.nta.nic.in/'};
        render(<AdmissionCalendarBoard data={{...data,events:[...data.events,registration]}} initialNow={now}/>);
        fireEvent.click(screen.getByRole('checkbox',{name:'Select JEE Main: Registration for calendar export'}));
        fireEvent.click(screen.getByRole('checkbox',{name:'Select Pragati: Student application window for calendar export'}));
        expect(screen.getByText('File preview: 3 calendar entries from 2 selected source records.')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Category'),{target:{value:'Scholarships'}});
        const review=screen.getByRole('list',{name:'Selected events for calendar export'});
        const entries=within(review).getByRole('list',{name:'Calendar file entries for JEE Main: Registration'});
        expect(within(entries).getByText('Registration: opening / start')).toBeInTheDocument();
        expect(within(entries).getByText(formatAdmissionDate(registration.start))).toBeInTheDocument();
        expect(within(entries).getByText('All-day marker · date-only source')).toBeInTheDocument();
        expect(within(entries).getByText('Registration: closing / end')).toBeInTheDocument();
        expect(within(entries).getByText(formatAdmissionDate(registration.end!))).toBeInTheDocument();
        expect(within(entries).getByText('Clock time as listed (IST)')).toBeInTheDocument();
        const source=within(review).getByRole('link',{name:/Official date source for JEE Main: Registration/});
        expect(source).toHaveAttribute('href',registration.sourceUrl);
        expect(source).toHaveAttribute('rel','noopener noreferrer');
        expect(mocks.download).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button',{name:'Download selected (.ics)'}));
        expect(mocks.download).toHaveBeenCalledExactlyOnceWith([scholarship,registration]);
        expect(screen.getByText(/Calendar file generated on this device: 3 calendar entries\./)).toBeInTheDocument();
    });
    it('preserves a deliberately selected past date and makes the timing context explicit before download', () => {
        render(<AdmissionCalendarBoard data={data} initialNow={now} />);
        fireEvent.change(screen.getByLabelText('Date view'),{target:{value:'past'}});
        fireEvent.click(screen.getByRole('checkbox',{name:'Select CLAT: Exam for calendar export'}));
        const selected=screen.getByRole('list',{name:'Selected events for calendar export'});
        expect(within(selected).getByText(/Past recorded date/)).toBeInTheDocument();
        expect(screen.getByText('1 past recorded date selected.')).toBeInTheDocument();
        fireEvent.click(screen.getAllByRole('button',{name:'Reset filters'})[0]!);
        expect(within(selected).getByText(/Outside current filters/)).toBeInTheDocument();
        expect(mocks.download).not.toHaveBeenCalled();
    });
});
