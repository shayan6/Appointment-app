import { describe, expect, it } from 'vitest';
import { Route, Routes } from 'react-router';
import { UiAppShell } from '../../../../src/components/ui/app-shell/UiAppShell';
import { ownerMe, render } from '../../../render';

describe('UiAppShell', () => {
  it('shows the business, the owner, the menu and the page', () => {
    const html = render(
      <Routes>
        <Route element={<UiAppShell me={ownerMe} onLogOut={() => {}} />}>
          <Route index element={<p>Page content</p>} />
        </Route>
      </Routes>,
    );
    expect(html).toContain('City Clinic');
    expect(html).toContain('Sana Malik');
    expect(html).toContain('Home');
    expect(html).toContain('Page content');
  });

  it('says "Platform admin" for an account without a business', () => {
    const html = render(
      <Routes>
        <Route element={<UiAppShell me={{ ...ownerMe, business: null }} onLogOut={() => {}} />}>
          <Route index element={<p />} />
        </Route>
      </Routes>,
    );
    expect(html).toContain('Platform admin');
  });
});
