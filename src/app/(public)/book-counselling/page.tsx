import Booking from '../filtered/book-counselling/page';
export { metadata } from '../filtered/book-counselling/page';

export default function BookCounsellingPage() {
    return <Booking searchParams={Promise.resolve({})} />;
}
