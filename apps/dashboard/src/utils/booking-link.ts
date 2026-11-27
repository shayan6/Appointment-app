const BOOKING_URL = import.meta.env.VITE_BOOKING_URL ?? 'http://localhost:3000';

/** The link customers use to book with a business, e.g. https://book.example.pk/b/city-clinic */
export function bookingLink(slug: string): string {
  return `${BOOKING_URL.replace(/\/+$/, '')}/b/${slug}`;
}
