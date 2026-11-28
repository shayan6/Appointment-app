import type { ReactNode } from 'react';
import { UiLanguageSwitcher } from '../language-switcher/UiLanguageSwitcher';

export interface UiAppLayoutProps {
  /** Business name (or app name), shown in the header. Shown as entered, in any language. */
  title: string;
  logoUrl?: string | null;
  children: ReactNode;
  /** Pinned to the bottom of the screen, e.g. the Continue button */
  footer?: ReactNode;
}

/** Mobile-first page frame: header with the business and language switcher, content, optional footer. */
export function UiAppLayout({ title, logoUrl, children, footer }: UiAppLayoutProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-neutral-50 text-neutral-900">
      <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
          {logoUrl && <img src={logoUrl} alt="" className="size-9 rounded-full object-cover" />}
          <p className="min-w-0 flex-1 truncate text-start font-semibold">
            <bdi>{title}</bdi>
          </p>
          <UiLanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 px-4 py-5">{children}</main>

      {footer && (
        <footer className="sticky bottom-0 border-t border-neutral-200 bg-white">
          <div className="mx-auto max-w-md px-4 py-3">{footer}</div>
        </footer>
      )}
    </div>
  );
}
