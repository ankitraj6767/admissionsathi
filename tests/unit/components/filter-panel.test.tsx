// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { FilterPanel, type FilterGroup } from '@/components/shared/filter-panel';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
    useRouter: () => router,
    useSearchParams: () => new URLSearchParams('q=engineering&page=3'),
}));

const groups: FilterGroup[] = [
    { key: 'city', label: 'City', type: 'select', options: [{ label: 'Delhi', value: 'delhi' }] },
    { key: 'mode', label: 'Mode', type: 'checkbox', options: [{ label: 'Full time', value: 'full' }] },
];

beforeEach(() => {
    router.push.mockReset();
    render(<FilterPanel groups={groups} basePath="/colleges" />);
});

it('submits mobile filters together, preserving search and resetting pagination', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    const sheet = within(screen.getByRole('dialog'));
    fireEvent.change(sheet.getByLabelText('City'), { target: { value: 'delhi' } });
    fireEvent.click(sheet.getByLabelText('Full time'));
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.click(sheet.getByText('Show results'));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/colleges?q=engineering&city=delhi&mode=full', { scroll: false });
});

it('skips an unchanged sheet and still applies desktop filters immediately', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.click(screen.getByText('Show results'));
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('Full time'));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/colleges?q=engineering&mode=full', { scroll: false });
});

it('discards staged filters when dismissed rather than navigating', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    const sheet = within(screen.getByRole('dialog'));
    fireEvent.change(sheet.getByLabelText('City'), { target: { value: 'delhi' } });
    fireEvent.click(sheet.getByRole('button', { name: 'Close filters' }));
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
});

it('allows removing one draft selection before applying the remaining filters', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    const sheet = within(screen.getByRole('dialog'));
    fireEvent.change(sheet.getByLabelText('City'), { target: { value: 'delhi' } });
    fireEvent.click(sheet.getByLabelText('Full time'));
    fireEvent.click(sheet.getByRole('button', { name: 'Remove City: Delhi' }));
    fireEvent.click(sheet.getByText('Show results'));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/colleges?q=engineering&mode=full', { scroll: false });
});
