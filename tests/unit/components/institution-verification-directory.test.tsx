// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InstitutionVerificationDirectory } from '@/components/verification/institution-verification-directory';

describe('institution verification directory', () => {
    it('filters actual public regulator resources and never labels institutions verified', () => {
        render(<InstitutionVerificationDirectory />);
        expect(screen.getByText('11 authorities to explore')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Programme area'), { target: { value: 'medicine' } });
        fireEvent.change(screen.getByLabelText('Study mode'), { target: { value: 'campus' } });
        expect(screen.getByText('3 authorities to explore')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Search medical colleges and courses/ })).toHaveAttribute('href', 'https://nmc.org.in/information-desk-college-and-course-search');
        expect(screen.queryByRole('link', { name: /Open DEB recognition lookup/ })).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Study mode'), { target: { value: 'distance-online' } });
        expect(screen.getByRole('link', { name: /Open DEB recognition lookup/ })).toHaveAttribute('href', 'https://deb.ugc.ac.in/Recognition');
        expect(screen.getByText(/Some regulated programmes have additional restrictions/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Show all authorities' }));
        expect(screen.getByText('11 authorities to explore')).toBeInTheDocument();
    });
    it('marks checklist steps without presenting completion as regulatory verification', () => {
        render(<InstitutionVerificationDirectory />);
        const checks=screen.getAllByRole('checkbox');
        expect(checks).toHaveLength(6);
        for(const check of checks) fireEvent.click(check);
        expect(screen.getByText('6 / 6 steps marked')).toBeInTheDocument();
        expect(screen.getByText(/All steps marked. This is not a recognition or approval decision/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'Reset checklist'}));
        expect(screen.getByText('0 / 6 steps marked')).toBeInTheDocument();
    });
});
