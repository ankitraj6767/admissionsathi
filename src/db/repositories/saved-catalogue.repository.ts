import 'server-only';
import { Types, type Model, type FilterQuery } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { College } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
import { Exam } from '@/db/models/exam.model';
import { Article, Resource } from '@/db/models/content.model';
import { Scholarship } from '@/db/models/finance.model';
import { Comparison } from '@/db/models/system.model';
import { PUBLIC_COLLEGE_FILTER, DEMO_RESOURCE_FINGERPRINTS } from '@/config/demo-catalog';
import { CAT_2026_SAMPLE_PAPER } from '@/config/cat-2026-sample-paper';
import { isSavedEntityType, isSavedObjectId, isSavedPublicSlug, safeSavedLabel, savedCatalogueHref, savedComparisonHref, savedEntityKey,
    type SavedCanonicalEntity, type SavedEntityReference, type SavedEntityType } from '@/lib/saved-catalogue';

type PublicEntityType = Exclude<SavedEntityType, 'comparison'>;
interface CatalogueRow { _id: Types.ObjectId; slug?: unknown; name?: unknown; title?: unknown }
const published = { status: 'published', isDeleted: { $ne: true } };
const publicColleges = { ...PUBLIC_COLLEGE_FILTER, isDeleted: { $ne: true } };
const publicResources = { ...published, $nor: [{ ...CAT_2026_SAMPLE_PAPER }, ...DEMO_RESOURCE_FINGERPRINTS] };

function readCatalogueRows<T>(model: Model<T>, ids: Types.ObjectId[], filter: Record<string, unknown>, titleField: 'name' | 'title') {
    return model.find({ ...filter, _id: { $in: ids } } as FilterQuery<T>, { _id: 1, slug: 1, [titleField]: 1 })
        .limit(ids.length).maxTimeMS(8_000).lean<CatalogueRow[]>().exec();
}
function readPublicType(type: PublicEntityType, ids: Types.ObjectId[]): Promise<CatalogueRow[]> {
    switch (type) {
        case 'college': return readCatalogueRows(College, ids, publicColleges, 'name');
        case 'course': return readCatalogueRows(Course, ids, published, 'name');
        case 'exam': return readCatalogueRows(Exam, ids, published, 'name');
        case 'article': return readCatalogueRows(Article, ids, published, 'title');
        case 'scholarship': return readCatalogueRows(Scholarship, ids, published, 'name');
        case 'resource': return readCatalogueRows(Resource, ids, publicResources, 'title');
    }
}

/** Bounded exact identities only; never look up arbitrary names/slugs from a
 * client's stored metadata. Comparison history must belong to the live owner.
 * Database failures throw rather than pretending an item is unpublished. */
export async function resolveSavedCatalogue(userId: string, references: readonly SavedEntityReference[]): Promise<Map<string, SavedCanonicalEntity>> {
    const resolved = new Map<string, SavedCanonicalEntity>();
    if (!isSavedObjectId(userId)) return resolved;
    const groups = new Map<SavedEntityType, Set<string>>();
    for (const reference of references.slice(0, 500)) {
        if (!isSavedEntityType(reference.entityType) || !isSavedObjectId(reference.entityId)) continue;
        const ids = groups.get(reference.entityType) ?? new Set<string>();
        ids.add(reference.entityId.toLowerCase());
        groups.set(reference.entityType, ids);
    }
    if (!groups.size) return resolved;
    await connectToDatabase();
    await Promise.all([...groups].map(async ([type, keys]) => {
        const ids = [...keys].map(id => new Types.ObjectId(id));
        if (type !== 'comparison') {
            const rows = await readPublicType(type, ids);
            for (const row of rows) {
                const id = String(row._id);
                const name = safeSavedLabel(row.name ?? row.title);
                if (!keys.has(id) || !name || !isSavedPublicSlug(row.slug)) continue;
                const href = savedCatalogueHref(type, row.slug);
                if (href) resolved.set(savedEntityKey(type, id), { entityType: type, entityId: id, name, slug: row.slug, href });
            }
            return;
        }

        // No public-share token, anonymous identifier, revocation proof or other
        // user's private comparison is selected at any point.
        const comparisons = await Comparison.find({ _id: { $in: ids }, user: new Types.ObjectId(userId) }, { _id: 1, title: 1, collegeSlugs: 1 })
            .limit(ids.length).maxTimeMS(8_000).lean<{ _id: Types.ObjectId; title?: unknown; collegeSlugs?: unknown }[]>().exec();
        const candidates = comparisons.map(row => ({
            row, slugs: Array.isArray(row.collegeSlugs) ? [...new Set(row.collegeSlugs.slice(0, 4).filter(isSavedPublicSlug))] : [],
        }));
        const all = [...new Set(candidates.flatMap(candidate => candidate.slugs))];
        const publishedRows = all.length ? await College.find({ ...publicColleges, slug: { $in: all } }, { _id: 0, slug: 1 })
            .limit(all.length).maxTimeMS(8_000).lean<{ slug: string }[]>().exec() : [];
        const publicSlugs = new Set(publishedRows.map(row => row.slug));
        for (const { row, slugs } of candidates) {
            const id = String(row._id);
            if (!keys.has(id)) continue;
            const live = slugs.filter(slug => publicSlugs.has(slug));
            const href = savedComparisonHref(live);
            if (href) resolved.set(savedEntityKey(type, id), {
                entityType: type, entityId: id, name: safeSavedLabel(row.title) || 'Saved comparison',
                slug: 'comparison', href, partiallyUnavailable: live.length !== slugs.length,
            });
        }
    }));
    return resolved;
}
