import { detectLanguage, readLanguageHints } from './i18n/detect-language';
import { I18nProvider } from './i18n/I18nProvider';
import { BookingPage } from './pages/booking/BookingPage';
import { HomePage } from './pages/home/HomePage';
import { MyBookingPage } from './pages/my-booking/MyBookingPage';
import { manageLinkFromLocation, slugFromPath } from './utils/booking-link';

/**
 * Customer booking app. Customers arrive at /b/<business-slug> from the WhatsApp
 * message or QR code, and come back to /m/<reference>?t=<token> to change or
 * cancel. Two pages don't need a router.
 */
export function App() {
  const { pathname, search } = window.location;
  const slug = slugFromPath(pathname);
  const manageLink = manageLinkFromLocation(pathname, search);

  let page = <HomePage />;
  if (slug) page = <BookingPage slug={slug} />;
  if (manageLink) page = <MyBookingPage link={manageLink} />;

  return <I18nProvider initialLanguage={detectLanguage(readLanguageHints())}>{page}</I18nProvider>;
}
