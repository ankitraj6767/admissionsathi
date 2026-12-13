import { expect, it } from 'vitest';
import config from '../../../vercel.json';

const deny = config.routes.find((route) => route.mitigate.action === 'deny')!;
const path = new RegExp(deny.src);
const agent = new RegExp(deny.has.find((condition) => condition.key === 'user-agent')!.value);

it('denies only the selected crawlers and leaves robots.txt available', () => {
    expect(path.test('/robots.txt')).toBe(false);
    expect(path.test('/')).toBe(true);
    expect(path.test('/colleges/example/fees')).toBe(true);
    for (const name of ['meta-externalagent', 'Meta-ExternalAgent', 'META-WEBINDEXER', 'Bytespider',
        'AhrefsBot', 'SEMRUSHBOT', 'mj12bot', 'DotBot']) {
        expect(agent.test('Mozilla/5.0 (compatible; ' + name + '/1.1)')).toBe(true);
    }
    for (const name of ['meta-externalfetcher', 'facebookexternalhit', 'Googlebot', 'bingbot', 'Applebot', 'Chrome', 'NotDotBot', 'AhrefsBotExtra']) {
        expect(agent.test(name + '/1.1')).toBe(false);
    }
});
