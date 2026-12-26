import 'server-only';
import type { PipelineStage } from 'mongoose';
import { State } from '@/db/models/geo.model';

type ParentStage = PipelineStage.Match | PipelineStage.Lookup | PipelineStage.Unwind;

/** Positive current parent for a public city. Explicit aggregate deletion and
 * scalar checks prevent an orphan, malformed reference or archived state from
 * leaking city links. The caller must independently require active city status. */
export function activeCityParentStages(): ParentStage[] {
    return [
        { $match: { $expr: { $eq: [{ $type: '$state' }, 'objectId'] } } },
        { $lookup: {
            from: State.collection.name, localField: 'state', foreignField: '_id', as: 'publicState',
            pipeline: [
                { $match: { status: 'active', isDeleted: { $ne: true }, $expr: { $and: [
                    { $eq: ['$status', 'active'] }, { $eq: [{ $type: '$name' }, 'string'] },
                    { $eq: [{ $type: '$slug' }, 'string'] }, { $ne: ['$name', ''] }, { $ne: ['$slug', ''] },
                ] } } },
                { $project: { _id: 1, name: 1, slug: 1 } },
            ],
        } },
        { $unwind: '$publicState' },
    ];
}
