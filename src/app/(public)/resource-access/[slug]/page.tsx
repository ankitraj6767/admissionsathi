import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getCurrentActor } from '@/lib/auth/session';
import { readLiveResource } from '@/lib/resource-access-read';
import { resourceAccess, validResourceSlug } from '@/lib/resource-access';
import { ResourceAssetActions, ResourceContent } from '@/components/resources/resource-content';
import { resourceDetailPath } from '@/components/resources/resource-listing';
import { PageHeader } from '@/components/shared/page-header';
import { IntentLink as Link } from '@/components/ui/intent-link';

export const dynamic='force-dynamic';
export const revalidate=0;
export const metadata:Metadata={title:'Resource access',robots:{index:false,follow:false},referrer:'no-referrer'};

export default async function ResourceAccessPage({params}:{params:Promise<{slug:string}>}){
    const {slug}=await params;
    if(!validResourceSlug(slug))notFound();
    // Live actor verification precedes any protected document lookup. No
    // cross-request content cache or anonymous entitlement inference.
    if(!await getCurrentActor())redirect('/login?callbackUrl='+encodeURIComponent('/resource-access/'+slug));
    const read=await readLiveResource(slug);
    if(read.status==='unavailable')return <>
        <PageHeader title="Resource temporarily unavailable" eyebrow="Resource access" description="Access terms could not be checked. No material is available until the current record can be verified."/>
        <div className="shell py-6"><Link href="/resources" className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy-700">Browse resources</Link></div>
    </>;
    const resource=read.resource;
    if(!resource)notFound();
    const access=resourceAccess(resource);
    const back=resourceDetailPath(resource.type,resource.slug);
    if(access==='public')redirect(back);
    if(access!=='login')return <>
        <PageHeader title="Resource unavailable" eyebrow="Resource access" description="This resource has no confirmed sign-in-only access. No payment or entitlement is available here."/>
        <div className="shell py-6"><Link href={back} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy-700">Return to resource details</Link></div>
    </>;
    return <>
        <PageHeader title={resource.title} eyebrow="Signed-in resource access" description="Free material for signed-in accounts. An external file or video remains subject to its host’s own access rules." actions={<ResourceAssetActions resource={resource}/>}/>
        <div className="shell space-y-4 py-6">
            <Link href={back} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-navy-700">Return to resource details</Link>
            <ResourceContent resource={resource}/>
        </div>
    </>;
}
