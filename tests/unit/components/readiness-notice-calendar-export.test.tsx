// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
beforeEach(() => vi.resetAllMocks());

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
        expect(mocked.download).toHaveBeenCalledExactlyOnceWith([future], false);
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
        expect(mocked.download).toHaveBeenCalledWith([historical], true);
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
});
