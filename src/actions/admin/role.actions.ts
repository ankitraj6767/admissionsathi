'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getRoleByKey, updateRolePermissions } from '@/services/role.service';
import { PERMISSIONS, ROLES } from '@/config/permissions';
import { requirePermission } from '@/lib/auth/session';
import { can, AuthorizationError } from '@/lib/auth/rbac';
import { recordAudit } from '@/services/audit.service';
import { NotFoundError, StaleDataError, fail, runAction, succeed } from '@/lib/action-helpers';
import type { ActionResult } from '@/types/common';

const schema = z.object({
    roleKey: z.enum(ROLES),
    permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length).transform((permissions) => [...new Set(permissions)]),
    expectedRevision: z.string().regex(/^[0-9a-f]{64}$/).optional(),
});

/**
 * Updates the permission set for a role.
 * Super admin always keeps every permission so the platform can never be locked out.
 */
export async function updateRolePermissionsAction(
    input: unknown,
): Promise<ActionResult<{ roleKey: string; count: number; revision: string }>> {
    return runAction({ action: 'admin.roles.update' }, async () => {
        const actor = await requirePermission('roles.manage');
        const data = schema.parse(input);

        if (data.roleKey === 'super_admin') {
            return fail('The Super Admin role always holds every permission and cannot be reduced.', 'CONFLICT');
        }

        const role = await getRoleByKey(data.roleKey);
        if (!role) throw new NotFoundError('Role not found.');

        const previous = role.permissions;
        if (data.roleKey === 'student' && data.permissions.length) {
            return fail('Student accounts cannot hold administrative permissions.', 'CONFLICT');
        }
        if (!actor.roles.includes('super_admin')) {
            if (actor.roles.includes(data.roleKey) || [...previous, ...data.permissions].some((permission) => !actor.permissions.includes(permission))) {
                throw new AuthorizationError('You cannot edit your own role or permissions beyond your access.');
            }
            if (!can(actor, 'roles.manage')) throw new AuthorizationError();
        }

        if (!data.expectedRevision || data.expectedRevision !== role.revision) {
            throw new StaleDataError('Role permissions changed or this editor is out of date. Reload and review the current grants.');
        }

        // Exact persisted permission array + revision must still match at write time.
        const result = await updateRolePermissions(data.roleKey, data.permissions, role, actor.id);
        if (!result.ok) throw new StaleDataError('Role permissions changed during this save. Reload and review before retrying.');

        await recordAudit({
            actor,
            action: 'role.update_permissions',
            entity: 'Role',
            entityId: role.id,
            entityLabel: role.name,
            previousValues: { permissions: previous },
            newValues: { permissions: data.permissions },
        });

        revalidatePath('/admin/roles');

        return succeed(
            { roleKey: data.roleKey, count: data.permissions.length, revision: result.revision },
            `${role.name} now has ${data.permissions.length} permission(s). Changes take effect on the next protected server request.`,
        );
    });
}
