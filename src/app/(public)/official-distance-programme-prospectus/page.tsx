import { PageHeader } from '@/components/shared/page-header';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { buildMetadata } from '@/lib/seo/metadata';
import { InstitutionProspectusSection } from '@/components/colleges/institution-prospectus-evidence';
import { institutionProspectusGroups, INSTITUTION_PROSPECTUS_ROUTE } from '@/lib/institution-prospectus-programmes';

export const metadata=buildMetadata({
    title:'Official distance programme prospectus details | Institution fees and admissions',
    description:'Explore selected official institution-specific distance and online programme schedules, published fees, eligibility and admission-route evidence for 2026–27.',
    path:INSTITUTION_PROSPECTUS_ROUTE,
});
export default async function ProspectusDirectoryPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const choice=(await searchParams).institution;
    const group=institutionProspectusGroups.find(g=>g.identity.sourceId===choice)??institutionProspectusGroups[0];
    return <>
        <PageHeader variant="directory" eyebrow="Institution-specific sources" title="Official distance & online prospectus details"
            description="Selected current-edition issuer prospectuses with programme-specific duration, eligibility, fees and published admission routes. These are source references, not application decisions."
            breadcrumbs={[{label:'Home',href:'/'},{label:'Courses',href:'/courses'},{label:'Official prospectus details',href:INSTITUTION_PROSPECTUS_ROUTE}]}/>
        <div className="shell space-y-4 py-6">
            <nav aria-label="Select institution prospectus" className="flex min-w-0 flex-wrap gap-2">
                {institutionProspectusGroups.map(g=><Link key={g.identity.sourceId} href={INSTITUTION_PROSPECTUS_ROUTE+'?institution='+encodeURIComponent(g.identity.sourceId)}
                    aria-current={g.identity.sourceId===group.identity.sourceId?'page':undefined}
                    className={'inline-flex min-h-11 items-center rounded-xl border px-3 text-sm font-semibold '+(g.identity.sourceId===group.identity.sourceId?'border-navy-700 bg-navy-50 text-navy-900':'border-line bg-white text-ink')}>{g.identity.name}</Link>)}
            </nav>
            <InstitutionProspectusSection group={group} view="courses" standalone/>
            <div className="flex flex-wrap gap-x-4">
                <Link href="/official-distance-programme-prospectus/ignou-pg-diplomas" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Explore 39 additional IGNOU postgraduate diploma references →</Link>
                <Link href="/official-distance-programme-prospectus/ignou-certificates" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Explore 32 additional IGNOU certificate references →</Link>
            <Link href="/official-online-distance-programmes" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Browse the wider UGC-DEB programme listing snapshot →</Link>
            </div>
        </div>
    </>;
}
