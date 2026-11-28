import 'styled-components';
import type { GlobalToken } from 'antd';

// styled-components get Ant Design's design tokens as their theme (see App.tsx),
// so styles use ${({ theme }) => theme.marginLG} instead of hard-coded values.
declare module 'styled-components' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface DefaultTheme extends GlobalToken {}
}
