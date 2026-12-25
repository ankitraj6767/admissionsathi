'use client';

import { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadPublicComparisonSpreadsheet, summarizePublicSpreadsheet, type PublicComparisonSpreadsheet } from '@/lib/public-comparison-spreadsheet';

export function ComparisonSpreadsheetDownload({ snapshot }: { snapshot: PublicComparisonSpreadsheet }) {
    const [problem, setProblem] = useState('');
    const [notice, setNotice] = useState('');
    if (!snapshot.colleges.length) return null;
    const summary = summarizePublicSpreadsheet(snapshot);
    return (
        <section className="mb-4 grid min-w-0 gap-3 rounded-xl border border-navy-100 bg-navy-50/45 p-3.5 print:hidden sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" aria-labelledby="public-spreadsheet-heading">
            <div className="min-w-0">
                <h3 id="public-spreadsheet-heading" className="text-sm font-extrabold text-navy-900">Share-safe spreadsheet</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">Download the currently loaded {snapshot.colleges.length}-college public comparison, with exact recorded numbers, units, reporting years, source status and research links. Free-form source notes, personal worksheet notes and internal or share IDs are excluded.</p>
                {snapshot.availability==='partial'?<p className="mt-1 text-xs font-semibold text-orange-700">Partial catalogue read: fields that could not be retrieved are unknown.</p>:null}
                <p className="mt-1.5 text-xs font-semibold text-navy-700">{summary.partial} of {summary.fields} supported metric rows have at least one value not reported. Missing values remain distinct from recorded zeros; this is not a quality score.</p>
            </div>
            <div className="min-w-0 space-y-1.5">
                <Button type="button" variant="navy" size="md" onClick={() => {
                    setProblem(''); setNotice('');
                    try { downloadPublicComparisonSpreadsheet(snapshot); setNotice('Public spreadsheet download prepared.'); }
                    catch { setProblem('Unable to prepare the CSV in this browser. Try the PDF or print option.'); }
                }}>
                    <FileSpreadsheet className="h-4 w-4" aria-hidden /> Download public CSV
                </Button>
                {notice ? <p role="status" className="text-xs text-ink-soft">{notice}</p> : null}
                {problem ? <p role="alert" className="text-xs text-red-alert">{problem}</p> : null}
            </div>
        </section>
    );
}
