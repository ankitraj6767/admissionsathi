import Listing from '../../../filtered/colleges/exam/[slug]/page';
export { generateMetadata } from '../../../filtered/colleges/exam/[slug]/page';

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('exam');
}

export default function Directory({ params }: { params: Promise<{ slug: string }> }) {
    return <Listing params={params} searchParams={Promise.resolve({})} />;
}
