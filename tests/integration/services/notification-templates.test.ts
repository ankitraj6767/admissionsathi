import { afterEach, describe, expect, it, vi } from 'vitest';
import { EmailTemplate, Notification, WhatsAppTemplate } from '@/db/models/system.model';
import {
    processNotificationQueue,
    queueNotification,
    renderTemplate,
    unresolvedPlaceholders,
} from '@/services/notification.service';
import { env } from '@/lib/env';

// Capture provider request payloads locally; never use the network or log
// private email/WhatsApp content. Adapter choices are restored after each test.
const initial = { EMAIL_PROVIDER: env.EMAIL_PROVIDER, WHATSAPP_PROVIDER: env.WHATSAPP_PROVIDER, RESEND_API_KEY: env.RESEND_API_KEY, WHATSAPP_API_TOKEN: env.WHATSAPP_API_TOKEN, WHATSAPP_PHONE_NUMBER_ID: env.WHATSAPP_PHONE_NUMBER_ID };
afterEach(() => {
    Object.assign(env, initial);
    vi.unstubAllGlobals();
});
function captureSend() {
    const sends: Record<string, unknown>[] = [];
    Object.assign(env, { EMAIL_PROVIDER: 'resend', WHATSAPP_PROVIDER: 'meta', RESEND_API_KEY: 'test', WHATSAPP_API_TOKEN: 'test', WHATSAPP_PHONE_NUMBER_ID: 'test' });
    vi.stubGlobal('fetch', vi.fn(async (_url: string, request?: RequestInit) => {
        const payload = JSON.parse(String(request?.body)) as Record<string, unknown>;
        sends.push(payload);
        return new Response(JSON.stringify({ id: 'test-message' }), { status: 200 });
    }));
    return sends;
}

async function seedEmailTemplate(overrides: Record<string, unknown> = {}) {
    return EmailTemplate.create({
        key: 'lead.acknowledgement',
        name: 'Lead acknowledgement',
        subject: 'Hello {{name}}, ref {{reference}}',
        bodyHtml: '<p>Hi {{name}}, {{counsellorName}} will call you.</p>',
        bodyText: 'Hi {{name}}, {{counsellorName}} will call you.',
        availableVariables: ['name', 'reference', 'counsellorName'],
        status: 'active',
        ...overrides,
    });
}

async function seedWhatsappTemplate(overrides: Record<string, unknown> = {}) {
    return WhatsAppTemplate.create({
        key: 'booking.requested',
        name: 'Booking request acknowledgement',
        bodyText: 'Hi {{name}}, your preferred time is {{scheduledAt}}.',
        availableVariables: ['name', 'scheduledAt'],
        approvalStatus: 'approved',
        status: 'active',
        ...overrides,
    });
}

describe('renderTemplate', () => {
    it('substitutes placeholders, with or without inner spaces', () => {
        expect(renderTemplate('Hi {{name}} / {{ name }}', { name: 'Aarav' })).toBe('Hi Aarav / Aarav');
    });

    it('replaces an unknown placeholder with an empty string rather than leaving it raw', () => {
        expect(renderTemplate('Hi {{name}}{{missing}}', { name: 'Aarav' })).toBe('Hi Aarav');
    });
});

describe('email templates applied by the worker', () => {
    it('uses the admin template subject and body over the queued copy', async () => {
        await seedEmailTemplate();
        const sends = captureSend();

        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: 'aarav@example.com',
            title: 'Inline fallback subject',
            body: 'Inline fallback body',
            variables: { name: 'Aarav', reference: 'AS2607001', counsellorName: 'Neha' },
        });
        await processNotificationQueue(10);

        expect(sends).toHaveLength(1);
        expect(sends[0]?.subject).toBe('Hello Aarav, ref AS2607001');
    });

    it('falls back to the queued copy when no template exists for the event', async () => {
        const sends = captureSend();

        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: 'aarav@example.com',
            title: 'Inline fallback subject',
            body: 'Inline fallback body',
            variables: { name: 'Aarav' },
        });
        await processNotificationQueue(10);

        expect(sends[0]?.subject).toBe('Inline fallback subject');
    });

    it('ignores an inactive template, so unpublishing one restores the fallback', async () => {
        await seedEmailTemplate({ status: 'inactive' });
        const sends = captureSend();

        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: 'aarav@example.com',
            title: 'Inline fallback subject',
            body: 'Inline fallback body',
        });
        await processNotificationQueue(10);

        expect(sends[0]?.subject).toBe('Inline fallback subject');
    });

    it('keeps the queued subject when the template renders an empty one', async () => {
        await seedEmailTemplate({ subject: '{{missingVariable}}' });
        const sends = captureSend();

        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: 'aarav@example.com',
            title: 'Inline fallback subject',
            body: 'Inline fallback body',
        });
        await processNotificationQueue(10);

        expect(sends[0]?.subject).toBe('Inline fallback subject');
    });
});

