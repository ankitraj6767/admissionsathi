import { readFileSync } from 'node:fs';
import { notFound } from 'next/navigation';
import type { DirectoryView } from '@/config/directory-views';
import Colleges, { generateMetadata as collegeMetadata } from '../../filtered/colleges/page';
import Courses, { generateMetadata as courseMetadata } from '../../filtered/courses/page';
import Articles, { generateMetadata as articleMetadata } from '../../filtered/articles/page';

export const dynamicParams = false;
let table: DirectoryView[] | undefined;
function views() {
    return table ??= JSON.parse(readFileSync('.directory-views.json', 'utf8')) as DirectoryView[];
}
export function generateStaticParams() {
    return views().map((_, index) => ({ id: String(index) }));
}

type Props = { params: Promise<{ id: string }> };
async function resolveView({ params }: Props) {
    const { id } = await params;
    const entry = views()[Number(id)];
    if (!entry) notFound();
    return { area: entry.area, searchParams: Promise.resolve(entry.query) };
}

export async function generateMetadata(props: Props) {
    const { area, searchParams } = await resolveView(props);
    const metadata = { colleges: collegeMetadata, courses: courseMetadata, articles: articleMetadata };
    return metadata[area]({ searchParams });
}

export default async function DirectoryViewPage(props: Props) {
    const { area, searchParams } = await resolveView(props);
    const Listing = { colleges: Colleges, courses: Courses, articles: Articles }[area];
    return <Listing searchParams={searchParams} />;
}
