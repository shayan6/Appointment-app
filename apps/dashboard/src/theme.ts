import type { ThemeConfig } from 'antd';

/**
 * The dashboard's look, as Ant Design tokens. Change colours, radius and fonts here,
 * never by overriding antd's CSS. Teal matches the customer booking app.
 */
export const theme: ThemeConfig = {
  token: {
    colorPrimary: '#0f766e',
    colorLink: '#0f766e',
    borderRadius: 8,
    fontFamily:
      "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
  components: {
    Layout: { siderBg: '#ffffff', headerBg: '#ffffff', headerPadding: '0 24px' },
  },
};
