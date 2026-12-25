import { isClosedAccountTombstone } from './closed-account';
import { notSelfClosedAccountFilter } from './closed-account-query';
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import { z } from 'zod';
import { authConfig } from './auth.config';
import { credentialVersion, matchesCredentialVersion } from './credential-version';
import { verifiedGoogleMailbox, canLinkVerifiedGoogleMailbox } from './provider-identity';
import { verifyPassword } from './password';
import { resolveLiveAccess } from './live-permissions';
import { readLiveAccessUser, readLiveRolePermissions } from '@/db/repositories/live-access.repository';
import { connectToDatabase } from '@/db/connect';
import { User } from '@/db/models/user.model';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';

const credentialsSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

/**
 * Converts a hydrated Mongoose user into a plain, structured-cloneable object.
 *
 * This is not cosmetic. `jose` runs `structuredClone()` over the JWT payload
 * before encrypting it, and Mongoose 8 hands back document arrays wrapped in a
 * `Proxy` (for change tracking). The proxy is transparent enough that
 * `Array.isArray()`, `constructor.name` and the prototype all say "Array", but
 * `structuredClone()` refuses to clone a proxy and throws
 * `DataCloneError: [object Array] could not be cloned`.
 *
 * Passing `user.roles` straight through therefore made *every* credentials
 * sign-in fail, and Auth.js reported it as a generic `CallbackRouteError` — which
 * the login action then relabelled "Invalid email or password". Copying the
 * arrays out of the proxy and coercing the scalars keeps the payload cloneable.
 */
async function toSessionUser(user: {
    _id: unknown;
    name: string;
    email: string;
    image?: string | null;
    roles: string[];
    extraPermissions?: string[];
    deniedPermissions?: string[];
    credentialVersion?: number;
}) {
    const roles = Array.from(user.roles ?? [], (role) => String(role));

    const version = credentialVersion(user.credentialVersion);
    if (version === null) throw new Error('Invalid credential version');
    return {
        credentialVersion: version,
        id: String(user._id),
        name: String(user.name),
        email: String(user.email),
        image: user.image ? String(user.image) : null,
        ...resolveLiveAccess(roles, user.extraPermissions, user.deniedPermissions, await readLiveRolePermissions(roles)),
    };
}

