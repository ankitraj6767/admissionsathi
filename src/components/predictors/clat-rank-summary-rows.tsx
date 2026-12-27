'use client';

import type {ClatRankRow} from '@/lib/clat-historical-ranks';
import {ClatScopedRankSummaryRows} from './clat-scoped-rank-summary-rows';

export function ClatRankSummaryRows({rows,reservation,entryId}:{rows:ClatRankRow[];reservation:string;entryId:number|null}){
    return <ClatScopedRankSummaryRows rows={rows} reservation={reservation} entryId={entryId} edition="UG"/>;
}
