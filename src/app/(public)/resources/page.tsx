import Listing from '../filtered/resources/page';
export { metadata } from '../filtered/resources/page';

export default function Directory() {
    return <Listing searchParams={Promise.resolve({})} />;
}
