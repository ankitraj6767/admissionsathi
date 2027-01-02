// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JeeMain2027CityChangeNotice } from '@/components/exams/jee-main-2027-city-change-notice';

const deadline = Date.parse('2027-01-04T18:20:00Z');
const action = /Check eligible city options on NTA/;
const source = /Read 2 January NTA notice/;
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});
describe('JEE Main Session 1 notice', () => {
    it('states the exact eligibility, final choice, and source without asking for credentials', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2027-01-02T14:20:00Z'));
        render(<JeeMain2027CityChangeNotice nested />);
        expect(screen.getByRole('heading', { level: 3, name: /limited exam-city change/ })).toBeInTheDocument();
        expect(screen.getByText(/43,187 candidates assigned their third or fourth/)).toHaveTextContent('outside all four choices');
        expect(screen.getByText(/first or second preference are not eligible/)).toBeInTheDocument();
        expect(screen.getByText(/submitted choice is final/)).toBeInTheDocument();
        expect(screen.getByText(/city on the 30 December slip remains assigned/)).toBeInTheDocument();
        expect(screen.getByText(/It is not the admit card/)).toBeInTheDocument();
        expect(screen.getByText('4 January 2027, 11:50 PM IST')).toHaveAttribute('datetime', '2027-01-04T23:50:00+05:30');
        expect(screen.getByRole('link', { name: action })).toHaveAttribute('href', 'https://jeemain.nta.nic.in/');
        expect(screen.getByRole('link', { name: source })).toHaveAttribute('href', 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2027/01/20270102685787604.pdf');
        expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });
    it('removes the action at the exact IST deadline without a reload', () => {
        vi.useFakeTimers();
        vi.setSystemTime(deadline - 1_000);
        render(<JeeMain2027CityChangeNotice />);
        expect(screen.getByRole('link', { name: action })).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(999));
        expect(screen.getByRole('link', { name: action })).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(1));
        expect(screen.queryByRole('link', { name: action })).not.toBeInTheDocument();
        expect(screen.getByText('Listed deadline passed')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: source })).toBeInTheDocument();
    });
    it('rechecks after a background tab or restored session resumes', () => {
        vi.useFakeTimers();
        vi.setSystemTime(deadline - 60_000);
        render(<JeeMain2027CityChangeNotice />);
        expect(screen.getByRole('link', { name: action })).toBeInTheDocument();
        vi.setSystemTime(deadline + 60_000);
        act(() => window.dispatchEvent(new Event('pageshow')));
        expect(screen.queryByRole('link', { name: action })).not.toBeInTheDocument();
    });
    it('starts closed after the deadline and remains source-linked', () => {
        vi.useFakeTimers();
        vi.setSystemTime(deadline + 1);
        render(<JeeMain2027CityChangeNotice />);
        expect(screen.getByText('Listed deadline passed')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: action })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: source })).toBeInTheDocument();
    });
    it('keeps the static/cached HTML neutral at any build time', () => {
        vi.useFakeTimers();
        vi.setSystemTime(deadline - 60_000);
        const before = renderToStaticMarkup(<JeeMain2027CityChangeNotice />);
        vi.setSystemTime(deadline + 60_000);
        const after = renderToStaticMarkup(<JeeMain2027CityChangeNotice />);
        expect(before).toBe(after);
        expect(before).toContain('Check official portal');
        expect(before).toContain('NTA notice (PDF)');
        expect(before).not.toContain('Within stated window');
        expect(before).not.toContain('Check eligible city options on NTA');
    });
});
