import 'server-only';
import { ADMIN_RESOURCES, type AdminField, type AdminResource } from '@/config/admin-resources';
import type { Permission } from '@/config/permissions';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { isAllowedReferenceLabel } from '@/lib/auth/admin-mutation';
import { ConflictError } from '@/lib/action-helpers';

type Actor = Pick<SessionActor, 'roles' | 'permissions'>;
type Values = Record<string, unknown>;

/** Preserve the existing direct-search policy for every initial picker. */
const REFERENCE_ONLY_PERMISSIONS: Record<string, Permission | undefined> = {
    State: 'college.read', City: 'college.read', CourseCategory: 'course.read', Specialization: 'course.read',
    CollegeCourse: 'college.read', Role: 'users.read', MediaAsset: 'media.read',
};
export function referenceReadPermission(model: string, label: string): Permission | undefined {
    if (typeof model !== 'string' || typeof label !== 'string' || !isAllowedReferenceLabel(ADMIN_RESOURCES, model, label)) return undefined;
    const owner = Object.values(ADMIN_RESOURCES).find(resource => resource.model === model);
    return owner?.permissions.read ?? (Object.hasOwn(REFERENCE_ONLY_PERMISSIONS, model) ? REFERENCE_ONLY_PERMISSIONS[model] : undefined);
}
export function mayReadReference(actor: Actor, field: AdminField): boolean {
    if (field.type !== 'reference') return true;
    const permission = referenceReadPermission(field.refModel ?? '', field.refLabelField ?? 'name');
    return Boolean(permission && isStaff(actor) && can(actor, permission));
}
const isLeadAssignment = (resource: AdminResource, field: AdminField) => resource.model === 'Lead' && field.name === 'assignedTo';
export function lockedReferenceFields(actor: Actor, resource: AdminResource): string[] {
    return resource.fields.filter(field => field.type === 'reference' && (!mayReadReference(actor, field)
        || (isLeadAssignment(resource, field) && !can(actor, 'lead.assign')))).map(field => field.name);
}

/** Do not materialize an omitted reference as a clear through schema transforms. */
export function preserveOmittedReferenceFields(resource: AdminResource, input: Values, parsed: Values): Values {
    const result = { ...parsed };
    for (const field of resource.fields.filter(field => field.type === 'reference')) {
        if (!Object.hasOwn(input, field.name)) delete result[field.name];
        else if (input[field.name] === undefined || input[field.name] === '') result[field.name] = undefined;
    }
    return result;
}
const referenceId = (value: unknown): string | undefined => {
    if (typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value)) return value.toLowerCase();
    if (value && typeof value === 'object' && 'toHexString' in value && typeof value.toHexString === 'function') {
        const result = value.toHexString();
        if (typeof result === 'string' && /^[a-f0-9]{24}$/i.test(result)) return result.toLowerCase();
    }
    return undefined;
};
const empty = (value: unknown) => value === undefined || value === null || value === '';

/** Server-only mutation check; denied targets cannot be changed or looked up.
 * A stale/legacy form submitting the same previously recorded ID is a no-op,
 * never a permission to fetch that target label. Omission also preserves. */
export function authorizeReferenceChanges(actor: Actor, resource: AdminResource, previous: Values | null, patch: Values): void {
    // Generic Lead CRUD is reachable by Server Action even though the lead
    // screens normally use the bespoke workflow. Keep its existing resource
    // permission and stronger assignment permission authoritative here too.
    if (resource.model === 'Lead' && (!isStaff(actor) || !can(actor, previous ? 'lead.update' : 'lead.create'))) {
        throw new AuthorizationError();
    }
    for (const field of resource.fields.filter(field => field.type === 'reference' && !field.readOnly)) {
        const provided = Object.hasOwn(patch, field.name);
        const allowed = mayReadReference(actor, field);
        if (!provided) {
            if (!previous && field.required) {
                if (!allowed) throw new AuthorizationError('A required relationship is restricted by resource access.');
                throw new ConflictError(field.label + ' is required.');
            }
            continue;
        }
        const value = patch[field.name];
        if (isLeadAssignment(resource, field)) {
            const old = previous?.[field.name];
            const unchanged = (empty(old) && empty(value)) || (referenceId(value) !== undefined && referenceId(value) === referenceId(old));
            // A repeated form ID or empty unassigned state is not a
            // reassignment. Do not look up its label or mutate it.
            if (unchanged) {
                delete patch[field.name];
                continue;
            }
            if (!can(actor, 'lead.assign')) throw new AuthorizationError('Changing lead assignment requires lead.assign.');
        }
        if (!allowed) {
            const old = previous?.[field.name];
            if (previous && ((empty(old) && empty(value)) || (referenceId(value) !== undefined && referenceId(value) === referenceId(old)))) {
                delete patch[field.name];
                continue;
            }
            throw new AuthorizationError('Changing this relationship requires permission to read its target resource.');
        }
        if (empty(value)) {
            if (field.required) throw new ConflictError(field.label + ' is required.');
            patch[field.name] = undefined;
        } else if (typeof value !== 'string' || !referenceId(value)) {
            throw new ConflictError(field.label + ' must be a valid reference.');
        }
    }
}
