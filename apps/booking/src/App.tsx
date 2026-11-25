/**
 * Customer booking app. Customers arrive at /b/<business-slug> from the
 * WhatsApp message or QR code. The 5 steps (service, date & time, details,
 * summary, confirmation) are built here in phases B1–B3 (docs/PLAN_BOOKING.md).
 */
export function App() {
  const slug = window.location.pathname.match(/^\/b\/([^/]+)/)?.[1];

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-neutral-50 p-6 text-neutral-900">
      {slug ? (
        <>
          <p className="text-sm text-neutral-500">Step 1 of 5</p>
          <h1 className="mt-1 text-xl font-semibold">Select a service</h1>
          <p className="mt-4 text-neutral-600">
            Booking for <strong>{decodeURIComponent(slug)}</strong>. Services load here in phase B1.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold">Appointment booking</h1>
          <p className="mt-2 text-neutral-600">
            Open the booking link your business shared with you, for example <code>/b/demo</code>.
          </p>
        </>
      )}
    </main>
  );
}
