// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { visibleAdminNavigation } from '@/lib/admin/navigation';
import { DEFAULT_BRANDING } from '@/lib/branding';

const mocks = vi.hoisted(() => ({ link: vi.fn() }));
vi.mock('@/components/admin/admin-route-link', () => ({
    AdminRouteLink: ({ href, children, ...props }: ComponentProps<'a'>) => {
        mocks.link(href);
        return <a href={href} {...props}>{children}</a>;
    },
}));
vi.mock('@/components/layout/brand-logo', () => ({ BrandLogo: () => <span>Brand</span> }));

import { AdminNavigation } from '@/components/admin/admin-navigation';

const badges = { newLeads: 0, pendingReviews: 0, draftContent: 0 };
beforeEach(() => mocks.link.mockClear());

describe('permission-scoped admin navigation rerenders', () => {
    it('updates only active rows when switching routes, retaining unrelated links and focus', () => {
        const groups = visibleAdminNavigation(['college.read', 'course.read', 'exam.read']);
        const props = { groups, branding: DEFAULT_BRANDING, badges };
        const { rerender } = render(<AdminNavigation {...props} pathname="/admin/exams" />);
        const colleges = screen.getByRole('link', { name: 'Colleges' });
        const exams = screen.getByRole('link', { name: 'Exams' });
        const courses = screen.getByRole('link', { name: 'Courses' });
        expect(exams).toHaveAttribute('aria-current', 'page');
        colleges.focus();
        mocks.link.mockClear();
        rerender(<AdminNavigation {...props} pathname="/admin/courses" />);
        expect(screen.getByRole('link', { name: 'Colleges' })).toBe(colleges);
        expect(colleges).toHaveFocus();
        expect(courses).toHaveAttribute('aria-current', 'page');
        expect(exams).not.toHaveAttribute('aria-current');
        expect(mocks.link.mock.calls.map(([href]) => href).filter(href => href !== '/admin').sort()).toEqual(['/admin/courses', '/admin/exams']);
    });

    it('does not retain the navigation item of a permission that was removed', () => {
        const { rerender } = render(<AdminNavigation groups={visibleAdminNavigation(['course.read', 'exam.read'])}
            pathname="/admin/exams" branding={DEFAULT_BRANDING} badges={badges} />);
        expect(screen.getByRole('link', { name: 'Courses' })).toBeInTheDocument();
        rerender(<AdminNavigation groups={visibleAdminNavigation(['exam.read'])} pathname="/admin/exams"
            branding={DEFAULT_BRANDING} badges={badges} />);
        expect(screen.queryByRole('link', { name: 'Courses' })).toBeNull();
        expect(screen.getByRole('link', { name: 'Exams' })).toHaveAttribute('aria-current', 'page');
    });
});
