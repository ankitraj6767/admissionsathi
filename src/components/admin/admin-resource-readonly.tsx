import { supportsPublicationReview } from '@/lib/admin/publication-preflight';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { Icon } from '@/components/ui/icon';
import { formatDate, stripHtml } from '@/lib/utils';
import type { AdminField, AdminResource } from '@/config/admin-resources';

function readPath(doc: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>((value, key) => value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined, doc);
}

function describeValue(field: AdminField, value: unknown, doc: Record<string, unknown>): string {
    if (value === null || value === undefined || value === '') return 'Not recorded';
    if (field.type === 'boolean') return value === true ? 'Yes' : value === false ? 'No' : 'Not recorded';
    if (field.type === 'datetime' && field.timeZone === 'Asia/Kolkata') return formatDate(String(value), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST';
    if (field.type === 'date' || field.type === 'datetime') return formatDate(String(value));
    if (field.type === 'richtext' && typeof value === 'string') return stripHtml(value) || 'Not recorded';
    if (field.type === 'reference') return String(doc[field.name + 'Name'] ?? value);
    if (field.type === 'image' && typeof value === 'object') return String((value as Record<string, unknown>).url ?? 'Not recorded');
    if (Array.isArray(value)) return value.length ? value.map((item) => typeof item === 'object' ? JSON.stringify(item) : String(item)).join(', ') : 'Not recorded';
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
}

/** Read access does not load editable reference-pickers or expose save controls. */
export function AdminResourceReadonly({ resource, doc, publicUrl, lockedReferenceFields = [], notice = 'You have read-only access to this record.', hideFooter = false }: { resource: AdminResource; doc: Record<string, unknown>; publicUrl?: string; lockedReferenceFields?: string[]; notice?: string; hideFooter?: boolean }) {
    const groups = new Map<string, AdminField[]>();
    for (const field of resource.fields) {
        const group = field.group ?? 'Details';
        groups.set(group, [...(groups.get(group) ?? []), field]);
    }
    return <div className="space-y-4">
        <div className="flex items-center gap-2 rounded-xl border border-line bg-page p-3 text-sm text-ink-soft"><Icon name="Lock" className="h-4 w-4" /> <span>{notice}</span></div>
        {[...groups.entries()].map(([group, fields]) => <section key={group} className="rounded-panel border border-line bg-white p-4 shadow-card">
            <h2 className="mb-3 text-sm font-extrabold text-navy-800">{group}</h2>
            <dl className="grid gap-3 sm:grid-cols-2">
                {fields.map((field) => <div key={field.name} className={'min-w-0 rounded-xl bg-page p-3 ' + (field.colSpan === 2 ? 'sm:col-span-2' : '')}>
                    <dt className="text-xs font-bold text-ink-soft">{field.label}</dt>
                    <dd className="mt-1 whitespace-pre-wrap break-all text-sm text-ink">{field.type === 'reference' && lockedReferenceFields.includes(field.name) ? 'Restricted relationship' : describeValue(field, readPath(doc, field.name), doc)}</dd>
                </div>)}
            </dl>
        </section>)}
        {!hideFooter ? <div className="flex flex-wrap gap-2"><Link href={'/admin/' + resource.key} className="inline-flex min-h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">Back to list</Link>
            {publicUrl ? <Link href={publicUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700">{supportsPublicationReview(resource.key) ? 'View public route' : 'View live'} <Icon name="ExternalLink" className="h-4 w-4" /></Link> : null}
        </div> : null}
    </div>;
}
