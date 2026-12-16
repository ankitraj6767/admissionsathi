import Listing from '../filtered/ebooks/page';
export { metadata } from '../filtered/ebooks/page';

export default function Directory() {
    return <Listing searchParams={Promise.resolve({})} />;
}
