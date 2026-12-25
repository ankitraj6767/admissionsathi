// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { JosaaCutoffExplorer } from '@/components/predictors/josaa-cutoff-explorer';
import {packJosaaRows} from '@/lib/josaa-cutoff-filters';
import { josaaCutoffRows } from '@/lib/josaa-cutoff-data';

describe('JoSAA cutoff explorer', () => {
    it('shows exact initial OPEN gender-neutral rows and accessible controls with source link', () => {
        render(<JosaaCutoffExplorer packedRows={packJosaaRows(josaaCutoffRows)} />);
        expect(screen.getByRole('status')).toHaveTextContent('41 matching records');
        expect(screen.getByLabelText('Seat type / category')).toHaveValue('OPEN');
        expect(screen.getByLabelText('Gender pool')).toHaveValue('Gender-Neutral');
        expect(screen.getByLabelText('Quota')).toHaveValue('AI');
        expect(screen.getByRole('link', { name: /Verify at JoSAA/ })).toHaveAttribute('href', 'https://josaa.admissions.nic.in/Applicant/seatallotmentresult/currentorcr.aspx');
        expect(screen.getByText(/Historical reference only/)).toBeInTheDocument();
        expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(26);
        fireEvent.click(screen.getByRole('button',{name:'Next'}));expect(screen.getByRole('status')).toHaveTextContent('Showing 26–41');
        fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'IR-E-U-0064'}});
        fireEvent.change(screen.getByLabelText('Academic programme'),{target:{value:'Mechanical Engineering (4 Years, Bachelor of Technology)'}});
        expect(within(screen.getByRole('table')).getByText('12088')).toBeInTheDocument();
        expect(within(screen.getByRole('table')).getByText('Official all-IIT table row 2067')).toBeInTheDocument();
    });
    it('filters exact categories/pools, preserves P text and shows honest empty states and reset', () => {
        render(<JosaaCutoffExplorer packedRows={packJosaaRows(josaaCutoffRows)} />);
        fireEvent.change(screen.getByLabelText('Institute'), { target: { value: 'IR-E-U-0456' } });
        expect(screen.getByRole('status')).toHaveTextContent('4 matching records');
        fireEvent.change(screen.getByLabelText('Academic programme'), { target: { value: 'Mechanical Engineering (4 Years, Bachelor of Technology)' } });
        fireEvent.change(screen.getByLabelText('Seat type / category'), { target: { value: 'SC (PwD)' } });
        const table = within(screen.getByRole('table'));
        expect(table.getAllByText('21P')).toHaveLength(2);
        expect(table.getAllByText('Preparatory rank list (P)')).toHaveLength(2);
        expect(screen.getByRole('status')).toHaveTextContent('1 matching record');
        fireEvent.change(screen.getByLabelText('Gender pool'), { target: { value: 'Female-only (including Supernumerary)' } });
        expect(screen.getByRole('status')).toHaveTextContent('0 matching records');
        expect(screen.getByText(/Absence here is not evidence/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }));
        expect(screen.getByRole('status')).toHaveTextContent('41 matching records');
    });
});
