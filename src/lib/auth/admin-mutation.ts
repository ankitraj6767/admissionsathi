import 'server-only';
import type { AdminResource } from '@/config/admin-resources';
import { PERMISSIONS, ROLES, type Permission } from '@/config/permissions';
import { ConflictError } from '@/lib/action-helpers';
import { changesLoginEmail } from './owner-safety';
import { isClosedAccountTombstone } from './closed-account';
import { AuthorizationError, can, isStaff, resolvePermissions, type SessionActor } from './rbac';

type Values = Record<string, unknown>;
type Mutation = 'create' | 'update' | 'delete' | 'restore';
const ACCESS_FIELDS = ['roles', 'extraPermissions', 'deniedPermissions'] as const;
const roles = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
const sameSet = (a: unknown, b: unknown) =>
    JSON.stringify([...new Set(roles(a))].sort()) === JSON.stringify([...new Set(roles(b))].sort());

/** The generated form sends every field, but crafted/older clients may omit access fields.
 * A missing field must preserve existing privileges, never reset them via Zod's array defaults. */
export function prepareAdminMutationValues(
    resource: AdminResource, provided: Values, parsed: Values, mode: 'create' | 'update',
): Values {
    if (resource.model !== 'User') return parsed;
    const normalized = { ...parsed };
    for (const field of ACCESS_FIELDS) {
        if (mode === 'update' && !Object.hasOwn(provided, field)) {
            delete normalized[field];
            continue;
        }
        const value = roles(normalized[field]);
        const allowed = field === 'roles' ? ROLES : PERMISSIONS;
        if (value.some((item) => !(allowed as readonly string[]).includes(item))) {
            throw new ConflictError('Unknown role or permission was supplied.');
        }
        normalized[field] = [...new Set(value)];
    }
    if (mode === 'create' && roles(normalized.roles).length === 0) normalized.roles = ['student'];
    if (mode === 'update' && Object.hasOwn(normalized, 'roles') && roles(normalized.roles).length === 0) {
        throw new ConflictError('An account must have at least one role.');
    }
    return normalized;
}

export function ensureAdminStaff(actor: SessionActor): void {
    if (!isStaff(actor)) throw new AuthorizationError('Admin actions are restricted to staff accounts.');
}

function publishingPermission(resource: AdminResource): Permission | undefined {
    return resource.model === 'College' ? 'college.publish'
        : resource.model === 'Article' ? 'article.publish' : undefined;
}

function isPublic(value?: unknown) {
    return value === 'published' || value === 'scheduled';
}

export function validateBulkAdminStatus(resource: AdminResource, status: string): void {
    const allowed = resource.fields.find((field) => field.name === 'status' && field.type === 'select')?.options;
    if (!allowed?.includes(status)) throw new ConflictError('That status is not valid for this resource.');
}

/**
 * Server-side publication and account-grant boundaries. Check against the same
 * persisted record used for the guarded update, not the caller's claimed status.
 *
 * The generic editor edits a live record in place, so editing, unpublishing or
 * deleting an already-published record requires publication permission too.
 */
