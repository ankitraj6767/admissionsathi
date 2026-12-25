import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { BOOKING_STATUSES, CONTENT_STATUS, ENTITY_STATUS, LEAD_PRIORITIES, LEAD_SOURCES, LEAD_STATUSES, MODERATION_STATUSES } from '@/config/constants';
import { PERMISSIONS, ROLES, type Permission } from '@/config/permissions';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';

type Data = Record<string, unknown>;
const GENERIC_ACTIONS = ['create', 'update', 'soft_delete', 'delete', 'restore', 'bulk_status'] as const;
const SPECIAL_FAMILIES: Record<string, { permission: Permission; actions: string[] }> = {
    Role: { permission: 'roles.manage', actions: ['role.update_permissions'] },
    PredictorDataset: { permission: 'cutoff.import', actions: ['cutoff.import', 'cutoff.publish', 'cutoff.rollback', 'cutoff.archive', 'cutoff.delete_dataset'] },
    CollegeCourse: { permission: 'college.read', actions: ['CollegeCourse.evidence.update'] },
    MediaAsset: { permission: 'media.read', actions: ['media.archive', 'media.update'] },
    SiteSetting: { permission: 'settings.manage', actions: ['settings.update'] },
    NavigationItem: { permission: 'navigation.manage', actions: ['navigation.create', 'navigation.update', 'navigation.delete', 'navigation.upsert', 'navigation.reorder'] },
    HomepageSection: { permission: 'homepage.manage', actions: ['homepage.update', 'homepage.save_draft', 'homepage.publish', 'homepage.reorder', 'homepage.toggle', 'homepage.publish_draft', 'homepage.reset'] },
};
const EXTRA_ACTIONS: Record<string, string[]> = {
    User: ['user.signup', 'account.password_reset', 'account.delete', 'account.export', 'account.email_verified'],
    Lead: ['lead.create', 'lead.update', 'lead.bulk_update', 'lead.create_manual', 'lead.export'],
    CounsellingBooking: ['booking.create', 'booking.reschedule', 'booking.cancel', 'booking.feedback'],
    Review: ['review.submit', 'review.moderate'],
    ContactSubmission: ['contact.create'],
};
const families = new Map<string, { permission: Permission; actions: string[]; resourceKey?: string }>(
    Object.values(ADMIN_RESOURCES).map(resource => [resource.model, {
        permission: resource.permissions.read,
        actions: [...GENERIC_ACTIONS.map(action => resource.model + '.' + action), ...(EXTRA_ACTIONS[resource.model] ?? [])],
        resourceKey: resource.key,
    }]),
);
for (const [name, spec] of Object.entries(SPECIAL_FAMILIES)) {
    const existing = families.get(name);
    families.set(name, { ...spec, actions: [...new Set([...(existing?.actions ?? []), ...spec.actions])], resourceKey: existing?.resourceKey });
}
const familyNames = [...families.keys()].sort();
export function auditFamilyNames() { return [...familyNames]; }
export function requireAuditActor(actor: SessionActor) {
    if (!isStaff(actor) || !can(actor,'audit.view')) throw new AuthorizationError('Audit access requires audit.view.');
}
export function canReadAuditFamily(actor: SessionActor, entity: string): boolean {
    const family=families.get(entity);
    return Boolean(family && can(actor,family.permission));
}
const outcomes = ['success','failure','denied'] as const;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const REQUEST_ID = /^req_[a-z0-9]{6,80}$/i;
export function auditObjectId(value: unknown): string | undefined {
    if (typeof value === 'string' && OBJECT_ID.test(value)) return value;
    if (value && typeof value === 'object' && '_bsontype' in value && value._bsontype === 'ObjectId') {
        const id = String(value);
        if (OBJECT_ID.test(id)) return id;
    }
    return undefined;
}
export type AuditQuery = { q?: string; entity?: string; outcome?: string; page?: string };
/** Search only the finite action/entity catalogue. Never send private names,
 * messages, lookup text or a raw user regex to the audit datastore. */
