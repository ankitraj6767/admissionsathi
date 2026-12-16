import Listing from '../filtered/mock-tests/page';
export { metadata } from '../filtered/mock-tests/page';

export default function Directory() {
    return <Listing searchParams={Promise.resolve({})} />;
}
