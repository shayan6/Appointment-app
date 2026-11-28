import { useState } from 'react';
import { Alert, Card, Typography } from 'antd';
import { Navigate, useLocation } from 'react-router';
import type { LoginRequest } from '@appt/shared';
import { useAuth } from '../../auth/useAuth';
import { LoginForm } from '../../components/login/form/LoginForm';
import { loginErrorMessage } from '../../utils/login-errors';
import { Wrapper } from './LoginPage.styles';

/** Where the owner was going before being sent to log in, if anywhere. */
interface LoginLocationState {
  from?: string;
}

export function LoginPage() {
  async function handleSubmit(credentials: LoginRequest) {
    setIsSubmitting(true);
    setError(null);
    try {
      await logIn(credentials);
    } catch (err) {
      setError(loginErrorMessage(err));
      setIsSubmitting(false);
    }
  }

  const { state, logIn } = useAuth();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as LoginLocationState | null)?.from ?? '/';

  if (state.status === 'logged-in') return <Navigate to={from} replace />;

  return (
    <Wrapper align="center" justify="center">
      <Card className="login-card">
        <Typography.Title level={3} className="login-title">
          Business dashboard
        </Typography.Title>
        <Typography.Paragraph type="secondary">
          Log in to manage your bookings.
        </Typography.Paragraph>
        {state.status === 'logged-out' && state.reason === 'session-ended' && !error && (
          <Alert
            className="session-ended"
            type="info"
            title="Your session has ended. Please log in again."
            showIcon
          />
        )}
        <LoginForm error={error} isSubmitting={isSubmitting} onSubmit={handleSubmit} />
      </Card>
    </Wrapper>
  );
}
