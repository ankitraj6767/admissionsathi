import Listing from '../../../filtered/scholarships/course/[slug]/page';
export { generateMetadata } from '../../../filtered/scholarships/course/[slug]/page';

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('course');
}

export default function Directory({ params }: { params: Promise<{ slug: string }> }) {
    return <Listing params={params} searchParams={Promise.resolve({})} />;
}
