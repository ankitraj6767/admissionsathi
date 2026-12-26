import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminContentLoading } from '@/components/admin/admin-content-loading';
import { notFound, redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { ResourceFormLoader } from '@/components/admin/resource-form-loader';
import { getAdminResource } from '@/config/admin-resources';
import { requirePermissionPage } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
    params,
}: {
    params: Promise<{ resource: string }>;
}): Promise<Metadata> {
    const { resource } = await params;
    const config = getAdminResource(resource);
    return { title: `New ${config?.labelSingular ?? 'record'}` };
}

export default async function AdminResourceCreatePage({
    params,
}: {
    params: Promise<{ resource: string }>;
}) {
    const { resource: resourceKey } = await params;
    const resource = getAdminResource(resourceKey);
    if (!resource) notFound();

    const actor = await requirePermissionPage(resource.permissions.create);
    if (resource.model === 'Review') redirect('/admin/reviews');

    return (
        <>
            <AdminPageHeader
                title={`New ${resource.labelSingular.toLowerCase()}`}
                description={`Create a new ${resource.labelSingular.toLowerCase()}. Required fields are marked with an asterisk.`}
                icon={resource.icon}
                breadcrumbs={[
                    { label: resource.label, href: `/admin/${resource.key}` },
                    { label: `New ${resource.labelSingular.toLowerCase()}` },
                ]}
            />

            <Suspense fallback={<AdminContentLoading label="Loading form choices" />}>
                <ResourceFormLoader actor={actor} resource={resource} mode="create" initialValues={{}} canDelete={false} />
            </Suspense>
        </>
    );
}
