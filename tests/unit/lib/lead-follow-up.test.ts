import { describe, expect, it } from 'vitest';
import { changedLeadFollowUpInput, leadFollowUpHasChanged, leadFollowUpInputValue, parseLeadFollowUpInput } from '@/lib/admin/lead-follow-up';
import { adminLeadUpdateSchema } from '@/schemas/lead.schema';

describe('lead follow-up datetime', () => {
    it('converts India-local midnight to the previous UTC day and preserves explicit offsets', () => {
        const local = parseLeadFollowUpInput('2026-12-26T00:05');
        const utc = parseLeadFollowUpInput('2026-12-25T18:35:00.000Z');
        const offset = parseLeadFollowUpInput('2026-12-26T00:05:00+05:30');
        expect(local).toEqual({ kind: 'set', date: new Date('2026-12-25T18:35:00.000Z') });
        expect(offset).toEqual(utc);
        expect(local).toEqual(utc);
    });
    it('distinguishes blank, omitted, invalid and unchanged inputs', () => {
        expect(parseLeadFollowUpInput(undefined)).toEqual({ kind: 'omit' });
        expect(parseLeadFollowUpInput('')).toEqual({ kind: 'clear' });
        expect(parseLeadFollowUpInput('2027-02-29T09:00')).toEqual({ kind: 'invalid' });
        expect(parseLeadFollowUpInput('2028-02-29T09:00').kind).toBe('set');
        expect(parseLeadFollowUpInput('2026-12-25T24:00').kind).toBe('invalid');
        expect(parseLeadFollowUpInput('2026-12-25T10:00+15:00').kind).toBe('invalid');
        expect(leadFollowUpHasChanged(parseLeadFollowUpInput('2026-12-26T00:05'), new Date('2026-12-25T18:35:00Z'))).toBe(false);
        expect(leadFollowUpHasChanged({ kind: 'clear' }, undefined)).toBe(false);
    });
    it('preserves a previously stored instant by omitting untouched minute display', () => {
        const stored = '2026-12-25T18:35:27.125Z';
        expect(leadFollowUpInputValue(stored)).toBe('2026-12-26T00:05');
        expect(changedLeadFollowUpInput('2026-12-26T00:05', leadFollowUpInputValue(stored))).toBeUndefined();
        expect(changedLeadFollowUpInput('', leadFollowUpInputValue(stored))).toBe('');
        expect(changedLeadFollowUpInput('2026-12-26T00:05', '')).toBe('2026-12-26T00:05');
    });
    it('existing workflow schema rejects invalid date and allows explicit clear or omission', () => {
        expect(adminLeadUpdateSchema.safeParse({ id: 'lead', followUpAt: '2026-02-31T08:00' }).success).toBe(false);
        expect(adminLeadUpdateSchema.parse({ id: 'lead', followUpAt: '' }).followUpAt).toBe('');
        expect(adminLeadUpdateSchema.parse({ id: 'lead' })).not.toHaveProperty('followUpAt');
    });
});
