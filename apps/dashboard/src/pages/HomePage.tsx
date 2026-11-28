import { Flex, Result, Typography } from 'antd';
import { useAuth } from '../auth/useAuth';
import { HomeBookingLink } from '../components/home/HomeBookingLink';

/** The first page after logging in. The day's schedule replaces most of it in D3. */
export function HomePage() {
  const { state } = useAuth();
  if (state.status !== 'logged-in') return null;
  const { user, business } = state.me;

  if (!business) {
    return (
      <Result
        status="info"
        title={`Welcome, ${user.name}`}
        subTitle="This is a platform admin account. Managing clients from here arrives in a later phase; use npm run admin until then."
      />
    );
  }

  return (
    <Flex vertical gap={24} style={{ maxWidth: 720 }}>
      <div>
        <Typography.Title level={2} style={{ marginTop: 0 }}>
          Welcome, {user.name}
        </Typography.Title>
        <Typography.Text type="secondary">{business.name}</Typography.Text>
      </div>
      <HomeBookingLink slug={business.slug} businessName={business.name} />
    </Flex>
  );
}
