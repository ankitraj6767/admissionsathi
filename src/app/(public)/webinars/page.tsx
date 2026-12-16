import Listing from '../filtered/webinars/page';
export { metadata } from '../filtered/webinars/page';

export default function Directory() {
    return <Listing searchParams={Promise.resolve({})} />;
}
