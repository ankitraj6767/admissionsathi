// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProgrammeFeeScheduleLink, ProgrammeFeeSchedules, publicProgrammeFeeSchedules } from '@/components/colleges/programme-fee-schedules';
import type { StoredProgrammeFeeSchedule } from '@/lib/programme-fee-evidence';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }) }));

const schedule: StoredProgrammeFeeSchedule = {
    sourceId: 'IR-E-U-0456', institutionName: 'Indian Institute of Technology Madras', city: 'Chennai', state: 'Tamil Nadu',
    programmeName: 'Example programme', programmeSourceUrl: 'https://iitm.ac.in/programme',
    sourceUrl: 'https://iitm.ac.in/fees#page=3', sourceSection: 'Annexure 1', retrievedOn: '2026-12-25',
    academicCycle: '2025-26', historical: true, campus: 'Example campus',
    evidenceId: 'a'.repeat(64), evidenceHash: 'b'.repeat(64),
    fees: [
        { feeType: 'Tuition', amount: 0, currency: 'INR', basis: 'per_semester', applicableCategory: 'Eligible remission group', waiver: 'Tuition remission only', excludes: 'Hostel and mess', appliesToCourseYears: [1, 2] },
        { feeType: 'Deposit', amount: 1200, currency: 'USD', basis: 'one_time_at_admission', applicableCategory: 'Specified foreign applicants', refundable: true, provisional: true, installments: 1, includes: 'Refundable deposit', note: 'Confirm before payment' },
    ],
    sourceNotes: ['This is a historical cohort.'],
};
const relation = { courseName: schedule.programmeName, provenance: { sourceId: schedule.sourceId, programmeSourceUrl: schedule.programmeSourceUrl }, feeEvidence: [schedule] };

describe('source-linked programme fee schedules', () => {
    it('only returns schema-valid stored evidence that exactly matches relation provenance', () => {
        expect(publicProgrammeFeeSchedules(relation)).toEqual([schedule]);
        expect(publicProgrammeFeeSchedules({ ...relation, feeEvidence: undefined })).toEqual([]);
        expect(publicProgrammeFeeSchedules({ ...relation, courseName: 'Other programme' })).toEqual([]);
        expect(publicProgrammeFeeSchedules({ ...relation, provenance: { ...relation.provenance, programmeSourceUrl: 'https://iitm.ac.in/different' } })).toEqual([]);
        expect(publicProgrammeFeeSchedules({ ...relation, feeEvidence: [{ ...schedule, sourceUrl: 'https://example.invalid/fees' }] })).toEqual([]);
        expect(publicProgrammeFeeSchedules({ ...relation, feeEvidence: [schedule, schedule] })).toEqual([]);
    });

    it('shows scoped zero and USD amounts, exact links, category, basis and separately labelled historical/provisional data', () => {
        render(<ProgrammeFeeSchedules programmes={[{ id: 'abc', name: schedule.programmeName, schedules: [schedule] }]} />);
        expect(screen.getByText('Academic cycle 2025-26')).toBeInTheDocument();
        expect(screen.getByText('Historical schedules · not current fees')).toBeInTheDocument();
        expect(screen.getByText('Contains provisional fees')).toBeInTheDocument();
        expect(screen.getByText('Provisional figures, not a confirmed payable amount')).toBeInTheDocument();
        expect(screen.getByText('₹0')).toBeInTheDocument();
        expect(screen.getByText('$1,200')).toBeInTheDocument();
        expect(screen.getByText('Per semester · INR')).toBeInTheDocument();
        expect(screen.getByText('One-time at admission · USD')).toBeInTheDocument();
        expect(screen.getByText(/Eligible remission group/)).toBeInTheDocument();
        expect(screen.getByText(/Tuition remission only. Other fees may still apply/)).toBeInTheDocument();
        expect(screen.getByText('Hostel and mess')).toBeInTheDocument();
        expect(screen.getByText(/Refundable, subject to institution terms/)).toBeInTheDocument();
        expect(screen.getByText('This is a historical cohort.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Official fee schedule/ })).toHaveAttribute('href', schedule.sourceUrl);
        expect(screen.getByText(/do not add them together or multiply them/)).toBeInTheDocument();
    });

    it('renders no-data state and deep links only when a validated schedule is present', () => {
        const { rerender } = render(<ProgrammeFeeSchedules programmes={[{ id: 'abc', name: 'Example programme', schedules: [] }]} />);
        expect(screen.getByText('No source-linked fee schedules published yet')).toBeInTheDocument();
        expect(screen.getByText(/This does not mean a programme is free/)).toBeInTheDocument();
        rerender(<ProgrammeFeeScheduleLink collegeSlug="example" id="abc" count={0} />);
        expect(screen.getByText('No source-linked fee schedule')).toBeInTheDocument();
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
        rerender(<ProgrammeFeeScheduleLink collegeSlug="example" id="abc" count={1} />);
        expect(screen.getByRole('link', { name: /1 source-linked fee schedule/ })).toHaveAttribute('href', '/colleges/example/fees#programme-fees-abc');
    });
});
