import 'server-only';
import { RichText, SectionCard } from '@/components/shared/content-blocks';
import { SafeLink } from '@/components/shared/safe-link';
import { sanitizeDisplayHtml } from '@/lib/html/sanitize';
import { parseVideoUrl } from '@/lib/media/video';
import { resourceAssetHref } from '@/lib/resource-access';

type Material={title:string;contentHtml?:string;fileUrl?:string;externalUrl?:string;videoUrl?:string};
export function ResourceAssetActions({resource}:{resource:Material}){
    const file=resourceAssetHref(resource.fileUrl,true);
    const external=resourceAssetHref(resource.externalUrl);
    if(!file&&!external)return null;
    return <div className="flex flex-wrap items-center gap-2">
        {file&&(file.startsWith('/')?<a href={file} download className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Download file</a>:
            <SafeLink href={file} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Open file</SafeLink>)}
        {external&&external!==file&&<SafeLink href={external} className="min-h-11 rounded-xl border border-line bg-white px-4 text-sm font-bold text-navy-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">Open linked resource</SafeLink>}
    </div>;
}
export function ResourceContent({resource}:{resource:Material}){
    const html=sanitizeDisplayHtml(resource.contentHtml);
    const video=resource.videoUrl?parseVideoUrl(resource.videoUrl):null;
    const videoSrc=video&&resourceAssetHref(video.embedUrl);
    const source=video&&resourceAssetHref(video.sourceUrl);
    const file=resourceAssetHref(resource.fileUrl,true);
    const external=resourceAssetHref(resource.externalUrl);
    return <>
        {html&&<SectionCard title="Contents" icon="BookOpen"><RichText html={html} className="break-words" /></SectionCard>}
        {video&&videoSrc?<SectionCard title="Video" icon="Video">
            <div className="aspect-video overflow-hidden rounded-xl border border-line bg-black">
                {video.provider==='file'?<video src={videoSrc} controls preload="none" playsInline aria-label={resource.title} className="h-full w-full">Your browser does not support this video.</video>:
                    <iframe src={videoSrc} title={resource.title} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation"/>}
            </div>
            {source&&<SafeLink href={source} className="mt-2 min-h-11 text-sm font-semibold text-navy-700 underline">Open on linked video host</SafeLink>}
        </SectionCard>:resource.videoUrl?<SectionCard title="Video" icon="Video"><p className="text-sm text-ink-soft">The recorded video cannot be safely displayed here.</p></SectionCard>:null}
        {!html&&!videoSrc&&!file&&!external&&<SectionCard title="Material not available" icon="FileText"><p className="text-sm leading-relaxed text-ink-soft">No usable material is recorded for this resource. Check the issuing organisation or browse official exam resources.</p></SectionCard>}
    </>;
}
