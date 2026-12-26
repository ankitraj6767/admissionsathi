import { describe, expect, it } from 'vitest';
import { assistantAnswerMode, assistantInlineHref, isPublicAssistantPath, redactAssistantSecrets, safeAssistantCitations, safeAssistantTextStream } from '@/lib/assistant-citation-safety';
import { stageAssistantQuestion, takeAssistantQuestion } from '@/lib/assistant-handoff';

describe('assistant citation boundary', () => {
    it('accepts only approved public route shapes, excluding deceptive or private destinations', () => {
        for (const link of ['/colleges/iit-bombay', '/colleges/city/new-delhi', '/courses/b-tech', '/historical-admission-ranks', '/kerala-medical-historical-ranks', '/kerala-pg-medical-historical-ranks', '/kerala-pg-dental-historical-ranks', '/kerala-llm-historical-ranks', '/kerala-pg-nursing-historical-ranks', '/kerala-ayush-allied-historical-ranks', '/kerala-architecture-historical-ranks', '/kerala-pharmacy-historical-ranks', '/jenpas-ug-historical-ranks', '/jeca-mca-historical-ranks', '/wbjee-pharmacy-historical-ranks', '/anm-gnm-historical-ranks', '/jemscn-historical-ranks', '/jelet-lateral-entry-historical-ranks', '/tamil-nadu-mba-historical-ranks', '/tamil-nadu-mca-historical-ranks', '/tamil-nadu-mca-historical-marks', '/maharashtra-ug-management-historical-merit', '/maharashtra-bca-historical-merit', '/maharashtra-ug-management-state-historical-merit', '/maharashtra-bca-state-historical-merit', '/josaa-nit-historical-ranks', '/josaa-iiit-gfti-historical-ranks', '/nift-pg-historical-ranks', '/telangana-eapcet-cutoffs', '/education-loans/sbi', '/book-counselling']) {
            expect(isPublicAssistantPath(link), link).toBe(true);
        }
        for (const link of ['//evil.test', '/\\evil.test', '/%2f%2fevil.test', 'https://evil.test', 'javascript:alert(1)', '/api/auth', '/dashboard/profile', '/admin', '/verify-email', '/newsletter/unsubscribe', '/colleges/../admin', '/colleges/iit-bombay?next=https://evil.test', '/colleges/iit-bombay#token=private', '/colleges/iit-bombay\n']) {
            expect(isPublicAssistantPath(link), link).toBe(false);
        }
    });
    it('deduplicates, validates shape and disables invented model links even to allowed routes', () => {
        const sources = safeAssistantCitations([{ label: 'IIT Bombay', url: '/colleges/iit-bombay' }, { label: 'Duplicate', url: '/colleges/iit-bombay' }, { label: 'Unsafe', url: '//evil.test' }, null, { label: 'Wrong shape', url: {} }, { label: '\u0000', url: '/colleges/blank' }]);
        expect(sources).toEqual([{ label: 'IIT Bombay', url: '/colleges/iit-bombay' }]);
        expect(assistantInlineHref('/colleges/iit-bombay', sources)).toBe('/colleges/iit-bombay');
        expect(assistantInlineHref('/colleges/nonexistent', sources)).toBeNull();
        expect(assistantInlineHref('/dashboard/profile', sources)).toBeNull();
        expect(assistantInlineHref('/book-counselling', [])).toBe('/book-counselling');
    });
    it('does not echo recognizable split secrets in stream, prompts, or labels', async () => {
        const proof = '1800000000000.' + 'a'.repeat(42) + '-';
        const bearer = 'b'.repeat(30);
        const token = 's'.repeat(43);
        const message = `Try ${proof} Bearer ${bearer} https://example.test/verify-email#token=${token} safely.`;
        const safe = redactAssistantSecrets(message);
        expect(redactAssistantSecrets(safe)).toBe(safe);
        expect(safe).not.toContain(proof);
        expect(safe).not.toContain(bearer);
        expect(safe).not.toContain(token);
        let streamed = '';
        for await (const chunk of safeAssistantTextStream((async function* () {
            for (const char of message) yield char;
        })())) {
            streamed += chunk;
            expect(chunk).not.toContain(proof);
            expect(chunk).not.toContain(token);
        }
        expect(streamed).toBe(safe);
        expect(safeAssistantCitations([{ label: message, url: '/colleges/iit-bombay' }])[0].label).not.toContain(proof);
    });
    it('labels actual provider and source availability independently', () => {
        expect(assistantAnswerMode('source-navigation', true)).toBe('reviewed-guide');
        expect(assistantAnswerMode('mock', true)).toBe('source-fallback');
        expect(assistantAnswerMode('mock', false)).toBe('general-fallback');
        expect(assistantAnswerMode('nvidia', false)).toBe('general-model');
        expect(assistantAnswerMode('nvidia', true)).toBe('source-model');
    });
    it('passes homepage question one time in memory without a query or persisted record', () => {
        expect(stageAssistantQuestion('Private rank question', 100)).toBe('/ai-assistant');
        expect(takeAssistantQuestion(101)).toBe('Private rank question');
        expect(takeAssistantQuestion(102)).toBeUndefined();
        stageAssistantQuestion('Expired question', 100);
        expect(takeAssistantQuestion(60_101)).toBeUndefined();
    });
});
