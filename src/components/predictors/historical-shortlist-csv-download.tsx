'use client';

import {useId,useState} from 'react';
import {downloadHistoricalCsv} from '@/lib/historical-shortlist-csv';

/** Only mounted for a current, verified complete pool and confirmed comparison. */
export function HistoricalShortlistCsvDownload({csv,filename,sourceTotal}:{csv:string;filename:string;sourceTotal:number}){
    const help=useId();
    const [feedback,setFeedback]=useState('');
    const download=()=>{
        try{
            setFeedback(downloadHistoricalCsv(csv,filename)?'Historical source CSV download started.':'The browser could not start the download. Please try again.');
        }catch{
            setFeedback('The browser could not start the download. Please try again.');
        }
    };
    return <div className="mb-4 rounded-xl border border-line bg-muted p-3">
        <button type="button" onClick={download} aria-describedby={help} className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-navy-500">
            Download full reviewed pool CSV ({sourceTotal})
        </button>
        <p id={help} className="mt-2 text-xs leading-relaxed text-ink-soft">Includes every reviewed source row, even when showing matches only, including unavailable source values and confirmed historical comparison labels. Your entered score or rank is not included; labels can still reveal a relative range. Save or share the file only if you choose.</p>
        {feedback&&<p role="status" className="mt-2 text-xs font-semibold text-ink">{feedback}</p>}
    </div>;
}
