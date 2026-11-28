import { App as AntApp, ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { useAuth } from './auth/useAuth';
import { AppShell } from './components/AppShell';
import { RequireAuth } from './components/RequireAuth';
import { StyledThemeProvider } from './components/StyledThemeProvider';
import { BusinessPage } from './pages/BusinessPage';
import { DaysOffPage } from './pages/DaysOffPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OpeningHoursPage } from './pages/OpeningHoursPage';
import { ServicesPage } from './pages/ServicesPage';
import { theme } from './theme';

/** The logged-in frame, wired to the session. RequireAuth makes sure there is one. */
function LoggedInShell() {
  const { state, logOut } = useAuth();
  if (state.status !== 'logged-in') return null;
  return <AppShell me={state.me} onLogOut={() => void logOut()} />;
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <LoggedInShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'services', element: <ServicesPage /> },
          { path: 'opening-hours', element: <OpeningHoursPage /> },
          { path: 'days-off', element: <DaysOffPage /> },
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
      <StyledThemeProvider>
        <AntApp>
          <AuthProvider>
            <RouterProvider router={router} />
          </AuthProvider>
        </AntApp>
      </StyledThemeProvider>
    </ConfigProvider>
  );
}
