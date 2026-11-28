import { describe, expect, it } from 'vitest';
import type { OwnerService } from '@appt/shared';
import { ServicesTable } from '../../../../src/components/services/table/ServicesTable';
import { plain, render } from '../../../render';

const services: OwnerService[] = [
  {
    id: '00000000-0000-4000-8000-000000000011',
    name: 'Haircut',
    description: 'Includes a wash',
    durationMinutes: 45,
    price: { amountMinor: 150000, currency: 'PKR' },
    isActive: true,
    sortOrder: 0,
  },
  {
    id: '00000000-0000-4000-8000-000000000012',
    name: 'Old service',
    description: null,
    durationMinutes: 90,
    price: { amountMinor: 0, currency: 'PKR' },
    isActive: false,
    sortOrder: 1,
  },
];

describe('ServicesTable', () => {
  it('lists services with duration, price and whether customers see them', () => {
    const html = plain(
      render(
        <ServicesTable
          services={services}
          isLoading={false}
          onEdit={() => {}}
          onDelete={() => {}}
        />,
      ),
    );
    expect(html).toContain('Haircut');
    expect(html).toContain('Includes a wash');
    expect(html).toContain('45 min');
    expect(html).toContain('Rs 1,500');
    expect(html).toContain('1 h 30 min');
    expect(html).toContain('Free');
    expect(html).toContain('Shown');
    expect(html).toContain('Hidden');
    expect(html).toContain('aria-label="Edit Haircut"');
  });

  it('explains an empty list', () => {
    const html = render(
      <ServicesTable services={[]} isLoading={false} onEdit={() => {}} onDelete={() => {}} />,
    );
    expect(html).toContain('No services yet');
  });
});
