import { useState } from 'react';
import { Alert, Card, Flex, Typography } from 'antd';
import { Navigate, useLocation } from 'react-router';
import type { LoginRequest } from '@appt/shared';
import { useAuth } from '../auth/useAuth';
import { LoginForm } from '../components/login/LoginForm';
import { loginErrorMessage } from '../utils/login-errors';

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
    <Flex align="center" justify="center" style={{ minHeight: '100vh', padding: 16 }}>
      <Card style={{ width: '100%', maxWidth: 400 }}>
        <Typography.Title level={3} style={{ marginTop: 0 }}>
          Business dashboard
        </Typography.Title>
        <Typography.Paragraph type="secondary">
          Log in to manage your bookings.
        </Typography.Paragraph>
        {state.status === 'logged-out' && state.reason === 'session-ended' && !error && (
          <Alert
            type="info"
            title="Your session has ended. Please log in again."
            showIcon
            style={{ marginBottom: 24 }}
          />
        )}
        <LoginForm error={error} isSubmitting={isSubmitting} onSubmit={handleSubmit} />
      </Card>
    </Flex>
  );
}
