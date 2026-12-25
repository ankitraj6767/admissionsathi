// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CourseCareerEvidence } from '@/components/courses/course-career-evidence';

describe('career evidence UI', () => {
    it('shows an honest missing range without default zero or fictitious recruiters', () => {
        render(<CourseCareerEvidence course={{ name: 'Test', slug: 'test', averageSalary: { min: 0 }, jobRoles: [] }} />);
        expect(screen.getByText(/No usable salary range/)).toBeInTheDocument();
        expect(screen.queryByText(/₹0/)).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: /Recorded organisation names/ })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open career explorer' })).toHaveAttribute('href', '/career-explorer');
    });
    it('retains custom figures and names without inventing currency, pay period, employer relationship or salary guarantee', () => {
        render(<CourseCareerEvidence course={{ name: 'Test', slug: 'test', averageSalary: { min: 12345, max: 23456 }, topRecruiters: ['Editor listed company'] }} />);
        expect(screen.getByText(/Recorded, source not supplied/)).toBeInTheDocument();
        expect(screen.getByText('12,345 (currency not recorded)')).toBeInTheDocument();
        expect(screen.getByText('23,456 (currency not recorded)')).toBeInTheDocument();
        expect(screen.getByText('Editor listed company')).toBeInTheDocument();
        expect(screen.getByText(/not confirmed recruiters/)).toBeInTheDocument();
        expect(screen.getByText(/No salary, placement or job is guaranteed/)).toBeInTheDocument();
    });
});
