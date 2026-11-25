import type { Metadata } from 'next';

type Props = { params: Promise<{ slug: string }> };

// Phase 3: fetch the business from GET /public/b/:slug and render the 5-step flow.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: `Book with ${slug}` };
}

export default async function BookingPage({ params }: Props) {
  const { slug } = await params;
  return (
    <main className="mx-auto max-w-md p-6">
      <p className="text-sm text-neutral-500">Step 1 of 5</p>
      <h1 className="mt-1 text-xl font-semibold">Select a service</h1>
      <p className="mt-4 text-neutral-600">
        Booking for <strong>{slug}</strong> — services load here in Phase 3.
      </p>
    </main>
  );
}
