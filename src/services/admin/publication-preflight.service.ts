import 'server-only';
import type { AdminResource } from '@/config/admin-resources';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { siteConfig } from '@/config/site';
import { buildResourceSchema } from '@/services/admin/crud.service';
import { editorialPublicationDateField, editorialPublicationFinding } from '@/lib/admin/editorial-publication-date';
import { prepareExamBaseScheduleMutation } from '@/lib/admin/exam-base-schedule-mutation';
import { authorizeAdminMutation } from '@/lib/auth/admin-mutation';
import { can, type SessionActor } from '@/lib/auth/rbac';
import { safeWebUrl, safeInternalPath } from '@/lib/url';
import { publicNewsInternalPath } from '@/lib/news-destination';
import { sanitizeRichText } from '@/lib/html/sanitize';
import { RESERVED_PAGE_SLUGS } from '@/db/models/site.model';
import { supportsPublicationReview, type PublicationReport, type PublicationFinding } from '@/lib/admin/publication-preflight';

type Values = Record<string, unknown>;
const status = (value: unknown) => ['draft', 'in_review', 'scheduled', 'published', 'archived'].includes(String(value)) ? String(value) : 'unknown';
const present = (v: unknown) => v !== undefined && v !== null && (typeof v !== 'string' || Boolean(v.trim())) && (!Array.isArray(v) || v.length > 0);
function read(doc: Values, field: string): unknown {
    return field.split('.').reduce<unknown>((v, key) => v && typeof v === 'object' ? (v as Values)[key] : undefined, doc);
}

/** Only configured editable fields, bounded before schema transforms/HTML parsing. */
export function boundedPublicationPayload(resource: AdminResource, payload: unknown): Values | null {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
    const values: Values = {};
    for (const field of resource.fields.filter(f => !f.readOnly)) {
        if (Object.hasOwn(payload, field.name)) values[field.name] = (payload as Values)[field.name];
    }
    try { return JSON.stringify(values).length <= 1_000_000 ? values : null; } catch { return null; }
}

export function publicationPublicRoute(resource: AdminResource, stored: Values): string | undefined {
    const slug = stored.slug;
    if (!supportsPublicationReview(resource.key)) return resource.publicPath?.(stored);
    if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]{1,139}$/.test(slug)) return undefined;
    if (resource.key === 'pages' && (RESERVED_PAGE_SLUGS as readonly string[]).includes(slug)) return undefined;
    return safeInternalPath(resource.publicPath?.(stored)) ?? undefined;
}

