import { describe, expect, it } from 'vitest';
import { HomePage } from '../../../src/pages/home/HomePage';
import { ownerMe, render } from '../../render';

describe('HomePage', () => {
  it('welcomes the owner and shows their booking link', () => {
    const html = render(<HomePage />, { me: ownerMe });
    expect(html).toContain('Welcome, Sana Malik');
    expect(html).toContain('http://localhost:3000/b/city-clinic');
  });

  it('explains a platform admin account', () => {
    const html = render(<HomePage />, { me: { ...ownerMe, business: null } });
    expect(html).toContain('platform admin account');
  });
});
