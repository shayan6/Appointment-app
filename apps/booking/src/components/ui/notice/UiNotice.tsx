import type { ReactNode } from 'react';

export interface UiNoticeProps {
  tone?: 'warning' | 'error' | 'success';
  children: ReactNode;
}

const tones = {
  warning: 'bg-amber-50 text-amber-900',
  error: 'bg-red-50 text-red-900',
  success: 'bg-green-50 text-green-900',
};

/** A short message in the flow of the page, read out by screen readers when it appears. */
export function UiNotice({ tone = 'warning', children }: UiNoticeProps) {
  return (
    <p role="alert" className={`rounded-lg p-3 text-sm ${tones[tone]}`}>
      {children}
    </p>
  );
}
