import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const layout = readFileSync(new URL('../../../src/app/layout.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../../../src/app/globals.css', import.meta.url), 'utf8');

describe('college profile scroll policy', () => {
    it('declares the Next route-transition scroll contract without overriding ordinary smooth scrolling', () => {
        // Next temporarily disables smooth motion during a page transition
        // only when this attribute is present; hash navigation is separate.
        expect(layout).toMatch(/<html\b[^>]*\bdata-scroll-behavior="smooth"[^>]*>/);
        expect(css).toMatch(/html\s*\{[^}]*scroll-behavior:\s*smooth;/);
    });
    it('overrides smooth motion only while a college profile is present, with native scroll padding intact', () => {
        expect(css).toMatch(/html\s*\{[^}]*scroll-behavior:\s*smooth;[^}]*scroll-padding-top:\s*96px;/);
        expect(css).toMatch(/html:has\(\[data-college-profile\]\)\s*\{\s*scroll-behavior:\s*auto;\s*\}/);
        expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*html\s*\{\s*scroll-behavior:\s*auto;/);
        expect(css).not.toMatch(/html:has\(\[data-college-profile\]\)\s*\{[^}]*overflow:\s*hidden/);
    });
});