export function authorizeAdminMutation(
    actor: SessionActor, resource: AdminResource, previous: Values | null, values: Values, operation: Mutation,
    resolveEffective = resolvePermissions,
): void {
    ensureAdminStaff(actor);
    if(resource.model==='Resource'&&!can(actor,'resource.manage'))throw new AuthorizationError('Managing resources requires resource.manage.');
    if (Object.hasOwn(values, 'status') && typeof values.status === 'string') {
        validateBulkAdminStatus(resource, values.status);
    }
    const publish = publishingPermission(resource);
    if (publish && (
        isPublic(previous?.status) || isPublic(values.status)
        || (resource.model === 'College' && (previous?.isVerified === true || values.isVerified === true))
    ) && !can(actor, publish)) {
        throw new AuthorizationError('Publishing, changing published/scheduled content, or editing verified content requires ' + publish + '.');
    }

    if (resource.model !== 'User') return;
    if (!can(actor, 'users.manage')) throw new AuthorizationError('Managing accounts requires users.manage.');
    if (previous && isClosedAccountTombstone(previous)) {
        throw new AuthorizationError('A self-closed account cannot be restored, reassigned or edited. Keep its historical owner ID anonymised.');
    }

    if (Object.hasOwn(values, 'email') && (typeof values.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))) {
        throw new ConflictError('Enter a valid account email address.');
    }
    const oldRoles = roles(previous?.roles);
    const oldExtras = roles(previous?.extraPermissions);
    const oldDenied = roles(previous?.deniedPermissions);
    const nextRoles = Object.hasOwn(values, 'roles') ? roles(values.roles) : previous ? oldRoles : ['student'];
    const nextExtras = Object.hasOwn(values, 'extraPermissions') ? roles(values.extraPermissions) : oldExtras;
    const nextDenied = Object.hasOwn(values, 'deniedPermissions') ? roles(values.deniedPermissions) : oldDenied;
    const managesRoles = can(actor, 'roles.manage');
    const superAdmin = actor.roles.includes('super_admin');
    const oldEffective = resolveEffective(oldRoles, oldExtras, oldDenied);
    const nextEffective = resolveEffective(nextRoles, nextExtras, nextDenied);
    const accessChanged = !sameSet(oldRoles, nextRoles) || !sameSet(oldExtras, nextExtras) || !sameSet(oldDenied, nextDenied);
    const ordinaryCreation = operation === 'create' && sameSet(nextRoles, ['student']) && !nextExtras.length && !nextDenied.length;

    if ((oldRoles.includes('super_admin') || nextRoles.includes('super_admin')) && !superAdmin) {
        throw new AuthorizationError('Only a Super Admin may manage a Super Admin account.');
    }
    if (oldEffective.includes('roles.manage') && !managesRoles) {
        throw new AuthorizationError('This account has privileged role-management access.');
    }
    if (accessChanged && !ordinaryCreation && !managesRoles) {
        throw new AuthorizationError('Changing user roles, grants or denials requires roles.manage.');
    }
    // Do not let an actor grant privileges they themselves lack, including
    // explicit denials on an otherwise powerful Super Admin.
    if (accessChanged && nextEffective.some((permission) => !oldEffective.includes(permission) && !can(actor, permission))) {
        throw new AuthorizationError('Cannot grant a permission you do not hold.');
    }
    const privilegedAccount = [...oldRoles, ...nextRoles].some((role) => role !== 'student')
        || oldEffective.length > 0 || nextEffective.length > 0;
    const statusChanged = previous !== null && Object.hasOwn(values, 'status') && values.status !== previous.status;
    const activityChanged = previous !== null && (
        statusChanged || operation === 'delete' || (operation === 'restore' && previous.isDeleted === true)
    );
    const identityChanged = previous !== null && (
        changesLoginEmail(previous, values) || (Object.hasOwn(values, 'phone')
            && String(values.phone ?? '').trim() !== String(previous.phone ?? '').trim())
    );
    // Deactivating, restoring or reassigning a staff account changes access
    // as substantially as editing its role list. Unchanged form fields are
    // not access operations.
    const privilegedChange = privilegedAccount && (activityChanged || identityChanged);
    if (privilegedChange && !managesRoles) {
        throw new AuthorizationError('Changing staff account access state or login identity requires roles.manage.');
    }
    // Match the delegated role-matrix boundary: a manager cannot manipulate
    // an account whose previous OR resulting effective access exceeds their
    // own. This includes downgrades and restoration, not only added grants.
    if (!superAdmin && (privilegedChange || (accessChanged && !ordinaryCreation))
        && [...oldEffective, ...nextEffective].some(permission => !can(actor, permission))) {
        throw new AuthorizationError('Cannot change account access beyond your own permission scope.');
    }

    if (previous && String(previous._id) === actor.id && (
        operation === 'delete' || accessChanged || changesLoginEmail(previous, values) || (typeof values.status === 'string' && values.status !== 'active')
    )) {
        throw new AuthorizationError('Ask another authorised administrator to change your own login email, account access or deactivate your account.');
    }
}

/** Only declared picker label paths may be queried by a browser caller. */
export function isAllowedReferenceLabel(resources: Record<string, AdminResource>, model: string, label: string): boolean {
    return Object.values(resources).some((resource) => resource.fields.some((field) =>
        field.type === 'reference' && field.refModel === model && (field.refLabelField ?? 'name') === label,
    ));
}