export function auditReadFilter(query: AuditQuery): Data {
    const q = typeof query.q === 'string' ? query.q.trim().slice(0,120).toLowerCase() : '';
    const entities = query.entity ? familyNames.filter(entity => entity === query.entity) : familyNames;
    const filter: Data = { entity: { $in: entities } };
    if (query.outcome) filter.outcome = (outcomes as readonly string[]).includes(query.outcome) ? query.outcome : { $in: [] };
    if (q) {
        const clauses: Data[] = [];
        for (const entity of entities) {
            if (entity.toLowerCase().includes(q)) clauses.push({ entity });
            else {
                const matching = families.get(entity)!.actions.filter(action => action.toLowerCase().includes(q));
                if (matching.length) clauses.push({ entity, action: { $in: matching } });
            }
        }
        if (!clauses.length) return { ...filter, entity: { $in: [] } };
        filter.$or = clauses;
    }
    return filter;
}

const STATUS_VALUES = [...new Set([...BOOKING_STATUSES, ...CONTENT_STATUS, ...ENTITY_STATUS, ...LEAD_STATUSES, 'suspended','pending','active'])];
const ENUM_FIELDS: Record<string, readonly string[]> = {
    status: STATUS_VALUES, moderationStatus: MODERATION_STATUSES, priority: LEAD_PRIORITIES,
    source: [...LEAD_SOURCES,'website','admin_manual'],
    type: ['career','college','course','loan','general'],
};
const BOOLEAN_FIELDS = ['isFeatured','isVerified','isActive','isEnabled','enabled','handled','isDuplicate','admissionOpen','isTentative'] as const;
const COUNT_FIELDS = ['count','rows','skipped','inserted','updated','ids','year','version','contactAttempts','durationMinutes','displayOrder','rank'] as const;
const GRANT_FIELDS = ['permissions','extraPermissions','deniedPermissions'] as const;
const allowed = (path: string, values: readonly string[]) => ({ $cond: [{ $in: [{ $ifNull:[path,''] },values] },path,null] });
const safeBool = (path:string) => ({$cond:[{$eq:[{$type:path},'bool']},path,null]});
const safeNumber = (path:string) => ({$cond:[{$and:[{$isNumber:path},{$gte:[path,0]},{$lte:[path,1_000_000]}]},path,null]});
const allowedArray = (path:string, values:readonly string[]) => ({
    $cond:[{$isArray:path},{$filter:{input:{$slice:[path,200]},as:'value',cond:{$in:['$$value',values]}}},null],
});
const safeId = (path:string) => {
    const converted = { $convert:{input:path,to:'string',onError:'',onNull:''} };
    return {$cond:[{$regexMatch:{input:converted,regex:'^[a-fA-F0-9]{24}$'}},converted,null]};
};
function payloadProjection(path:string) {
    const result:Data={};
    for (const [field,values] of Object.entries(ENUM_FIELDS)) result[field]=allowed(path+'.'+field,values);
    for(const field of BOOLEAN_FIELDS) result[field]=safeBool(path+'.'+field);
    for(const field of COUNT_FIELDS) result[field]=safeNumber(path+'.'+field);
    result.roles={$cond:[{$eq:['$entity','User']},allowedArray(path+'.roles',ROLES),null]};
    for(const field of GRANT_FIELDS) result[field] = {$cond:[{$in:['$entity',['User','Role']]},allowedArray(path+'.'+field,PERMISSIONS),null]};
    return result;
}
/** Mongo releases only bounded typed metadata and selected finite structured
 * fields. A denied entity's private details are never loaded into the app. */
