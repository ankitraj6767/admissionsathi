import type { Metadata } from 'next';
import { ResourceDetail, buildResourceMetadataFor } from '@/components/resources/resource-detail';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildResourceMetadataFor(slug, '/previous-year-papers');
}

export default async function PreviousYearPapersDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <ResourceDetail slug={slug} basePath="/previous-year-papers" />;
}

// Resource access flags and new publications must be evaluated at request time.
export const dynamic = 'force-dynamic';
export const revalidate = 0;
