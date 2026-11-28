import { describe, expect, it } from 'vitest';
import { color } from '../src/colors';
import { theme } from '../src/theme';

describe('colors', () => {
  it('has every shade from 100 to 900 for each colour family', () => {
    for (const family of ['teal', 'green', 'red', 'amber', 'gray']) {
      for (const shade of [100, 200, 300, 400, 500, 600, 700, 800, 900]) {
        expect(color[`${family}${shade}` as keyof typeof color]).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it('is where the antd theme takes its brand colour from', () => {
    expect(theme.token?.colorPrimary).toBe(color.teal700);
  });
});