/** No writes, external requests, model saves or duplicate-slug lookups. */
export function reviewPublication(resource: AdminResource, actor: SessionActor, stored: Values, preview?: Values): PublicationReport {
    const fields = resource.fields.filter(f => !f.readOnly);
    const flat = preview ? {
        ...Object.fromEntries(fields.filter(f => f.type === 'reference' && !Object.hasOwn(preview, f.name)).map(f => [f.name, read(stored, f.name)])),
        ...preview,
    } : Object.fromEntries(fields.map(f => [f.name, read(stored, f.name)]));
    const findings: PublicationFinding[] = [];
    const add = (category: PublicationFinding['category'], message: string, field?: string, label?: string) => {
        if (findings.some(f => f.category === category && f.field === field && f.message === message)) return;
        findings.push({ category, field, label: label ?? fields.find(f => f.name === field)?.label ?? 'Publication', message });
    };
    const report: PublicationReport = {
        mode: preview ? 'unsaved' : 'saved', storedStatus: status(stored.status),
        candidateStatus: status(flat.status), deployment: resource.key === 'news' ? 'news' : 'immutable',
        schemaChecked: false, findings,
    };
    if (stored.isDeleted === true) add('review', 'This record is archived/deleted. Review its restore state separately.');
    if (!can(actor, resource.permissions.update)) add('permission', 'You have read access but cannot edit this record.');
    else {
        try { authorizeAdminMutation(actor, resource, stored, { ...flat, status: 'published' }, 'update'); }
        catch { add('permission', 'Current publishing permissions do not allow publishing this record. Draft editing may have different permissions.'); }
    }
    if (!boundedPublicationPayload(resource, flat)) {
        add('review', 'Record exceeds the bounded preflight size. Review fields directly; automated checks were skipped.');
        return report;
    }
    if (preview) {
        const parsed = buildResourceSchema(resource).safeParse(flat);
        report.schemaChecked = true;
        if (!parsed.success) for (const issue of parsed.error.issues) {
            const field = fields.find(f => f.name === String(issue.path[0]))?.name;
            add('validation', 'Does not pass the existing save form schema. Review this field and its configured constraints.', field);
        }
    }
    for (const field of fields) {
        const value = flat[field.name];
        if (typeof value === 'string' && value.includes(DEMO_DATA_NOTICE)) add('review', 'The existing demo-data notice is present. Replace demonstration claims with verified evidence before presenting them as factual.', field.name);
        if (field.required && !present(value)) add('review', 'Configured required field is empty; fill it before publication.', field.name);
        if (field.type === 'url' && present(value) && !safeWebUrl(typeof value === 'string' ? value : undefined)) add('review', 'The current address cannot be safely linked.', field.name);
        if (field.type === 'richtext' && typeof value === 'string' && value.length <= 200_000) {
            const sanitized = sanitizeRichText(value, field.htmlPolicy ?? 'web') ?? '';
            if (value.trim() && !sanitized) add('review', 'No usable content remains after the existing rich-text sanitizer.', field.name);
            else if (sanitized && sanitized !== value.trim()) add('info', 'Existing save sanitizer may normalize or remove some markup; review formatted content.', field.name);
        }
    }
    if (typeof flat.slug !== 'string' || !/^[a-z0-9][a-z0-9-]{1,139}$/.test(flat.slug)) add('review', 'Slug is not a valid public route segment.', 'slug');
    if (resource.key === 'pages' && (RESERVED_PAGE_SLUGS as readonly unknown[]).includes(flat.slug)) add('review', 'This slug is reserved by the application and cannot be used for a custom page.', 'slug');
    if (fields.some(f => f.name === 'seo.title')) {
        for (const field of ['seo.title', 'seo.description']) if (!present(flat[field])) add('review', 'No dedicated SEO value recorded; public metadata may fall back to other content.', field);
        if (flat['seo.noIndex'] === true || flat['seo.noIndex'] === 'true') add('info', 'Search engine exclusion is enabled. Confirm this is intentional.', 'seo.noIndex');
    }
    if (resource.key === 'colleges' && !present(flat.dataSourceNote)) add('review', 'No data source note recorded. Link evidence for institutional claims, separately from the verified flag.', 'dataSourceNote');
    if (resource.key === 'exams') {
        if (!present(flat.officialWebsite)) add('review', 'No official website recorded; verify dates and eligibility with the conducting authority.', 'officialWebsite');
        try { prepareExamBaseScheduleMutation('Exam',null,{...flat,status:'published'},'create'); }
        catch(error) { add('review',error instanceof Error?error.message:'Review the issuer-linked base schedule before publishing.', 'scheduleSourceUrl','Schedule evidence'); }

        for (const [start, end] of [['registrationStart', 'registrationEnd'], ['examDateFrom', 'examDateTo']]) {
            if (present(flat[start]) && present(flat[end]) && new Date(String(flat[start])).getTime() > new Date(String(flat[end])).getTime()) add('review', 'End date precedes the start date.', end);
        }
    }
    const dateField = editorialPublicationDateField(resource.model);
    if (dateField) {
        const finding = editorialPublicationFinding(resource.model, flat[dateField]);
        if (finding) add('review', finding, dateField);
        if(resource.model==='Article' && present(flat.scheduledFor)) {
            const scheduleFinding=editorialPublicationFinding('Article',flat.scheduledFor);
            if(scheduleFinding) add('review',scheduleFinding,'scheduledFor');
        }
        if (flat.status === 'scheduled') add('info', 'Scheduled status is not a live publication. Explicitly publish when due and rebuild where required.', 'status');
    }
    if (resource.key === 'news') {
        if (present(flat.internalUrl) && (typeof flat.internalUrl !== 'string' || !publicNewsInternalPath(flat.internalUrl, siteConfig.url))) add('review', 'Internal destination is not a safe same-site route.', 'internalUrl');
        if (!present(flat.externalUrl)) add('review', 'If this update reports an official announcement, cite its original notice.', 'externalUrl');
    }
    if (['courses', 'articles', 'pages'].includes(resource.key)) add('info', 'For factual admission, fee, deadline or eligibility claims, include relevant dated primary-source links in the editorial content.', undefined, 'Source review');
    return report;
}
