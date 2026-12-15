import type { Metadata } from 'next';
import { ResourceDetail, buildResourceMetadataFor } from '@/components/resources/resource-detail';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildResourceMetadataFor(slug, '/guides');
}

export default async function GuidesDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ResourceDetail slug={slug} basePath="/guides" />;
}

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('resource', 'guide');
}
