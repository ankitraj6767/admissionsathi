import Listing from '../filtered/guides/page';
export { metadata } from '../filtered/guides/page';

export default function Directory() {
    return <Listing searchParams={Promise.resolve({})} />;
}
