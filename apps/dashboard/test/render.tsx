import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConfigProvider } from 'antd';
import { MemoryRouter } from 'react-router';
import type { MeResponse } from '@appt/shared';
import { AuthContext, type AuthContextValue } from '../src/auth/auth-context';
import { UiStyledThemeProvider } from '../src/components/ui/styled-theme-provider/UiStyledThemeProvider';
import { theme } from '../src/theme';

/** An owner logged in to the demo business. */
export const ownerMe: MeResponse = {
  user: {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Sana Malik',
    email: 'sana@cityclinic.pk',
    role: 'owner',
  },
  business: {
    id: '00000000-0000-4000-8000-000000000002',
    slug: 'city-clinic',
    name: 'City Clinic',
    timezone: 'Asia/Karachi',
  },
  features: ['reminders.whatsapp'],
};

/** Renders a dashboard component to HTML, inside the router and, optionally, a session. */
export function render(node: ReactNode, options: { me?: MeResponse; path?: string } = {}): string {
  const auth: AuthContextValue = {
    state: options.me ? { status: 'logged-in', me: options.me } : { status: 'loading' },
    logIn: async () => {},
    logOut: async () => {},
    refresh: async () => {},
  };
  return renderToStaticMarkup(
    <ConfigProvider theme={theme}>
      <UiStyledThemeProvider>
        <AuthContext value={auth}>
          <MemoryRouter initialEntries={[options.path ?? '/']}>{node}</MemoryRouter>
        </AuthContext>
      </UiStyledThemeProvider>
    </ConfigProvider>,
  );
}

// Non-breaking spaces that Intl puts in prices and times.
const SPECIAL_SPACES = new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g');

/** Text with Intl's non-breaking spaces made plain, so tests can look for "Rs 1,500". */
export function plain(text: string): string {
  return text.replace(SPECIAL_SPACES, ' ');
}
