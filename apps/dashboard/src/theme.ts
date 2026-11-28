import type { ThemeConfig } from 'antd';
import { color } from './colors';

/**
 * The dashboard's look, as Ant Design tokens, built from the colours in colors.ts.
 * Change colours in colors.ts, and radius and fonts here. styled-components receive
 * the resulting tokens as their theme (spacing, font sizes).
 */
export const theme: ThemeConfig = {
  token: {
    colorPrimary: color.teal700,
    colorLink: color.teal700,
    colorSuccess: color.green600,
    colorWarning: color.amber500,
    colorError: color.red600,
    borderRadius: 8,
    fontFamily:
      "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
  components: {
    Layout: { siderBg: color.white, headerBg: color.white, headerPadding: '0 24px' },
    // The side menu sits on a bordered sider, so it needs no border of its own.
    Menu: { activeBarBorderWidth: 0 },
  },
};
