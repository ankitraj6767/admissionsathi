import { Breadcrumbs } from '@/components/shared/page-header';
import { AdmissionPlanner } from '@/components/planner/admission-planner';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { buildMetadata } from '@/lib/seo/metadata';

export const metadata = buildMetadata({
    title: 'Free Admission Planner | Track College Applications',
    description: 'Plan college applications, import your catalogue shortlist, and export your personal target dates. No account or calendar connection required.',
    path: '/admission-planner',
});

export default function AdmissionPlannerPage() {
    return (
        <>
            <section className="bg-linear-to-br from-navy-900 via-navy-800 to-navy-600 text-white">
                <div className="shell py-7 md:py-10">
                    <Breadcrumbs tone="dark" items={[{ label: 'Home', href: '/' }, { label: 'Admission planner' }]} />
                    <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
                        <div className="max-w-3xl">
                            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-200">Your admission workspace</p>
                            <h1 className="mt-2 text-white text-[clamp(1.9rem,4vw,2.8rem)] font-extrabold leading-tight tracking-tight">
                                Turn your shortlist into a plan.
                            </h1>
                            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-navy-50 md:text-base">
                                Bring your catalogue shortlist together with personal target dates and application checklists. Export your own dates whenever you want.
                            </p>
                        </div>
                        <Link href="/colleges" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/40 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20">
                            Explore colleges <span aria-hidden="true" className="ml-2">→</span>
                        </Link>
                    </div>
                </div>
            </section>
            <div className="shell py-6 md:py-8">
                <AdmissionPlanner />
            </div>
        </>
    );
}
