import { Spin } from 'antd';
import { Navigate, Outlet, useLocation } from 'react-router';
import { FeaturesProvider } from '@appt/shared/react';
import { useAuth } from '../../../auth/useAuth';
import { Wrapper } from './UiRequireAuth.styles';

/**
 * Guards the logged-in part of the dashboard: shows a spinner while the session is
 * checked, sends visitors to the login page (remembering where they were going),
 * and gives the pages the business's features.
 */
export function UiRequireAuth() {
  const { state } = useAuth();
  const location = useLocation();

  if (state.status === 'loading') {
    return (
      <Wrapper align="center" justify="center">
        <Spin size="large" />
      </Wrapper>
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
