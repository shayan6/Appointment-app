import { BookingPage } from './features/booking-page/BookingPage';
import { HomePage } from './features/home/HomePage';
import { detectLanguage, readLanguageHints } from './i18n/detect-language';
import { I18nProvider } from './i18n/I18nProvider';
import { slugFromPath } from './utils/booking-link';

/**
 * Customer booking app. Customers arrive at /b/<business-slug> from the
 * WhatsApp message or QR code. There's one route for now; a router comes with
 * the manage-booking page in phase B4.
 */
export function App() {
  const slug = slugFromPath(window.location.pathname);

  return (
    <I18nProvider initialLanguage={detectLanguage(readLanguageHints())}>
      {slug ? <BookingPage slug={slug} /> : <HomePage />}
    </I18nProvider>
  );
}
