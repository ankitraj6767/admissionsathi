import { z } from 'zod';

export const newsletterOptInSchema = z.object({
    email: z.string().trim().toLowerCase().max(254).email('Enter a valid email address'),
    consent: z.boolean().refine(value => value === true, 'Choose whether to request an email subscription'),
});

export const newsletterCapabilitySchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
