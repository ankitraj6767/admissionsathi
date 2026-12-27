// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ExamDirectoryCard } from '@/components/exams/exam-directory-card';
import { ExamResearchLinks } from '@/components/exams/exam-research-links';
import { SourceExamSchedule } from '@/components/exams/source-exam-schedule';
import type { ExamDoc } from '@/db/models/exam.model';
import type { PublicExamDate } from '@/lib/exam-calendar-display';

const now = new Date('2026-12-26T00:00:00Z');
const row: PublicExamDate = { examYear: 2027, examShortName: 'JEE Main', event: 'Registration', startDate: '2026-12-24', endDate: '2026-12-25', description: 'Issuer: https://www.nta.gov.in/notice.pdf; reviewed 2026-12-26.', isTentative: true };

describe('exam evidence journey', () => {
    it('separates earlier and later dates, preserves tentative source evidence and does not claim results/registration status', () => {
        render(<SourceExamSchedule dates={[row, { ...row, event: 'Next session', startDate: '2027-01-05', endDate: undefined, description: undefined, isTentative: false }]} asOf={now} />);
        expect(screen.getByRole('heading', { name: /Later listed dates/ })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: /Earlier listed dates/ })).toBeInTheDocument();
        expect(screen.getByText('Tentative')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Issuer notice/ })).toHaveAttribute('href', 'https://www.nta.gov.in/notice.pdf');
        expect(screen.getByText(/issuer source not recorded/)).toBeInTheDocument();
        expect(screen.getByText(/not a live confirmation/)).toBeInTheDocument();
    });

    it('marks old generic dates as recorded dates and avoids an unknown college count or exam status', () => {
        const exam = { slug: 'other', name: 'Other exam', shortName: 'OTHER', examYear: 2026, registrationEnd: new Date('2026-04-25'), examDateFrom: new Date('2026-06-13') } as ExamDoc;
        render(<ExamDirectoryCard exam={exam} asOf={now} />);
        const card = screen.getByRole('article');
        expect(within(card).getByText('Catalogue dates · verify')).toBeInTheDocument();
        expect(within(card).getByText('Recorded registration end')).toBeInTheDocument();
        expect(within(card).getAllByText('Listed date passed')).toHaveLength(2);
        expect(within(card).getByText('Catalogue college count')).toBeInTheDocument();
        expect(within(card).queryByText('Registration closed')).toBeNull();
        expect(within(card).getByRole('link', { name: 'Important dates' })).toHaveAttribute('href', '/exams/other/dates');
    });

    it('keeps historical evidence scoped to the correct exam and separate from predictions', () => {
        const { rerender } = render(<ExamResearchLinks slug="neet-ug" shortName="NEET UG" portal={null} section="cutoff" />);
        expect(screen.getByRole('link', { name: /MCC UG historical counselling sources/ })).toHaveAttribute('href', '/neet-historical-ranks');
        expect(screen.getByText(/not predictions/)).toBeInTheDocument();
        rerender(<ExamResearchLinks slug="neet-pg" shortName="NEET PG" portal={null} section="application" />);
        expect(screen.queryByRole('link', { name: /MCC UG historical counselling sources/ })).toBeNull();
        expect(screen.getByText(/exact session, eligibility, documents and fees/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Official counselling authorities/ })).toHaveAttribute('href', '/counselling-authorities');
    });
});