export function auditReadProjection(actor: SessionActor): Data {
    requireAuditActor(actor);
    const permitted=familyNames.filter(entity=>canReadAuditFamily(actor,entity));
    const visible={ $in:['$entity',permitted] };
    const onlyVisible=(value:unknown)=>({$cond:[visible,value,null]});
    return {
        _id:safeId('$_id'), entity:allowed('$entity',familyNames),
        action:{$switch:{branches:[...families.entries()].map(([entity,family])=>({case:{$eq:['$entity',entity]},then:allowed('$action',family.actions)})),default:null}},
        outcome:allowed('$outcome',outcomes),
        createdAt:{$cond:[{$eq:[{$type:'$createdAt'},'date']},'$createdAt',null]},
        entityId:onlyVisible(safeId('$entityId')),
        actorId:can(actor,'users.read') ? onlyVisible(safeId('$actor')) : {$literal:null},
        actorRoles:onlyVisible(allowedArray('$actorRoles',ROLES)),
        requestId:onlyVisible({$cond:[{$regexMatch:{input:{$cond:[{$eq:[{$type:'$requestId'},'string']},'$requestId','']},regex:'^req_[a-zA-Z0-9]{6,80}$'}},'$requestId',null]}),
        previousValues:onlyVisible(payloadProjection('$previousValues')),
        newValues:onlyVisible(payloadProjection('$newValues')),
    };
}
function finiteValues(value:unknown, allowedValues:readonly string[]) {
    return Array.isArray(value) ? [...new Set(value.slice(0,200).filter((v):v is string=>typeof v==='string'&&allowedValues.includes(v)))] : [];
}
function safePayload(entity:string, value:unknown): Data | undefined {
    if(!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const source=value as Data, result:Data={};
    for(const [key,values] of Object.entries(ENUM_FIELDS)) if(typeof source[key]==='string' && values.includes(source[key])) result[key]=source[key];
    for(const key of BOOLEAN_FIELDS) if(typeof source[key]==='boolean') result[key]=source[key];
    for(const key of COUNT_FIELDS) if(typeof source[key]==='number'&&Number.isSafeInteger(source[key])&&source[key]>=0&&source[key]<=1_000_000) result[key]=source[key];
    if(entity==='User' && Array.isArray(source.roles)) result.roles=finiteValues(source.roles,ROLES);
    if(entity==='User'||entity==='Role') for(const key of GRANT_FIELDS) if(Array.isArray(source[key])) result[key]=finiteValues(source[key],PERMISSIONS);
    return Object.keys(result).length ? result : undefined;
}
export interface AuditViewRow {
    _id:string; entity:string; action:string; outcome:'success'|'failure'|'denied'|'unknown'; createdAt:string|null;
    detailsRestricted:boolean; entityId?:string; entityHref?:string; actorId?:string; actorRoles:string[];
    requestId?:string; previousValues?:Data; newValues?:Data;
}
/** Re-apply positive policy at the application boundary even on malformed
 * legacy documents. No raw field, free-text label, or nested payload passes. */
export function auditViewRow(actor:SessionActor,row:Data): AuditViewRow | null {
    const id=auditObjectId(row._id), entity=typeof row.entity==='string'?row.entity:'';
    const family=families.get(entity);
    if(!id||!family) return null;
    const authorized=canReadAuditFamily(actor,entity);
    const time=row.createdAt instanceof Date ? row.createdAt : typeof row.createdAt==='string'?new Date(row.createdAt):null;
    const result:AuditViewRow={
        _id:id, entity, action:typeof row.action==='string'&&family.actions.includes(row.action)?row.action:'Other recorded event',
        outcome:typeof row.outcome==='string'&&(outcomes as readonly string[]).includes(row.outcome)?row.outcome as AuditViewRow['outcome']:'unknown',
        createdAt:time&&Number.isFinite(time.getTime())?time.toISOString():null,
        detailsRestricted:!authorized, actorRoles:[],
    };
    if(!authorized) return result;
    const entityId=auditObjectId(row.entityId);
    if(entityId){result.entityId=entityId;if(family.resourceKey) result.entityHref='/admin/'+family.resourceKey+'/'+entityId;}
    if(can(actor,'users.read')) result.actorId=auditObjectId(row.actorId);
    result.actorRoles=finiteValues(row.actorRoles,ROLES);
    if(typeof row.requestId==='string'&&REQUEST_ID.test(row.requestId))result.requestId=row.requestId;
    result.previousValues=safePayload(entity,row.previousValues);
    result.newValues=safePayload(entity,row.newValues);
    return result;
}
