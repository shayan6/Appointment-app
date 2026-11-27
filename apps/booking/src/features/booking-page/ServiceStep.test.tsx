import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PublicService } from '@appt/shared';
import { I18nProvider } from '../../i18n/I18nProvider';
import type { Language } from '../../i18n/languages';
import { ServiceStep } from './ServiceStep';

const services: PublicService[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Haircut',
    description: null,
    durationMinutes: 45,
    price: { amountMinor: 120000, currency: 'PKR' },
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Hair colouring',
    description: 'Includes wash and blow-dry.',
    durationMinutes: 90,
    price: { amountMinor: 600000, currency: 'PKR' },
  },
];

function render(language: Language, props: Partial<Parameters<typeof ServiceStep>[0]> = {}) {
  // Intl separates "Rs" and the amount with a non-breaking space.
  return renderToStaticMarkup(
    <I18nProvider initialLanguage={language}>
      <ServiceStep services={services} selectedServiceId={null} onSelect={() => {}} {...props} />
    </I18nProvider>,
  ).replace(/\u00a0/g, ' ');
}

describe('ServiceStep', () => {
  it('lists each service with its duration and price', () => {
    const html = render('en');
    expect(html).toContain('Step 1 of 5');
    expect(html).toContain('Haircut');
    expect(html).toContain('45 min');
    expect(html).toContain('Rs 1,200');
    expect(html).toContain('1 h 30 min');
    expect(html).toContain('Includes wash and blow-dry.');
  });

  it('marks only the selected service as checked', () => {
    const html = render('en', { selectedServiceId: services[1]?.id ?? null });
    expect(html.match(/aria-checked="true"/g)?.length).toBe(1);
    expect(html.match(/aria-checked="false"/g)?.length).toBe(1);
  });

  it('shows the step in Urdu', () => {
    const html = render('ur');
    expect(html).toContain('مرحلہ 1 از 5');
    expect(html).toContain('سروس منتخب کریں');
    expect(html).toContain('45 منٹ');
  });

  it('explains when there is nothing to book', () => {
    expect(render('en', { services: [] })).toContain('no services to book online yet');
  });
});
