// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdmissionCalendarBoard } from '@/components/admission-calendar/admission-calendar-board';
import type { AdmissionCalendarData, AdmissionCalendarEvent } from '@/lib/admission-calendar';

const mocks = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock('@/lib/admission-calendar-ics', () => ({ downloadAdmissionCalendar: mocks.download }));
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
    });
});
