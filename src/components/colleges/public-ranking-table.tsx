import { SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import type { PublicRankingRow } from '@/lib/public-ranking-evidence';

export function PublicRankingTable({rankings}:{rankings:PublicRankingRow[]}){
    if(!rankings.length)return null;
    return <SectionCard id="rankings" title="Rankings" icon="Trophy" description="Recorded catalogue rankings are historical edition/category entries, not an independent verification or current rank. Check the cited source directly when available. Multiple active records in the same scope require editorial reconciliation.">
        <div className="overflow-x-auto"><table className="min-w-full text-left text-[12.5px]">
            <thead><tr className="border-b border-line text-[10.5px] uppercase tracking-wide text-ink-soft">
                <th scope="col" className="py-2 pr-3">Publisher</th><th scope="col" className="py-2 pr-3">Category</th>
                <th scope="col" className="py-2 pr-3">Year</th><th scope="col" className="py-2 pr-3">Recorded rank</th>
                <th scope="col" className="py-2">Source</th>
            </tr></thead>
            <tbody>{rankings.map(row=><tr key={row._id} className="border-b border-line/70 last:border-0">
                <td className="py-2.5 pr-3 text-ink">{row.publisher}</td>
                <td className="py-2.5 pr-3 text-ink-soft">{row.categoryName}</td>
                <td className="py-2.5 pr-3 text-ink-soft">{row.year}</td>
                <td className="py-2.5 pr-3 font-bold text-ink">{row.state==='multiple'?'Multiple records · review needed':row.rank===null?'Not recorded':`#${row.rank}`}</td>
                <td className="py-2.5">{row.sourceUrl?<><SafeLink href={row.sourceUrl} className="font-semibold text-navy-700 underline underline-offset-2">{row.sourceKind==='official-table'?'Official edition table':'Recorded source'}</SafeLink>{row.checkedOn?<p className="mt-1 text-xs text-ink-soft">Source checked {row.checkedOn}</p>:null}</>:<span className="text-xs text-ink-soft">Source not established</span>}</td>
            </tr>)}</tbody>
        </table></div>
    </SectionCard>;
}
