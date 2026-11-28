import { Result } from 'antd';
import { useAuth } from '../../auth/useAuth';
import { HomeBookingLink } from '../../components/home/booking-link/HomeBookingLink';
import { UiPageHeader } from '../../components/ui/page-header/UiPageHeader';
import { Wrapper } from './HomePage.styles';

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
    <Wrapper>
      <UiPageHeader title={`Welcome, ${user.name}`} description={business.name} />
      <HomeBookingLink slug={business.slug} businessName={business.name} />
    </Wrapper>
  );
}
