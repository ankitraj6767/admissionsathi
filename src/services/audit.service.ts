import 'server-only';
import {
    auditEntityNames,
    createAuditLog,
    listAuditLogsForEntity,
    paginateAuditLogs,
} from '@/db/repositories/system.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { clientFingerprint } from '@/lib/rate-limit';
import { escapeRegex } from '@/lib/utils';
import { logger, newRequestId } from '@/lib/logger';
import { sanitizeAuditPayload } from '@/lib/audit-redaction';
import type { AuditLogDoc } from '@/db/models/system.model';
import type { SessionActor } from '@/lib/auth/rbac';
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

function safeAuditLog(log: AuditLogDoc): AuditLogDoc {
    return {
        ...log,
        previousValues: sanitizeAuditPayload(log.previousValues),
        newValues: sanitizeAuditPayload(log.newValues),
    };
}

/* --------------------------------- reading -------------------------------- */

export interface AuditLogQuery {
    q?: string;
    entity?: string;
    outcome?: string;
    page?: string;
}

export interface AuditLogScreenData {
    result: Paginated<AuditLogDoc>;
    entities: string[];
}

/** Filtered, paginated audit trail plus the entity list for the filter dropdown. */
export async function getAuditLogScreenData(
    query: AuditLogQuery,
): Promise<AuditLogScreenData> {
    const filter: Record<string, unknown> = {};

    if (query.q) {
        const rx = new RegExp(escapeRegex(query.q), 'i');
        filter.$or = [{ action: rx }, { entityLabel: rx }, { actorName: rx }];
    }
    if (query.entity) filter.entity = query.entity;
    if (query.outcome) filter.outcome = query.outcome;

    const [result, entities] = await Promise.all([
        paginateAuditLogs({ filter, page: Number(query.page) || 1, pageSize: 30 }),
        auditEntityNames(),
    ]);

    return { result: toPlain({ ...result, items: result.items.map(safeAuditLog) }), entities };
}

/** Change history for a single record, shown on admin edit screens. */
export async function getEntityAuditTrail(
    entity: string,
    entityId: string,
    limit = 20,
): Promise<AuditLogDoc[]> {
    return toPlain((await listAuditLogsForEntity(entity, entityId, limit)).map(safeAuditLog));
}
