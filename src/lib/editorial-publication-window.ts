/**
 * Publication status and timestamp are separate signals. Keep legacy undated
 * published content eligible without inventing a date; never expose a future
 * or malformed recorded timestamp. Use a separate $and so keyword $or
 * filters cannot accidentally override this predicate.
 */
export function editorialPublishedFilter(field:'publishedAt'|'publishDate', now=new Date(), allowUndated=true, additionalDateFields: readonly 'scheduledFor'[] = []) {
    return {
        status:'published' as const,
        isDeleted:{ $ne:true },
        $and: [field,...additionalDateFields].flatMap(dateField=>{
            const missing=allowUndated||dateField!==field;
            return [
                { $or: [
                    { [dateField]: { $type:'date' as const, $lte:now } },
                    ...(missing ? [{ [dateField]:null }] : []),
                ] },
                // Query $type/null can also match array elements. Require the
                // stored BSON field itself to be scalar Date or truly missing.
                { $expr: { $in: [{ $type:'$'+dateField },missing?['date','null','missing']:['date']] } },
            ];
        }),
    };
}

/** Articles can additionally record a future editorial schedule. */
export function articlePublishedFilter(now=new Date()) { return editorialPublishedFilter('publishedAt',now,true,['scheduledFor']); }
