import { App as AntApp, ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { useAuth } from './auth/useAuth';
import { UiAppShell } from './components/ui/app-shell/UiAppShell';
import { UiRequireAuth } from './components/ui/require-auth/UiRequireAuth';
import { UiStyledThemeProvider } from './components/ui/styled-theme-provider/UiStyledThemeProvider';
import { AppointmentsPage } from './pages/appointments/AppointmentsPage';
import { BusinessPage } from './pages/business/BusinessPage';
import { CustomersPage } from './pages/customers/CustomersPage';
import { DaysOffPage } from './pages/days-off/DaysOffPage';
import { HomePage } from './pages/home/HomePage';
import { LoginPage } from './pages/login/LoginPage';
import { NotFoundPage } from './pages/not-found/NotFoundPage';
import { OpeningHoursPage } from './pages/opening-hours/OpeningHoursPage';
import { RemindersPage } from './pages/reminders/RemindersPage';
import { ServicesPage } from './pages/services/ServicesPage';
import { theme } from './theme';

/** The logged-in frame, wired to the session. UiRequireAuth makes sure there is one. */
function LoggedInShell() {
  const { state, logOut } = useAuth();
  if (state.status !== 'logged-in') return null;
  return <UiAppShell me={state.me} onLogOut={() => void logOut()} />;
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <UiRequireAuth />,
    children: [
      {
        element: <LoggedInShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'appointments', element: <AppointmentsPage /> },
          { path: 'customers', element: <CustomersPage /> },
          { path: 'services', element: <ServicesPage /> },
          { path: 'opening-hours', element: <OpeningHoursPage /> },
          { path: 'days-off', element: <DaysOffPage /> },
          { path: 'reminders', element: <RemindersPage /> },
          { path: 'business', element: <BusinessPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);

export function App() {
  return (
    <ConfigProvider theme={theme} locale={enUS}>
      <UiStyledThemeProvider>
        <AntApp>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </AntApp>
      </UiStyledThemeProvider>
    </ConfigProvider>
  );
}
