'use client';

import type {ClatRankRow} from '@/lib/clat-historical-ranks';
import {ClatScopedRankSummaryRows} from './clat-scoped-rank-summary-rows';

export function ClatRankSummaryRows({rows,reservation,entryId,sourceTotal}:{rows:ClatRankRow[];reservation:string;entryId:number|null;sourceTotal:number}){
    return <ClatScopedRankSummaryRows rows={rows} reservation={reservation} entryId={entryId} sourceTotal={sourceTotal} edition="UG"/>;
}
