import 'server-only';
import { EXCLUDE_DEMO_COUNSELLORS } from '@/config/demo-counsellors';
import mongoose, { type ClientSession, type FilterQuery, type Model } from 'mongoose';
// Registers every model so a name-based lookup resolves however this module is reached.
import '@/db/models';
import { connectToDatabase } from '@/db/connect';
import { escapeRegex } from '@/lib/utils';
import { StaleDataError } from '@/lib/action-helpers';

import type { Paginated } from '@/types/common';

/**
 * Generic reads and writes for the admin CRUD screens.
 *
 * The admin console is model-agnostic: the resource configuration names a
 * registered model and this repository runs the query for it. Everything is
 * keyed by `Record<string, unknown>` because the shape is only known at runtime.
 */
export type AdminDoc = Record<string, unknown>;

export interface AdminListArgs {
    filter: FilterQuery<AdminDoc>;
    page?: number;
    pageSize?: number;
    sort: Record<string, 1 | -1>;
    projection: Record<string, 1>;
}

export async function paginateAdminDocs(
    model: Model<AdminDoc>,
    args: AdminListArgs,
): Promise<Paginated<AdminDoc>> {
    // An admin outage is not a genuinely empty collection. Let the admin
    // error boundary handle connection/query failures instead of returning zeros.
    await connectToDatabase();
    const page = Number.isFinite(args.page) ? Math.max(1, Math.min(10_000, Math.floor(args.page!))) : 1;
    const pageSize = Number.isFinite(args.pageSize) ? Math.max(1, Math.min(100, Math.floor(args.pageSize!))) : 20;
    const [items, total] = await Promise.all([
        model.find(args.filter).select(args.projection).sort(args.sort).skip((page - 1) * pageSize).limit(pageSize).maxTimeMS(8_000).lean<AdminDoc[]>().exec(),
        model.countDocuments(args.filter).maxTimeMS(8_000).exec(),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    return { items, total, page, pageSize, totalPages, hasNext: page < totalPages, hasPrev: page > 1 };
}

export async function findAdminDocById(
    model: Model<AdminDoc>,
    id: string,
    includeDeleted = false,
    projection?: Record<string, 1>,
): Promise<AdminDoc | null> {
    await connectToDatabase();
    const query = model.findById(id).setOptions({ includeDeleted });
    if (projection) query.select(projection).maxTimeMS(8_000);
    return query.lean<AdminDoc>().exec();
}

/** Bounded authorization snapshot for bulk mutations; never serialize full records. */
export async function findAdminMutationDocs(
    model: Model<AdminDoc>,
    ids: string[],
    additionalFields: readonly string[] = [],
): Promise<AdminDoc[]> {
    await connectToDatabase();
    return model.find({ _id: { $in: ids } })
        .select(['_id', 'updatedAt', 'status', 'isVerified', 'roles', 'extraPermissions', 'deniedPermissions', 'email', 'phone', 'isDeleted', 'adminAccessRevision', 'credentialVersion', 'selfClosedAt', ...additionalFields].join(' '))
        .lean<AdminDoc[]>().exec();
}

/**
 * One field of one document of a model named at runtime.
 * Powers the denormalisation step (copying a referenced row's name onto the
 * document being saved). Resolves to `undefined` when the model is not
 * registered, so a misconfigured resource cannot fail a save.
 */
export async function findAdminFieldValue(
    modelName: string,
    id: string,
    field: string,
): Promise<unknown> {
    const model = mongoose.models[modelName];
    if (!model) return undefined;
    await connectToDatabase();
    const doc = (await model.findById(id).select(field).lean().exec()) as AdminDoc | null;
    return doc?.[field];
}

/**
 * Bounded picker options for a reference field.
 * Returns an empty list for an unregistered model so the form still renders.
 */
export async function listAdminReferenceOptions(
    modelName: string,
    labelField: string,
    search?: string,
    limit = search?.trim() ? 60 : 40,
): Promise<AdminDoc[]> {
    const model = mongoose.models[modelName];
    if (!model) return [];
    await connectToDatabase();

    const filter: Record<string, unknown> = modelName==='Counsellor'
        ? {status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS}
        : {};
    const term = search?.trim().slice(0, 100);
    if (term) filter[labelField] = new RegExp(escapeRegex(term), 'i');
    const size = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.floor(limit))) : 40;

    return (await model
        .find(filter)
        .select(`${labelField} _id`)
        .sort({ [labelField]: 1, _id: 1 })
        .limit(size)
        .maxTimeMS(5_000)
        .lean()
        .exec()) as AdminDoc[];
}

