import { z } from 'zod';

export const phoneSchema = z
    .string()
    .trim()
    .regex(/^(\+?91[-\s]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const signUpSchema = z
    .object({
        name: z.string().trim().min(2, 'Enter your full name').max(120),
        email: z.string().trim().toLowerCase().email('Enter a valid email address'),
        phone: phoneSchema.optional().or(z.literal('')),
        password: z
            .string()
            .min(8, 'Use at least 8 characters')
            .max(72, 'Password is too long')
            .regex(/[A-Z]/, 'Add one uppercase letter')
            .regex(/[a-z]/, 'Add one lowercase letter')
            .regex(/[0-9]/, 'Add one number')
            .refine(value => new TextEncoder().encode(value).length <= 72, 'Password exceeds the 72-byte limit'),
        confirmPassword: z.string(),
        acceptTerms: z.boolean().refine((v) => v, 'You must accept the terms to continue'),
        marketingOptIn: z.boolean().default(false),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
    });

export type SignUpInput = z.infer<typeof signUpSchema>;

export const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
    password: z.string().min(1, 'Enter your password'),
    callbackUrl: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
    email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export const resetPasswordSchema = z
    .object({
        token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'Use the complete reset link'),
        password: z
            .string()
            .min(8, 'Use at least 8 characters')
            .max(72, 'Password is too long')
            .regex(/[A-Z]/, 'Add one uppercase letter')
            .regex(/[0-9]/, 'Add one number')
            .refine(value => new TextEncoder().encode(value).length <= 72, 'Password exceeds the 72-byte limit'),
        confirmPassword: z.string(),
    })
    .refine((d) => d.password === d.confirmPassword, {
        message: 'Passwords do not match',
        path: ['confirmPassword'],
    });

export const updateProfileSchema = z.object({
    name: z.string().trim().min(2).max(120),
    phone: phoneSchema.optional().or(z.literal('')),
    // Omitted fields preserve recorded values. Empty strings (or null year)
    // are explicit privacy-preserving clears, not accidental undefined sets.
    stateId: z.string().regex(/^(?:[a-f0-9]{24})?$/i, 'Select a valid state').optional(),
    cityId: z.string().regex(/^(?:[a-f0-9]{24})?$/i, 'Select a valid city').optional(),
    currentQualification: z.string().trim().max(120).optional(),
    passingYear: z.union([z.number().int().min(1980).max(2100), z.string().regex(/^\d{4}$/).transform(Number).pipe(z.number().int().min(1980).max(2100)), z.null()]).optional(),
    gender: z.string().trim().max(30).optional(),
    category: z.string().trim().max(30).optional(),
    profileRevision: z.string().regex(/^[a-f0-9]{64}$/).optional(),
});

export const notificationPreferencesSchema = z.object({
    channels: z.array(z.enum(['email', 'whatsapp', 'sms', 'in_app'])).max(4).transform((channels) => [...new Set(channels)]),
    examAlerts: z.boolean(),
    admissionAlerts: z.boolean(),
    savedCollegeUpdates: z.boolean(),
    marketing: z.boolean(),
    preferencesRevision: z.string().regex(/^[a-f0-9]{64}$/).optional(),
});

/** Architecture placeholder for the OTP login flow (provider added later). */
export const requestOtpSchema = z.object({ phone: phoneSchema });
export const verifyOtpSchema = z.object({
    phone: phoneSchema,
    code: z.string().regex(/^\d{4,6}$/, 'Enter the 6-digit code'),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type NotificationPreferencesInput = z.infer<typeof notificationPreferencesSchema>;
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
