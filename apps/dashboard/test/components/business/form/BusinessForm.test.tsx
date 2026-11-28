import { describe, expect, it } from 'vitest';
import type { BusinessProfile } from '@appt/shared';
import { BusinessForm } from '../../../../src/components/business/form/BusinessForm';
import { render } from '../../../render';

const business: BusinessProfile = {
  id: '00000000-0000-4000-8000-000000000002',
  slug: 'city-clinic',
  name: 'City Clinic',
  timezone: 'Asia/Karachi',
  address: null,
  phone: null,
  logoUrl: null,
};

describe('BusinessForm', () => {
  it('shows the booking link, and the logo field only with custom branding', () => {
    const withBranding = render(
      <BusinessForm business={business} canBrand isSaving={false} onSave={() => {}} />,
    );
    expect(withBranding).toContain('value="City Clinic"');
    expect(withBranding).toContain('http://localhost:3000/b/');
    expect(withBranding).toContain('value="city-clinic"');
    expect(withBranding).toContain('Logo (optional)');

    const without = render(
      <BusinessForm business={business} canBrand={false} isSaving={false} onSave={() => {}} />,
    );
    expect(without).not.toContain('Logo (optional)');
  });
});
