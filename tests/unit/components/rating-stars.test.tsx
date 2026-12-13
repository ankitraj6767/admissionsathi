// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { RatingStars } from '@/components/ui/primitives';

it('keeps five stars, the original rounding thresholds and accessible rating in one SVG', () => {
    const { container, rerender } = render(<RatingStars value={0} />);
    for (const value of [0, 1, 2.5, 3.74, 3.75, 4.5, 5]) {
        rerender(<RatingStars value={value} count={18} />);
        expect(container.querySelectorAll('svg')).toHaveLength(1);
        const stars = (color: string) =>
            container.querySelector('path.' + color)?.getAttribute('d')?.match(/M/g)?.length ?? 0;
        const filled = Math.floor(Math.round(value * 2) / 2);
        expect(stars('text-amber-alert')).toBe(filled);
        expect(stars('text-line')).toBe(5 - filled);
        expect(container).toHaveTextContent('Rated ' + value.toFixed(1) + ' out of 5');
        expect(container).toHaveTextContent('(18)');
    }
});
