import Listing, { generateMetadata as listingMetadata } from '../../filtered/scholarships/page';

export function generateMetadata() {
    return listingMetadata({ searchParams: Promise.resolve({}) });
}

export default function Directory() {
    return <Listing searchParams={Promise.resolve({})} />;
}