describe('WhatsApp templates applied by the worker', () => {
    it('uses an approved template body', async () => {
        await seedWhatsappTemplate();
        const sends = captureSend();

        await queueNotification({
            event: 'booking.requested',
            channel: 'whatsapp',
            to: '9876500001',
            title: 'Counselling request received',
            body: 'Inline fallback body',
            variables: { name: 'Aarav', scheduledAt: '12 Aug, 4:00 pm' },
        });
        await processNotificationQueue(10);

        expect(sends[0]?.text).toEqual({ body: 'Hi Aarav, your preferred time is 12 Aug, 4:00 pm.' });
    });

    it('refuses an unapproved template — the provider would reject it anyway', async () => {
        await seedWhatsappTemplate({ approvalStatus: 'draft' });
        const sends = captureSend();

        await queueNotification({
            event: 'booking.requested',
            channel: 'whatsapp',
            to: '9876500001',
            title: 'Counselling request received',
            body: 'Inline fallback body',
            variables: { name: 'Aarav', scheduledAt: '12 Aug, 4:00 pm' },
        });
        await processNotificationQueue(10);

        expect(sends[0]?.text).toEqual({ body: 'Inline fallback body' });
    });
});

describe('legacy appointment delivery', () => {
    it('cancels unbound confirmation rows rather than sending a previously preferred slot', async () => {
        const sends = captureSend();
        await queueNotification({ event: 'booking.confirmed', channel: 'whatsapp', to: '9876500001', title: 'Legacy', body: 'Legacy' });
        await queueNotification({ event: 'booking.reminder', channel: 'email', to: 'aarav@example.com', title: 'Legacy', body: 'Legacy' });
        const result = await processNotificationQueue(10);
        expect(result.cancelled).toBe(2);
        expect(sends).toHaveLength(0);
    });
});

describe('queueNotification', () => {
    it('stores the template variables on the notification for the worker to use', async () => {
        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: 'aarav@example.com',
            title: 'Subject',
            body: 'Body',
            variables: { name: 'Aarav' },
        });

        const row = await Notification.findOne({ event: 'lead.acknowledgement' }).lean();
        expect((row?.payload as { variables?: Record<string, string> })?.variables).toEqual({
            name: 'Aarav',
        });
    });
});

describe('templates whose placeholders cannot be filled', () => {
    it('falls back rather than sending "Hi ," when no variables were supplied', async () => {
        await seedEmailTemplate({ bodyHtml: '<p>Hi {{name}}, ref {{reference}}.</p>', subject: 'Hello' });
        const sends = captureSend();

        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: 'aarav@example.com',
            title: 'Inline fallback subject',
            body: 'Inline fallback body',
            // no `variables` — the mistake this guard exists to catch
        });
        await processNotificationQueue(10);

        expect(sends[0]?.subject).toBe('Inline fallback subject');
    });

    it('falls back when only some placeholders are supplied', async () => {
        await seedEmailTemplate({ bodyHtml: '<p>Hi {{name}}, ref {{reference}}.</p>', subject: 'Hello' });
        const sends = captureSend();

        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: 'aarav@example.com',
            title: 'Inline fallback subject',
            body: 'Inline fallback body',
            variables: { name: 'Aarav' },
        });
        await processNotificationQueue(10);

        expect(sends[0]?.subject).toBe('Inline fallback subject');
        expect(sends[0]?.text).toBe('Inline fallback body');
    });

    it('uses a placeholder-free template even with no variables', async () => {
        await seedEmailTemplate({ subject: 'Welcome to Admission Sathi', bodyHtml: '<p>Your account is ready.</p>' });
        const sends = captureSend();

        await queueNotification({
            event: 'lead.acknowledgement',
            channel: 'email',
            to: 'aarav@example.com',
            title: 'Inline fallback subject',
            body: 'Inline fallback body',
        });
        await processNotificationQueue(10);

        expect(sends[0]?.subject).toBe('Welcome to Admission Sathi');
    });

    it('applies the same rule to WhatsApp', async () => {
        await seedWhatsappTemplate({ bodyText: 'Hi {{name}}, on {{scheduledAt}}.' });
        const sends = captureSend();

        await queueNotification({
            event: 'booking.requested',
            channel: 'whatsapp',
            to: '9876500001',
            title: 'Counselling request received',
            body: 'Inline fallback body',
            variables: { name: 'Aarav' },
        });
        await processNotificationQueue(10);

        expect(sends[0]?.text).toEqual({ body: 'Inline fallback body' });
    });
});

describe('unresolvedPlaceholders', () => {
    it('lists each missing key once', () => {
        expect(unresolvedPlaceholders('{{a}} {{b}} {{a}}', { a: 'x' })).toEqual(['b']);
    });

    it('treats an empty-string value as missing', () => {
        expect(unresolvedPlaceholders('{{a}}', { a: '' })).toEqual(['a']);
    });

    it('returns nothing for a template without placeholders', () => {
        expect(unresolvedPlaceholders('Plain copy', {})).toEqual([]);
    });
});
