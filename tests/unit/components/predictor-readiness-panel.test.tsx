// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PredictorReadinessPanel } from '@/components/admin/predictor-readiness-panel';
import type { PredictorReadiness } from '@/services/admin/predictor-readiness.service';

vi.mock('@/services/admin/predictor-readiness.service', () => ({ getPredictorReadiness: vi.fn() }));
afterEach(cleanup);

describe('predictor readiness presentation', () => {
    it.each([
        ['not-published', 'Definition not publicly enabled'],
        ['configuration-invalid', 'Review predictor configuration'],
        ['no-dataset', 'No published dataset found'],
        ['dataset-inconsistent', 'Conflicting dataset state or reference'],
        ['dataset-invalid', 'Review dataset metadata'],
        ['unavailable', 'Readiness check unavailable'],
    ] as const)('renders %s honestly without a misleading row count', (state, title) => {
        render(<PredictorReadinessPanel report={{ state }} />);
        expect(screen.getByRole('region', { name: 'Predictor data readiness' })).toBeInTheDocument();
        expect(screen.getByText(title)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open cutoff dataset management' })).toHaveAttribute('href', '/admin/cutoff-datasets');
        expect(screen.getByRole('link', { name: 'Review separate historical source inventory' })).toHaveAttribute('href', '/admin/cutoff-datasets#historical-evidence-inventory');
        expect(screen.queryByText(/Dataset year/)).not.toBeInTheDocument();
    });

    it('labels a found row as data presence, never predictive accuracy', () => {
        const report: PredictorReadiness = { state: 'published-data-found', year: 2026, version: 2, metric: 'rank' };
        render(<PredictorReadinessPanel report={report} />);
        expect(screen.getByText('Published metric data detected')).toBeInTheDocument();
        expect(screen.getByText('Dataset year 2026 · Version 2 · Closing rank')).toBeInTheDocument();
        expect(screen.getByText(/not a complete review of row integrity/)).toBeInTheDocument();
        expect(screen.getByText(/neither runs a prediction nor verifies future admission chances/)).toBeInTheDocument();
    });
});
