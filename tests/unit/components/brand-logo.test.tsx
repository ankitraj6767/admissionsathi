// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BrandLogo, brandEmblemImage } from '@/components/layout/brand-logo';
import { DEFAULT_BRANDING, type BrandingConfig } from '@/lib/branding';

const branding: BrandingConfig = {
    name: 'Campus Guide',
    tagline: 'Find your next step',
    logoUrl: 'https://res.cloudinary.com/demo/image/upload/logo.png',
    logoDarkUrl: 'https://res.cloudinary.com/demo/image/upload/logo-dark.png',
    faviconUrl: 'https://res.cloudinary.com/demo/image/upload/icon.png',
};

describe('BrandLogo', () => {
    it('uses a single live compact wordmark instead of cropping the bundled full logo', () => {
        const { container, rerender } = render(<BrandLogo compact />);
        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('svg')).toBeInTheDocument();
        const words = Array.from(container.querySelectorAll('[data-brand-name]'));
        expect(words.map((word) => word.textContent).join(' ')).toBe(DEFAULT_BRANDING.name);
        for (const word of words) expect(word).not.toHaveClass('truncate');
        rerender(<BrandLogo compact variant="dark" />);
        expect(container.querySelector('img')).toBeNull();
        expect(screen.getByRole('link', { name: DEFAULT_BRANDING.name + ' home' })).toBeInTheDocument();
    });

    it('renders the configured emblem with a dynamic light and dark wordmark', () => {
        const { container, rerender } = render(<BrandLogo branding={branding} />);

        expect(screen.getByRole('link', { name: 'Campus Guide home' })).toHaveAttribute(
            'href',
            '/',
        );
        const image = container.querySelector('img')!;
        const light = new URL(image.src, 'https://site.example');
        expect(light.pathname === '/_next/image' ? light.searchParams.get('url') : image.getAttribute('src')).toBe(branding.logoUrl);
        expect(image).toHaveAttribute('width','48');
        expect(image).toHaveAttribute('height','48');
        expect(image).toHaveAttribute('loading','eager');
        expect(container.querySelector('img')).toHaveClass(
            'h-12',
            'w-12',
            'rounded-full',
            'object-contain',
        );
        expect(screen.getByText('Campus')).toHaveStyle({ color: '#073174' });
        expect(screen.getByText('Guide')).toHaveClass('text-orange');
        expect(screen.getByText('Find your next step')).toHaveStyle({ color: '#667085' });

        rerender(<BrandLogo variant="dark" branding={branding} />);
        const darkImage = container.querySelector('img')!;
        const dark = new URL(darkImage.src, 'https://site.example');
        expect(dark.pathname === '/_next/image' ? dark.searchParams.get('url') : darkImage.getAttribute('src')).toBe(branding.logoDarkUrl);
        expect(darkImage).toHaveAttribute('loading','lazy');
        expect(darkImage).toHaveAttribute('fetchpriority','low');
        expect(screen.getByText('Campus')).toHaveStyle({ color: '#FFFFFF' });
        expect(screen.getByText('Guide')).toHaveClass('text-orange');
        expect(screen.getByText('Find your next step')).toHaveStyle({
            color: 'rgba(255,255,255,0.72)',
        });
    });

    it('falls back to the inline emblem without hiding the dynamic wordmark', () => {
        const { container } = render(<BrandLogo branding={branding} />);
        const image = container.querySelector('img');

        expect(image).not.toBeNull();
        fireEvent.error(image!);

        expect(container.querySelector('img')).not.toBeInTheDocument();
        expect(container.querySelector('svg')?.parentElement).toHaveClass(
            'h-12',
            'w-12',
            'rounded-full',
        );
        expect(screen.getByText('Campus')).toBeInTheDocument();
        expect(screen.getByText('Guide')).toBeInTheDocument();
        expect(screen.getByText('Find your next step')).toBeInTheDocument();
    });
    it('reserves a compact emblem box and keeps unsupported custom destinations unchanged', () => {
        const {container} = render(<BrandLogo compact branding={branding} />);
        expect(container.querySelector('img')).toHaveAttribute('width','44');
        expect(container.querySelector('img')).toHaveAttribute('height','44');
        expect(brandEmblemImage('https://other.example/logo.png',44)).toEqual({src:'https://other.example/logo.png'});
    });
});
