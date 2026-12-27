// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { JeeAdvancedRankEstimator } from '@/components/predictors/jee-advanced-rank-estimator';

afterEach(cleanup);

function enterMarks(value: string) {
    const field = screen.getByLabelText('Expected aggregate marks (0–360)');
    fireEvent.change(field, { target: { value } });
    return field;
}

describe('JEE Advanced rank evidence estimator', () => {
    it('discloses the full held-out and calibration denominators', () => {
        render(<JeeAdvancedRankEstimator />);
        expect(screen.getByText('2026 held-out test: 183/183 evaluated anchors covered')).toBeInTheDocument();
        expect(screen.getByText(/183 of 302 reported anchors could be evaluated; 119 were outside/)).toBeInTheDocument();
        expect(screen.getByText(/382 of 598 sampled anchors evaluated; 216 outside support/)).toBeInTheDocument();
    });

    it('shows exact-score held-out evidence rather than generalizing aggregate coverage', () => {
        render(<JeeAdvancedRankEstimator />);
        enterMarks('110');
        expect(screen.getByText('2026 validation at exactly 110 marks')).toBeInTheDocument();
        expect(screen.getByText(/5\/5 sampled ranks at this exact score/)).toBeInTheDocument();
        enterMarks('176');
        expect(screen.getByText('2026 validation at exactly 176 marks')).toBeInTheDocument();
        expect(screen.getByText(/No sampled ranks at this exact score/)).toBeInTheDocument();
        expect(screen.queryByText(/5\/5 sampled ranks at this exact score/)).not.toBeInTheDocument();
        expect(screen.getByText(/Calibrated planning interval/)).toBeInTheDocument();
    });

    it('preserves the frozen estimate at 150 marks and links official reports', () => {
        render(<JeeAdvancedRankEstimator />);
        enterMarks('150');
        expect(screen.getByText('992–9,436')).toBeInTheDocument();
        const officialLinks = screen.getAllByRole('link', { name: 'Official report ↗' });
        expect(officialLinks).toHaveLength(6);
        expect(officialLinks[5]).toHaveAttribute('href', 'https://jeeadv.ac.in/reports/2026.pdf#page=24');
    });

    it.each(['1500', '1234', '150.5', '1e2', '-110', '361'])('rejects the entire invalid value %s', value => {
        render(<JeeAdvancedRankEstimator />);
        const field = enterMarks(value);
        expect(field).toHaveValue(value);
        expect(field).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByText('Enter a whole number from 0 to 360.')).toBeInTheDocument();
        expect(screen.queryByText(/Calibrated planning interval/)).not.toBeInTheDocument();
        expect(screen.queryByText(/validation at exactly/)).not.toBeInTheDocument();
    });

    it.each(['109','315'])('abstains beyond common support at %s', value => {
        render(<JeeAdvancedRankEstimator />);
        enterMarks(value);
        expect(screen.getByText(/No defensible cross-year estimate/)).toBeInTheDocument();
        expect(screen.queryByText(/validation at exactly/)).not.toBeInTheDocument();
    });
});
