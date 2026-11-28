import type { ReactNode } from 'react';
import { theme } from 'antd';
import { ThemeProvider } from 'styled-components';

export interface StyledThemeProviderProps {
  children: ReactNode;
}

/**
 * Gives styled-components Ant Design's design tokens (colours, spacing, font sizes)
 * as their theme. Must sit inside antd's ConfigProvider.
 */
export function StyledThemeProvider({ children }: StyledThemeProviderProps) {
  const { token } = theme.useToken();
  return <ThemeProvider theme={token}>{children}</ThemeProvider>;
}