const googleEnabled = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
    ...authConfig,
    secret: env.AUTH_SECRET,
    providers: [
        ...(googleEnabled
            ? [
                Google({
                    clientId: env.AUTH_GOOGLE_ID!,
                    clientSecret: env.AUTH_GOOGLE_SECRET!,
                }),
            ]
            : []),
        Credentials({
            name: 'Email and password',
            credentials: {
                email: { label: 'Email', type: 'email' },
                password: { label: 'Password', type: 'password' },
            },
            async authorize(raw) {
                const parsed = credentialsSchema.safeParse(raw);
                if (!parsed.success) return null;

                const { email, password } = parsed.data;
                await connectToDatabase();

                const user = await User.findOne({ email: email.toLowerCase(), status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter() })
                    .select('+passwordHash')
                    .exec();

                if (!user || !user.passwordHash) return null;
                if (user.status !== 'active' || user.isDeleted === true || isClosedAccountTombstone({ _id: user._id, email: user.email, selfClosedAt: user.selfClosedAt })) return null;
                const version = credentialVersion(user.credentialVersion);
                if (version === null) return null;

                if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
                    logger.warn('auth.locked_account_attempt', { userId: String(user._id) });
                    return null;
                }

                const ok = await verifyPassword(password, user.passwordHash);

                // Compare against the exact verified credential snapshot. A
                // concurrent reset, contact change or lock must not mint a fresh JWT.
                const guard = {
                    _id: user._id, email: user.email, passwordHash: user.passwordHash,
                    status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter(),
                    $and: [
                        version === 0 ? { $or: [{ credentialVersion: 0 }, { credentialVersion: { $exists: false } }] } : { credentialVersion: version },
                        { $or: [{ lockedUntil: null }, { lockedUntil: { $lte: new Date() } }] },
                    ],
                };
                if (!ok) {
                    const reached = { $gte: [{ $add: [{ $ifNull: ['$failedLoginAttempts', 0] }, 1] }, MAX_FAILED_ATTEMPTS] };
                    await User.updateOne(guard, [{
                        $set: {
                            failedLoginAttempts: { $cond: [reached, 0, { $add: [{ $ifNull: ['$failedLoginAttempts', 0] }, 1] }] },
                            lockedUntil: { $cond: [reached, new Date(Date.now() + LOCK_MINUTES * 60_000), '$lockedUntil'] },
                        },
                    }]);
                    return null;
                }
                const login = await User.updateOne(guard,
                    { $set: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } },
                );
                if (login.matchedCount !== 1) return null;

                return toSessionUser(user);
            },
        }),
    ],
    events: {
        async signIn({ user, account }) {
            logger.info('auth.sign_in', { userId: user.id, provider: account?.provider });
        },
    },
    callbacks: {
        ...authConfig.callbacks,
        /** Database-backed revocation for the full server Auth.js session.
         * The edge proxy remains a coarse guard; live actor checks repeat the
         * version comparison before every privileged operation. */
        async jwt(args) {
            const token = authConfig.callbacks.jwt(args);
            if (!token) return null;
            const id = token.uid ?? token.sub;
            if (typeof id !== 'string') return null;
            try {
                const current = await readLiveAccessUser(id);
                const valid = current && String(current._id) === id && current.status === 'active'
                    && current.isDeleted !== true && !isClosedAccountTombstone({ _id: current._id, email: current.email, selfClosedAt: current.selfClosedAt }) && matchesCredentialVersion(current.credentialVersion, token.credentialVersion);
                if (valid) return token;
                // A newly attempted sign-in should fail explicitly instead of
                // reporting success after Auth.js silently cleans its cookie.
                if (args.user) throw new Error('Account changed during sign-in');
                return null;
            } catch {
                logger.warn('auth.credential_version_unavailable');
                if (args.user) throw new Error('Unable to establish an authenticated session');
                return null;
            }
        },
        /** Creates/links the Mongoose user document for verified Google sign-ins. */
        async signIn({ user, account, profile }) {
            if (!account || account.provider === 'credentials') return true;
            if (!verifiedGoogleMailbox(account.provider, profile, user.email)) return false;

            await connectToDatabase();
            const existing = await User.findOne({ email: user.email.toLowerCase(), isDeleted: { $ne: true } }).select('+passwordHash').exec();

            if (!existing) {
                const created = await User.create({
                    name: user.name ?? user.email.split('@')[0],
                    email: user.email.toLowerCase(),
                    image: user.image ?? undefined,
                    emailVerified: new Date(),
                    roles: ['student'],
                    consent: { dataProcessing: true, marketingOptIn: false, termsAcceptedAt: new Date() },
                });

                // Same DataCloneError trap as the credentials path: never assign a
                // Mongoose array onto the object that becomes the JWT payload.
                const session = await toSessionUser(created);
                user.id = session.id;
                user.credentialVersion = session.credentialVersion;
                user.roles = session.roles;
                user.permissions = session.permissions;
                return true;
            }

            if (existing.status !== 'active' || existing.isDeleted === true || isClosedAccountTombstone({ _id: existing._id, email: existing.email, selfClosedAt: existing.selfClosedAt }) || !canLinkVerifiedGoogleMailbox(existing)) return false;
            const existingVersion = credentialVersion(existing.credentialVersion);
            if (existingVersion === null) return false;
            const login = await User.updateOne({
                _id: existing._id, email: existing.email, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter(),
                ...(existingVersion === 0 ? { $or: [{ credentialVersion: 0 }, { credentialVersion: { $exists: false } }] } : { credentialVersion: existingVersion }),
            }, { $set: { lastLoginAt: new Date(), ...(existing.emailVerified ? {} : { emailVerified: new Date() }) } });
            if (login.matchedCount !== 1) return false;

            const session = await toSessionUser(existing);
            user.id = session.id;
            user.credentialVersion = session.credentialVersion;
            user.roles = session.roles;
            user.permissions = session.permissions;
            return true;
        },
    },
});

export const authProviders = {
    google: googleEnabled,
    credentials: true,
};
