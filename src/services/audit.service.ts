import 'server-only';
import {
    createAuditLog,
    listAuditLogsForEntity,
    paginateAuditLogs,
} from '@/db/repositories/system.repository';
import { clientFingerprint } from '@/lib/rate-limit';
import { logger, newRequestId } from '@/lib/logger';
import { sanitizeAuditPayload } from '@/lib/audit-redaction';
import { AuthorizationError, type SessionActor } from '@/lib/auth/rbac';
import { auditFamilyNames, auditObjectId, auditReadFilter, auditReadProjection, auditViewRow, canReadAuditFamily, requireAuditActor, type AuditViewRow } from '@/lib/admin/audit-view';
import type { Paginated } from '@/types/common';

export interface AuditInput {
    actor?: SessionActor | null;
    action: string;
    entity: string;
    entityId?: string;
    entityLabel?: string;
    previousValues?: Record<string, unknown> | null;
    newValues?: Record<string, unknown> | null;
    outcome?: 'success' | 'failure' | 'denied';
    message?: string;
    requestId?: string;
}

/** Shared persistence: a sensitive data release may require this write to succeed. */
async function persistAudit(input: AuditInput, requestId: string): Promise<void> {
    const { ipHash, userAgent } = await clientFingerprint();
    await createAuditLog({
        actor: input.actor?.id,
        actorName: input.actor?.name,
        actorRoles: input.actor?.roles ?? [],
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        entityLabel: input.entityLabel,
        previousValues: sanitizeAuditPayload(input.previousValues),
        newValues: sanitizeAuditPayload(input.newValues),
        ipHash,
        userAgent: userAgent.slice(0, 400),
        requestId,
        outcome: input.outcome ?? 'success',
        message: input.message,
    });
}

function reportAuditFailure(input: AuditInput, requestId: string): void {
    // Raw database errors may include a failed payload containing private fields.
    logger.error('audit.write_failed', { action: input.action, entity: input.entity, requestId });
}

/** Best-effort audit for mutations that may already have completed. */
export async function recordAudit(input: AuditInput): Promise<void> {
    const requestId = input.requestId ?? newRequestId();
    try { await persistAudit(input, requestId); }
    catch { reportAuditFailure(input, requestId); }
}

/** Private exports must not return records unless their release can be audited. */
export async function recordRequiredAudit(input: AuditInput): Promise<void> {
    const requestId = input.requestId ?? newRequestId();
    try { await persistAudit(input, requestId); }
    catch {
        reportAuditFailure(input, requestId);
        throw new Error('Required audit write failed; private export was blocked.');
    }
}

/* --------------------------------- reading -------------------------------- */

export interface AuditLogQuery { q?: string; entity?: string; outcome?: string; page?: string; }
export interface AuditLogScreenData { result: Paginated<AuditViewRow>; entities: string[]; }

/** Known event metadata remains auditable across families; actual record
 * data needs that entity's existing read permission instead of audit.view alone. */
export async function getAuditLogScreenData(query: AuditLogQuery, actor: SessionActor): Promise<AuditLogScreenData> {
    requireAuditActor(actor);
    const result=await paginateAuditLogs({filter:auditReadFilter(query),page:Number(query.page)||1,pageSize:30,projection:auditReadProjection(actor)});
    return {result:{...result,items:result.items.flatMap(row=>{const visible=auditViewRow(actor,row);return visible?[visible]:[];})},entities:auditFamilyNames()};
}

/** Direct record history requires the same entity-read permission and audit.view.
 * Never allow a private-ID route to become a cross-family audit lookup. */
export async function getEntityAuditTrail(entity: string, entityId: string, actor: SessionActor, limit = 20): Promise<AuditViewRow[]> {
    requireAuditActor(actor);
    if (!canReadAuditFamily(actor,entity) || !auditObjectId(entityId)) throw new AuthorizationError();
    const rows=await listAuditLogsForEntity(entity,entityId,Math.max(1,Math.min(30,Math.floor(limit)||20)),auditReadProjection(actor));
    return rows.flatMap(row=>{const visible=auditViewRow(actor,row);return visible&&visible.entity===entity&&visible.entityId===entityId?[visible]:[];});
}
