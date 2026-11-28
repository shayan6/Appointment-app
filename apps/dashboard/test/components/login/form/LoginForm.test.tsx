import { describe, expect, it } from 'vitest';
import { LoginForm } from '../../../../src/components/login/form/LoginForm';
import { render } from '../../../render';

describe('LoginForm', () => {
  it('asks for email and password, with the browser’s password manager in mind', () => {
    const html = render(<LoginForm error={null} isSubmitting={false} onSubmit={() => {}} />);
    expect(html).toContain('Email');
    expect(html).toContain('Password');
    // HTML attribute names aren't case-sensitive; React may write either form
    expect(html).toMatch(/autocomplete="username"/i);
    expect(html).toMatch(/autocomplete="current-password"/i);
    expect(html).toContain('Log in');
    expect(html).not.toContain('role="alert"');
  });

  it('shows why the last attempt failed', () => {
    const html = render(
      <LoginForm error="Wrong email or password." isSubmitting={false} onSubmit={() => {}} />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('Wrong email or password.');
  });
});
