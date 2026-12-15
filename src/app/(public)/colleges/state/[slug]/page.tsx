import Listing from '../../../filtered/colleges/state/[slug]/page';
export { generateMetadata } from '../../../filtered/colleges/state/[slug]/page';

export const dynamicParams = false;
export async function generateStaticParams() {
    const { publishedParams } = await import('@/services/static-catalog');
    return publishedParams('state');
}

export default function Directory({ params }: { params: Promise<{ slug: string }> }) {
    return <Listing params={params} searchParams={Promise.resolve({})} />;
}
