// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock('@/lib/readiness-notice-calendar', async importOriginal => ({
    ...await importOriginal<typeof import('@/lib/readiness-notice-calendar')>(),
    downloadReadinessNoticeCalendar: mocked.download,
}));
import { ReadinessNoticeCalendarExport } from '@/components/dashboard/readiness-notice-calendar-export';
import { institutionAdmissionNotices, institutionAdmissionNoticesReviewedOn } from '@/lib/institution-admission-notices';
import { readinessCalendarChoicesForNotice } from '@/lib/readiness-notice-calendar';

const rows = institutionAdmissionNotices.flatMap(notice => readinessCalendarChoicesForNotice(notice, institutionAdmissionNoticesReviewedOn));
const future = rows.find(row => row.noticeId === 'bits-bpharm-first-degree')!;
const historical = rows.find(row => row.noticeId === 'iima-pgpx-round-2' && row.milestoneIndex === 0)!;
const approximate = rows.find(row => row.noticeId === 'iimk-pgp-finance' && row.milestoneIndex === 1)!;
const later = rows.find(row => row.noticeId === 'iima-pgpx-round-2' && row.milestoneIndex === 1)!;
const initialNow = new Date('2026-12-26T12:00:00Z');
beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers(); vi.setSystemTime(initialNow); });
afterEach(() => vi.useRealTimers());

describe('explicit local issuer date export controls', () => {
    it('defaults to no selection, disables approximate and historical, then exports only explicitly chosen public option', () => {
        mocked.download.mockReturnValue(1);
        render(<ReadinessNoticeCalendarExport choices={[future, historical, approximate]} today="2026-12-26"/>);
        const button = screen.getByRole('button', { name: 'Download selected (.ics)' });
        expect(button).toBeDisabled();
        expect(screen.getByRole('checkbox', { name: /Published Round 2 application close date/ })).toBeDisabled();
        expect(screen.getByRole('checkbox', { name: /GRE\/GMAT registration link expected/ })).toBeDisabled();
        expect(mocked.download).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('checkbox', { name: /Tentative application form availability by/ }));
        expect(button).not.toBeDisabled();
        fireEvent.click(button);
        expect(mocked.download).toHaveBeenCalledExactlyOnceWith([future], false, initialNow);
        expect(screen.getByRole('status')).toHaveTextContent('1 stated date marker prepared');
    });
    it('allows explicitly historical markers and clears them when history is disabled again', () => {
        mocked.download.mockReturnValue(1);
        render(<ReadinessNoticeCalendarExport choices={[future, historical]} today="2026-12-26"/>);
        const toggle = screen.getByRole('checkbox', { name: /Include historical stated dates/ });
        const past = screen.getByRole('checkbox', { name: /Published Round 2 application close date/ });
        fireEvent.click(toggle);
        expect(past).not.toBeDisabled();
        fireEvent.click(past);
        fireEvent.click(screen.getByRole('button', { name: 'Download selected (.ics)' }));
        expect(mocked.download).toHaveBeenCalledWith([historical], true, initialNow);
        fireEvent.click(toggle);
        expect(past).toBeDisabled();
        expect(past).not.toBeChecked();
        expect(screen.getByRole('button', { name: 'Download selected (.ics)' })).toBeDisabled();
    });
    it('does not display download success if date eligibility changed before export', () => {
        mocked.download.mockReturnValue(0);
        render(<ReadinessNoticeCalendarExport choices={[future]} today="2026-12-26"/>);
        fireEvent.click(screen.getByRole('checkbox', { name: /Tentative application form availability by/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Download selected (.ics)' }));
        expect(screen.getByRole('alert')).toHaveTextContent('No selected exact dates remain eligible');
    });
    it('requires explicit review if India midnight passes just before download and removes expired selections', () => {
        const before = new Date('2026-12-28T18:29:00Z');
        const after = new Date('2026-12-28T18:30:00Z');
        vi.setSystemTime(before);
        mocked.download.mockReturnValue(2);
        render(<ReadinessNoticeCalendarExport choices={[future, later]} today="2026-12-28" />);
        const first = screen.getByRole('checkbox', { name: /Tentative application form availability by/ });
        const second = screen.getByRole('checkbox', { name: /Round 2 Mumbai\/Bengaluru interview schedule/ });
        fireEvent.click(first); fireEvent.click(second);
        const download = screen.getByRole('button', { name: 'Download selected (.ics)' });
        vi.setSystemTime(after);
        fireEvent.click(download);
        expect(mocked.download).not.toHaveBeenCalled();
        expect(screen.getByText(/India calendar day for this local export: 2026-12-29/)).toBeInTheDocument();
        expect(first).toBeDisabled();
        expect(first).not.toBeChecked();
        expect(second).toBeChecked();
        expect(download).toBeDisabled();
        expect(screen.getByRole('status')).toHaveTextContent('India calendar day changed');
        fireEvent.click(screen.getByRole('button', { name: 'Review updated selection' }));
        fireEvent.click(download);
        expect(mocked.download).toHaveBeenCalledExactlyOnceWith([later], false, after);
    });
    it('refreshes day on focus and never reselects a newly historical choice after enabling history', () => {
        vi.setSystemTime(new Date('2026-12-28T18:29:00Z'));
        render(<ReadinessNoticeCalendarExport choices={[future]} today="2026-12-28" />);
        const first = screen.getByRole('checkbox', { name: /Tentative application form availability by/ });
        fireEvent.click(first);
        vi.setSystemTime(new Date('2026-12-28T18:31:00Z'));
        fireEvent(window, new Event('focus'));
        expect(first).toBeDisabled();
        expect(first).not.toBeChecked();
        fireEvent.click(screen.getByRole('checkbox', { name: /Include historical stated dates/ }));
        expect(first).not.toBeChecked();
        expect(screen.getByRole('button', { name: 'Download selected (.ics)' })).toBeDisabled();
        expect(mocked.download).not.toHaveBeenCalled();
    });
    it('does not inherit a selection after a notice disappears and reappears on the same page', () => {
        const { rerender } = render(<ReadinessNoticeCalendarExport choices={[future, later]} today="2026-12-26"/>);
        fireEvent.click(screen.getByRole('checkbox', { name: /Tentative application form availability by/ }));
        fireEvent.click(screen.getByRole('checkbox', { name: /Round 2 Mumbai\/Bengaluru interview schedule/ }));
        rerender(<ReadinessNoticeCalendarExport choices={[later]} today="2026-12-26"/>);
        expect(screen.getByRole('button', { name: 'Download selected (.ics)' })).toBeDisabled();
        rerender(<ReadinessNoticeCalendarExport choices={[future, later]} today="2026-12-26"/>);
        expect(screen.getByRole('checkbox', { name: /Tentative application form availability by/ })).not.toBeChecked();
        expect(screen.getByRole('checkbox', { name: /Round 2 Mumbai\/Bengaluru interview schedule/ })).toBeChecked();
        expect(mocked.download).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Review updated selection' }));
        expect(screen.getByRole('button', { name: 'Download selected (.ics)' })).toBeEnabled();
    });

});
