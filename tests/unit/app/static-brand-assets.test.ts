import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('serves conventional icon and preview paths as static files outside the catch-all page', () => {
    const favicon = readFileSync('public/favicon.ico');
    expect(favicon.readUInt32LE(0)).toBe(65536);
    expect(favicon.readUInt16LE(4)).toBeGreaterThan(0);
    for (const [path, width, height] of [
        ['apple-touch-icon.png', 180, 180],
        ['apple-touch-icon-precomposed.png', 180, 180],
        ['brand/og-default.png', 1200, 630],
    ] as const) {
        const png = readFileSync('public/' + path);
        expect(png.toString('hex', 0, 8)).toBe('89504e470d0a1a0a');
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
    }
});
