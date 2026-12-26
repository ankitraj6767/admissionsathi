import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../../src/app/globals.css', import.meta.url), 'utf8');

describe('college profile scroll policy', () => {
    it('overrides smooth motion only while a college profile is present, with native scroll padding intact', () => {
        expect(css).toMatch(/html\s*\{[^}]*scroll-behavior:\s*smooth;[^}]*scroll-padding-top:\s*96px;/);
        expect(css).toMatch(/html:has\(\[data-college-profile\]\)\s*\{\s*scroll-behavior:\s*auto;\s*\}/);
        expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*html\s*\{\s*scroll-behavior:\s*auto;/);
        expect(css).not.toMatch(/html:has\(\[data-college-profile\]\)\s*\{[^}]*overflow:\s*hidden/);
    });
});
