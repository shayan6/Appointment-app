import type { ReactNode } from 'react';

export interface UiStatusMessageProps {
  title: string;
  body: string;
  action?: ReactNode;
}

/** A full-width message for empty, not-found and error states. */
export function UiStatusMessage({ title, body, action }: UiStatusMessageProps) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-6 text-center">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-neutral-600">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
