import { afterEach, describe, expect, it, vi } from 'vitest';
import { publicArtifactOrigin, publicComparisonShareUrl } from '@/lib/public-artifact-origin';
import { configuredPublicExportOrigin } from '@/lib/configured-public-export-origin';
import { publicComparisonProfileLink } from '@/lib/public-comparison-spreadsheet';

afterEach(() => vi.unstubAllEnvs());

describe('export origin boundary', () => {
    it.each([undefined, null, 'http://example.com', 'https://localhost', 'https://127.0.0.1', 'https://[::1]', 'https://0x7f000001', 'https://example.local', 'https://example.internal', 'https://example.test', 'https://only.example', 'https://abc.onion', 'https://bad..com', 'https://-bad.com', 'https://bad-.com', 'https://example.com.', 'https://example.com:443', 'https://example.com:8443', 'https://example.com/a', 'https://example.com//', 'https://example.com?', 'https://example.com#', 'https://example.com/?token=x', 'https://example.com#token=x', 'https://user:pw@example.com', 'https://example%2ecom', 'https://example.com\\escape'])('rejects invalid or non-public origin %j', input => {
        expect(publicArtifactOrigin(input)).toBeNull();
    });
    it('accepts exact syntactically valid HTTPS DNS origin without an explicit port', () => {
        expect(publicArtifactOrigin(' https://Verified.Example.com/ ')).toBe('https://verified.example.com');
        expect(publicArtifactOrigin('https://admissionsathi-sepia.vercel.app')).toBe('https://admissionsathi-sepia.vercel.app');
    });
    it('never falls back to unrelated canonical, capability, Vercel alias or auth URL', () => {
        vi.stubEnv('PUBLIC_EXPORT_ORIGIN','');
        vi.stubEnv('NEXT_PUBLIC_SITE_URL','https://canonical.example.com');
        vi.stubEnv('CAPABILITY_EMAIL_ORIGIN','https://capability.example.com');
        vi.stubEnv('AUTH_URL','https://auth.example.com');
        vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL','other.vercel.app');
        expect(configuredPublicExportOrigin()).toBeNull();
        vi.stubEnv('PUBLIC_EXPORT_ORIGIN','https://verified.example.com/');
        expect(configuredPublicExportOrigin()).toBe('https://verified.example.com');
    });
    it('builds only exact public paths and same-browser-origin direct selection shares', () => {
        const origin = 'https://verified.example.com';
        expect(publicComparisonProfileLink(origin,'public-college','fees')).toBe(origin+'/colleges/public-college/fees');
        expect(publicComparisonProfileLink(null,'public-college','fees')).toBe('/colleges/public-college/fees');
        for (const slug of ['../private','bad?share=token','/admin','https://other.example.com','a%2fb']) expect(publicComparisonProfileLink(origin,slug)).toBe('Not reported');
        for (const section of ['../admin','fees?source=secret','reviews#private']) expect(publicComparisonProfileLink(origin,'public-college',section)).toBe('Not reported');
        expect(publicComparisonShareUrl(origin,['public-college','second','../private','public-college'])).toBe(origin+'/compare-colleges?colleges=public-college,second');
        expect(publicComparisonShareUrl(origin+'/compare-colleges?share=secret',['public-college'])).toBeNull();
        expect(publicComparisonShareUrl('http://localhost:3000',['public-college'])).toBeNull();
        expect(publicComparisonShareUrl(origin,[])).toBeNull();
    });
});
