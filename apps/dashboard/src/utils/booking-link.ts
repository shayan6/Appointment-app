const BOOKING_URL = import.meta.env.VITE_BOOKING_URL ?? 'http://localhost:3000';

/** Where booking links start, e.g. "https://book.example.pk/b/" */
export function bookingLinkBase(): string {
  return `${BOOKING_URL.replace(/\/+$/, '')}/b/`;
}

/** A WhatsApp link that opens a chat with the booking link ready to send. */
export function whatsappShareLink(businessName: string, link: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`Book an appointment with ${businessName}: ${link}`)}`;
}

/** The link customers use to book with a business, e.g. https://book.example.pk/b/city-clinic */
export function bookingLink(slug: string): string {
  return `${bookingLinkBase()}${slug}`;
}
