import { useEffect, useState } from 'react';
import type { HealthResponse } from '@appt/contracts';
import { getHealth } from './api';

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getHealth().then(setHealth, (e: unknown) => setError(String(e)));
  }, []);

  return (
    <main className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-semibold">Business dashboard</h1>
      <p className="mt-1 text-neutral-500">Setup screens arrive in Phase 2.</p>

      <section className="mt-6 rounded-lg border border-neutral-200 p-4">
        <h2 className="font-medium">API status</h2>
        {error && <p className="mt-2 text-red-600">Can't reach the API: {error}</p>}
        {!error && !health && <p className="mt-2 text-neutral-500">Checking…</p>}
        {health && (
          <ul className="mt-2 space-y-1 text-sm">
            <li>Overall: {health.status}</li>
            <li>Database: {health.checks.database}</li>
            <li>Redis: {health.checks.redis}</li>
          </ul>
        )}
      </section>
    </main>
  );
}
