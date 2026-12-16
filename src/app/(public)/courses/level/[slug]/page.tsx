import Listing from '../../../filtered/courses/level/[slug]/page';
export { generateMetadata } from '../../../filtered/courses/level/[slug]/page';

export const dynamicParams = false;
export async function generateStaticParams() {
    const { COURSE_LEVEL_LANDINGS } = await import('@/config/taxonomy');
    return COURSE_LEVEL_LANDINGS.map(({ slug }) => ({ slug }));
}

export default function Directory({ params }: { params: Promise<{ slug: string }> }) {
    return <Listing params={params} searchParams={Promise.resolve({})} />;
}
