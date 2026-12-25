import { describe, expect, it } from 'vitest';
import { directoryHref } from '@/lib/directory-query';

describe('directory query links', () => {
    it('keeps existing facets and sort when changing the keyword', () => {
        expect(directoryHref('/courses', new URLSearchParams('level=Undergraduate&sort=name-asc&page=3'), { q: 'data science' }))
            .toBe('/courses?level=Undergraduate&sort=name-asc&q=data+science');
    });

    it('removes only the named filters and starts again at page one', () => {
        expect(directoryHref('/colleges', { q: 'engineering', city: 'delhi', ownership: 'Government', page: '5' }, { city: undefined }))
            .toBe('/colleges?q=engineering&ownership=Government');
    });

    it('preserves a page only when explicitly requested and omits empty values', () => {
        expect(directoryHref('/articles', { q: '', category: undefined }, { page: '2' })).toBe('/articles?page=2');
        expect(directoryHref('/articles', { page: '3', q: undefined }, { page: undefined })).toBe('/articles');
    });
});
