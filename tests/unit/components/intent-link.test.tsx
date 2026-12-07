// @vitest-environment jsdom
import type { ComponentProps } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IntentLink } from '@/components/ui/intent-link';

vi.mock('next/link', () => ({
    default: ({ prefetch, ...props }: ComponentProps<'a'> & { prefetch?: boolean }) =>
        <a {...props} data-prefetch={String(prefetch)} />,
}));

describe('IntentLink', () => {
    it('keeps prefetch disabled after pointer, keyboard and touch intent', () => {
        const handlers = { onMouseEnter: vi.fn(), onFocus: vi.fn(), onTouchStart: vi.fn() };
        render(<IntentLink href="/exams/ailet" {...handlers}>AILET</IntentLink>);
        const link = screen.getByRole('link', { name: 'AILET' });
        expect(link).toHaveAttribute('data-prefetch', 'false');

        fireEvent.mouseEnter(link);
        expect(link).toHaveAttribute('data-prefetch', 'false');
        fireEvent.focus(link);
        expect(link).toHaveAttribute('data-prefetch', 'false');
        fireEvent.touchStart(link);
        expect(link).toHaveAttribute('data-prefetch', 'false');
        for (const handler of Object.values(handlers)) expect(handler).toHaveBeenCalledOnce();
    });

    it('preserves the destination, accessibility attributes and activation handler', () => {
        const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
        render(
            <IntentLink href="/exams/ailet?tab=dates#schedule" aria-label="AILET schedule" onClick={onClick}>
                Exam dates
            </IntentLink>,
        );
        const link = screen.getByRole('link', { name: 'AILET schedule' });
        expect(link).toHaveAttribute('href', '/exams/ailet?tab=dates#schedule');
        fireEvent.click(link);
        expect(onClick).toHaveBeenCalledOnce();
    });
});
