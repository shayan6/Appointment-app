import { Flex, Spin } from 'antd';
import { Navigate, Outlet, useLocation } from 'react-router';
import { FeaturesProvider } from '@appt/shared/react';
import { useAuth } from '../auth/useAuth';

/**
 * Guards the logged-in part of the dashboard: shows a spinner while the session is
 * checked, sends visitors to the login page (remembering where they were going),
 * and gives the pages the business's features.
 */
export function RequireAuth() {
  const { state } = useAuth();
  const location = useLocation();

  if (state.status === 'loading') {
    return (
      <Flex align="center" justify="center" style={{ minHeight: '100vh' }}>
        <Spin size="large" />
      </Flex>
    );
  }

  if (state.status === 'logged-out') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <FeaturesProvider features={state.me.features}>
      <Outlet />
    </FeaturesProvider>
  );
}
