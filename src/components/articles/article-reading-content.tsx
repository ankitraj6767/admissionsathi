import 'server-only';
import type { ArticleHeading } from '@/lib/html/sanitize';
import { IntentLink as Link } from '@/components/ui/intent-link';

export function ArticleReadingContent({html,headings,hasFaq}:{html?:string;headings:readonly ArticleHeading[];hasFaq:boolean}){
    const items=hasFaq?[...headings,{id:'article-faqs',label:'Frequently asked questions',level:2 as const}]:headings;
    return <>
        {items.length>0&&<nav aria-label="On this page" id="article-on-this-page" className="mb-5 rounded-2xl border border-line bg-muted/30 p-3 sm:p-4">
            <details open className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 text-sm font-extrabold text-ink marker:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
                    On this page <span className="text-navy-700 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <ol className="mt-1 max-h-[25rem] overflow-auto overscroll-contain sm:grid sm:grid-cols-2 sm:gap-x-3">
                    {items.map(item=><li key={item.id} className={item.level===4?'pl-6':item.level===3?'pl-3':''}>
                        <a href={'#'+item.id} className="flex min-h-11 items-center break-words rounded-lg px-2 py-2 text-sm font-semibold leading-relaxed text-navy-700 hover:bg-navy-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px]">{item.label}</a>
                    </li>)}
                </ol>
            </details>
        </nav>}
        {html?<div id="article-body" className="prose-sathi min-w-0 break-words [&_h2[id]]:scroll-mt-10 [&_h3[id]]:scroll-mt-10 [&_h4[id]]:scroll-mt-10 [&_h2[id]]:focus-visible:outline [&_h3[id]]:focus-visible:outline [&_h4[id]]:focus-visible:outline [&_h2[id]]:target:bg-navy-50 [&_h3[id]]:target:bg-navy-50 [&_h4[id]]:target:bg-navy-50" dangerouslySetInnerHTML={{__html:html}}/>:
            <div className="rounded-xl border border-dashed border-line bg-white p-4 text-sm text-ink-soft">
                Full article text is not recorded. <Link href="/articles" className="font-semibold text-navy-700 underline">Browse other articles</Link>.
            </div>}
    </>;
}
