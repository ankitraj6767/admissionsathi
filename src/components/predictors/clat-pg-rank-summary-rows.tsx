'use client';

import type {ClatRankRow} from '@/lib/clat-pg-historical-ranks';
import {ClatScopedRankSummaryRows} from './clat-scoped-rank-summary-rows';

export function ClatPgRankSummaryRows({rows,reservation,entryId}:{rows:ClatRankRow[];reservation:string;entryId:number|null}){
    return <ClatScopedRankSummaryRows rows={rows} reservation={reservation} entryId={entryId} edition="PG"/>;
}
