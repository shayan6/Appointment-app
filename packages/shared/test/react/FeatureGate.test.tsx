import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FeatureKeys } from '../../src/features';
import { FeatureGate } from '../../src/react/FeatureGate';
import { FeaturesProvider } from '../../src/react/FeaturesProvider';

describe('FeatureGate', () => {
  it('shows children for enabled features and the fallback for others', () => {
    const html = renderToStaticMarkup(
      <FeaturesProvider features={[FeatureKeys.payments]}>
        <FeatureGate feature={FeatureKeys.payments}>pay-online</FeatureGate>
        <FeatureGate feature={FeatureKeys.remindersVoice} fallback="upgrade">
          voice
        </FeatureGate>
      </FeaturesProvider>,
    );
    expect(html).toBe('pay-onlineupgrade');
  });

  it('treats every feature as off without a provider', () => {
    const html = renderToStaticMarkup(
      <FeatureGate feature={FeatureKeys.remindersWhatsapp}>whatsapp</FeatureGate>,
    );
    expect(html).toBe('');
  });
});
