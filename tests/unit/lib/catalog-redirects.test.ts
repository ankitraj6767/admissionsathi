import { describe, expect, it } from 'vitest';
import { unstable_getResponseFromNextConfig } from 'next/experimental/testing/server';
import nextConfig from '../../../next.config';

const origin = 'https://admissionsathi.org';
const resolve = (path: string) => unstable_getResponseFromNextConfig({ url: origin + path, nextConfig });

describe('catalog routing', () => {
    it.each([
        ['/courses/b-tech/colleges?page=2&state=delhi', '/colleges/course/b-tech?page=2&state=delhi'],
        ['/sitemaps/college-tabs.xml', '/sitemaps/colleges.xml'],
    ])('redirects %s before rendering', async (from, to) => {
        const response = await resolve(from);
        expect(response.status).toBe(308);
        expect(response.headers.get('location')).toBe(origin + to);
    });

    it.each(['/courses/category/colleges', '/courses/level/colleges', '/colleges/course/b-tech',
        '/colleges/probe/fees', '/courses/b-tech/fees'])('leaves %s available', async (path) => {
        expect((await resolve(path)).headers.get('location')).toBeNull();
    });
});
