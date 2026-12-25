// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CareerExplorer } from '@/components/careers/career-explorer';

describe('Career explorer UI', () => {
    it('filters selected areas, offers official sources and restores honest empty states', () => {
        render(<CareerExplorer />);
        expect(screen.getByText('13 pathways shown')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Career area'), { target: { value: 'professional' } });
        expect(screen.getByText('2 pathways shown')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Recognised qualifications and architect registration/ })).toHaveAttribute('href', 'https://coa.gov.in/index1.php?lang=1&level=0&lid=4&linkid=3');
        fireEvent.change(screen.getByLabelText('Search roles or interests'), { target: { value: 'fictional-null-role' } });
        expect(screen.getByText('0 pathways shown')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'No pathways match these filters' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Show all pathways' }));
        expect(screen.getByText('13 pathways shown')).toBeInTheDocument();
    });
    it('supports an independently retained comparison shortlist, with a three item bound', () => {
        render(<CareerExplorer />);
        for (const path of ['Software developer', 'Architect', 'Pharmacist']) fireEvent.click(screen.getByRole('button', { name: 'Shortlist ' + path }));
        expect(screen.getByText('3 / 3 selected')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Shortlist Web developer' })).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Career area'), { target: { value: 'technology' } });
        const shortlist = within(screen.getByRole('region', { name: 'Your exploration shortlist' }));
        expect(shortlist.getByRole('heading', { name: 'Architect' })).toBeInTheDocument();
        fireEvent.click(shortlist.getByRole('button', { name: 'Remove Architect from shortlist' }));
        expect(screen.getByText('2 / 3 selected')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Shortlist Web developer' })).toBeEnabled();
        fireEvent.click(screen.getByRole('button', { name: 'Clear shortlist' }));
        expect(screen.getByText('0 / 3 selected')).toBeInTheDocument();
    });
});
