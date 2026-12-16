import Listing from '../filtered/previous-year-papers/page';
export { metadata } from '../filtered/previous-year-papers/page';

export default function Directory() {
    return <Listing searchParams={Promise.resolve({})} />;
}