export async function createAdminDoc(
    model: Model<AdminDoc>,
    values: AdminDoc,
    options?: { session?: ClientSession },
): Promise<AdminDoc> {
    await connectToDatabase();
    if (options?.session) {
        const [created] = await model.create([values], { session: options.session });
        return created.toObject() as AdminDoc;
    }
    const created = await model.create(values);
    return created.toObject() as AdminDoc;
}

/**
 * Writes a partial update, translating cleared fields into `$unset`.
 *
 * Mongoose strips `undefined` values out of `$set`, so emptying an optional field
 * used to be a silent no-op: the form reported success and the old value came
 * back on reload. Splitting the payload is what makes "clear this field" work for
 * every field type, not just the ones with a falsy-but-defined empty value.
 */
export async function setAdminDocValues(
    model: Model<AdminDoc>,
    id: string,
    values: AdminDoc,
    options?: { guard?: FilterQuery<AdminDoc>; push?: AdminDoc; session?: ClientSession },
): Promise<boolean> {
    await connectToDatabase();

    const $set: AdminDoc = {};
    const $unset: Record<string, ''> = {};

    for (const [key, value] of Object.entries(values)) {
        if (value === undefined) $unset[key] = '';
        else $set[key] = value;
    }

    const update: Record<string, unknown> = {};
    if (Object.keys($set).length > 0) update.$set = $set;
    if (Object.keys($unset).length > 0) update.$unset = $unset;
    if (options?.push) update.$push = options.push;
    if (Object.keys(update).length === 0) return true;

    const result = await model.updateOne({ ...options?.guard, _id: id }, update, { session: options?.session }).exec();
    return result.matchedCount === 1;
}

/** Records the previous slug so already-published URLs keep resolving. */
export async function pushAdminSlugHistory(
    model: Model<AdminDoc>,
    id: string,
    slug: unknown,
): Promise<void> {
    await connectToDatabase();
    await model
        .updateOne({ _id: id }, { $push: { slugHistory: { slug, changedAt: new Date() } } })
        .exec();
}

export async function deleteAdminDoc(model: Model<AdminDoc>, id: string, guard?: FilterQuery<AdminDoc>): Promise<boolean> {
    await connectToDatabase();
    const result = await model.deleteOne({ ...guard, _id: id }).exec();
    return result.deletedCount === 1;
}

export async function bulkSetAdminDocValues(
    model: Model<AdminDoc>,
    ids: string[],
    values: AdminDoc,
    guard?: FilterQuery<AdminDoc>,
    options?: { session?: ClientSession; requireAll?: boolean },
): Promise<number> {
    await connectToDatabase();
    const result = await model.updateMany({ ...guard, _id: { $in: ids } }, { $set: values }, { session: options?.session }).exec();
    if (options?.requireAll && result.matchedCount !== new Set(ids).size) throw new StaleDataError();
    return result.modifiedCount;
}

/** Document counts per status, for the admin listing filter chips. */
export async function aggregateAdminStatusCounts(
    model: Model<AdminDoc>,
    statusField: 'status' | 'moderationStatus' = 'status',
): Promise<{ _id: string; count: number }[]> {
    await connectToDatabase();
    return model
        .aggregate<{ _id: string; count: number }>([
            { $match: { isDeleted: { $ne: true } } },
            { $group: { _id: '$' + statusField, count: { $sum: 1 } } },
        ])
        .exec();
}
