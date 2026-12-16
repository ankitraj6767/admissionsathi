import Listing from '../../../filtered/exams/category/[slug]/page';
export { generateMetadata } from '../../../filtered/exams/category/[slug]/page';

export const dynamicParams = false;
export async function generateStaticParams() {
    const { EXAM_CATEGORY_LANDINGS } = await import('@/config/taxonomy');
    return EXAM_CATEGORY_LANDINGS.map(({ slug }) => ({ slug }));
}

export default function Directory({ params }: { params: Promise<{ slug: string }> }) {
    return <Listing params={params} searchParams={Promise.resolve({})} />;
}
